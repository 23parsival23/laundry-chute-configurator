//! Thin WASM wrapper exposing flat Float32Array/Uint32Array buffers (zero large JSON payloads).

use js_sys::{Float32Array, Object, Reflect, Uint32Array, Uint8Array};
use laundry_chute_core::units::{Deg, Kg, Mm, Mpa};
use laundry_chute_core::{
    analyze_mechanics, build_assembly, export_3mf_package, export_binary_stl, ChuteConfig, SlicerProfile,
};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct WasmChuteConfig {
    inner: ChuteConfig,
}

#[wasm_bindgen]
impl WasmChuteConfig {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            inner: ChuteConfig::dn300_v5(),
        }
    }

    pub fn set_pipe_mm(&mut self, od_mm: f32, id_mm: f32) {
        self.inner.pipe_od_mm = Mm(od_mm);
        self.inner.pipe_id_mm = Mm(id_mm);
    }

    pub fn set_sleeve(&mut self, height_mm: f32, wall_mm: f32, clamp_rotation_deg: f32) {
        self.inner.sleeve_height_mm = Mm(height_mm);
        self.inner.sleeve_wall_mm = Mm(wall_mm);
        self.inner.clamp_rotation_deg = Deg(clamp_rotation_deg);
    }

    pub fn set_clamp(&mut self, bolt_count: u8, bolt_size_mm: f32, corner_radius_mm: f32) {
        self.inner.clamp_bolt_count = bolt_count.clamp(2, 5);
        self.inner.clamp_bolt_size_mm = bolt_size_mm.clamp(4.0, 8.0);
        self.inner.clamp_corner_radius_mm = corner_radius_mm.clamp(0.0, 10.0);
    }

    pub fn set_fem_hardening(&mut self, compression_limiter_enabled: bool, tie_rod_m8_enabled: bool) {
        self.inner.compression_limiter_enabled = compression_limiter_enabled;
        self.inner.tie_rod_m8_enabled = tie_rod_m8_enabled;
    }

    pub fn set_counterweight_options(&mut self, shape_code: u8, wall_mm: f32, fill_density_kg_m3: f32, infill_pct: u8) {
        self.inner.counterweight_shape = if shape_code == 1 { 1 } else { 0 };
        self.inner.bullet_wall_mm = Mm(wall_mm.clamp(3.0, 12.0));
        self.inner.fill_density_kg_m3 = fill_density_kg_m3.clamp(1000.0, 19300.0);
        self.inner.counterweight_infill_pct = infill_pct.clamp(20, 100);
    }

    pub fn set_counterweight(&mut self, od_mm: f32, length_mm: f32, fill_mass_kg: f32, drop_deg: f32) {
        self.inner.bullet_od_mm = Mm(od_mm);
        self.inner.bullet_length_mm = Mm(length_mm);
        self.inner.bullet_fill_mass_kg = Kg(fill_mass_kg);
        self.inner.lever_drop_angle_deg = Deg(drop_deg);
        // Keep wall, neck thread, and rear cap thread proportional and always valid for smaller pipes (DN 110-300).
        let wall = (od_mm * 0.08).clamp(3.8, 5.0);
        let inner_d = (od_mm - 2.0 * wall).max(20.0);
        let neck_d = (od_mm * 0.58).clamp(20.0, 36.0).min(inner_d - 4.0);
        let cap_d = (od_mm - 8.0).min(inner_d + 2.0).max(neck_d + 4.0).min(od_mm - 8.0);
        self.inner.bullet_wall_mm = Mm(wall);
        self.inner.neck_thread_d_mm = Mm(neck_d);
        self.inner.cap_thread_d_mm = Mm(cap_d);
        self.inner.hinge_offset_mm = Mm((od_mm * 0.34 + 5.5).clamp(18.0, 26.5));
        self.inner.lid_thickness_mm = Mm((od_mm * 0.26).clamp(11.0, 16.0));
    }

    pub fn set_bumper(&mut self, enabled: bool, contact_angle_deg: f32) {
        self.inner.bumper_enabled = enabled;
        self.inner.bumper_contact_angle_deg = Deg(contact_angle_deg);
    }

    pub fn set_material_strength_mpa(&mut self, z_strength_mpa: f32) {
        self.inner.material_z_strength_mpa = Mpa(z_strength_mpa);
    }

    pub fn build_part_buffers(&self, part_index: usize) -> Result<Object, JsValue> {
        let asm = build_assembly(&self.inner).map_err(|e| JsValue::from_str(&format!("{e:?}")))?;
        let part = asm
            .parts
            .get(part_index)
            .ok_or_else(|| JsValue::from_str("part index out of range"))?;

        let obj = Object::new();
        let pos = Float32Array::from(part.mesh.positions.as_slice());
        let nrm = Float32Array::from(part.mesh.normals.as_slice());
        let idx = Uint32Array::from(part.mesh.indices.as_slice());
        let col = Float32Array::from(part.color_rgba.as_slice());

        Reflect::set(&obj, &"name".into(), &JsValue::from_str(part.id.name()))?;
        Reflect::set(&obj, &"positions".into(), &pos)?;
        Reflect::set(&obj, &"normals".into(), &nrm)?;
        Reflect::set(&obj, &"indices".into(), &idx)?;
        Reflect::set(&obj, &"color".into(), &col)?;
        Ok(obj)
    }

    pub fn export_part_stl(&self, part_index: usize) -> Result<Uint8Array, JsValue> {
        let asm = build_assembly(&self.inner).map_err(|e| JsValue::from_str(&format!("{e:?}")))?;
        let part = asm
            .parts
            .get(part_index)
            .ok_or_else(|| JsValue::from_str("part index out of range"))?;
        Ok(Uint8Array::from(export_binary_stl(&part.mesh, part.id.name()).as_slice()))
    }

    pub fn export_all_3mf(&self) -> Result<Uint8Array, JsValue> {
        let asm = build_assembly(&self.inner).map_err(|e| JsValue::from_str(&format!("{e:?}")))?;
        Ok(Uint8Array::from(export_3mf_package(&asm, &SlicerProfile::default()).as_slice()))
    }

    pub fn mechanics_summary(&self) -> Float32Array {
        let r = analyze_mechanics(&self.inner);
        Float32Array::from(
            [
                r.thread_core_diameter_mm,
                r.static_stress_1g_mpa.0,
                r.shock_stress_8g_mpa.0,
                r.shock_stress_15g_mpa.0,
                r.safety_factor_no_bumper_15g,
                r.safety_factor_with_bumper_15g,
                r.closing_torque_nm.0,
                r.open_clearance_to_pipe_mm,
            ]
            .as_slice(),
        )
    }
}

impl Default for WasmChuteConfig {
    fn default() -> Self {
        Self::new()
    }
}
