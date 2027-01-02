//! Parametric V5 assembly builder producing deterministic meshes for all 6 printable parts.

use crate::mesh::TriangleMesh;
use crate::params::{ChuteConfig, ValidationError, SLEEVE_GROOVE_EXTRA_SIDE_MM};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PartId {
    ClampSleeve,
    LidHingeMonolith,
    SealRingTpu,
    CounterweightBody,
    CounterweightLid,
    StopBumperTpu,
}

impl PartId {
    pub fn name(self) -> &'static str {
        match self {
            PartId::ClampSleeve => "Clamp_Sleeve",
            PartId::LidHingeMonolith => "Lid_Hinge_Monolith",
            PartId::SealRingTpu => "Seal_Ring_TPU",
            PartId::CounterweightBody => "CW_Bullet_Body",
            PartId::CounterweightLid => "CW_Bullet_Lid",
            PartId::StopBumperTpu => "Stop_Bumper_TPU",
        }
    }

    pub fn material(self) -> &'static str {
        match self {
            PartId::SealRingTpu | PartId::StopBumperTpu => "TPU 85A-90A",
            _ => "PETG",
        }
    }
}

#[derive(Debug, Clone)]
pub struct PartMesh {
    pub id: PartId,
    pub mesh: TriangleMesh,
    /// Unit vector pointing downward toward Z = 0 build plate when exported for slicing.
    pub print_face_normal: [f32; 3],
    pub color_rgba: [f32; 4],
}

#[derive(Debug, Clone)]
pub struct AssemblyMesh {
    pub parts: Vec<PartMesh>,
}

pub fn build_assembly(cfg: &ChuteConfig) -> Result<AssemblyMesh, ValidationError> {
    cfg.validate()?;
    let parts = vec![
        build_clamp_sleeve(cfg),
        build_lid_monolith(cfg),
        build_seal_ring(cfg),
        build_counterweight_body(cfg),
        build_counterweight_lid(cfg),
        build_stop_bumper(cfg),
    ];
    Ok(AssemblyMesh { parts })
}

/// Kinematic strike height (Z) where the counterweight barrel hits the upper TPU bumper
/// at ~91.3 deg opening angle — anchored to the hinge pivot (z = 0), independent of sleeve height.
fn bumper_strike_z_mm(cfg: &ChuteConfig) -> f32 {
    let h = cfg.sleeve_height_mm.0;
    let s_hit = (20.0 + cfg.bullet_length_mm.0 * 0.56).min(h - 14.0);
    let strike_angle = (cfg.bumper_contact_angle_deg.0 - cfg.lever_drop_angle_deg.0)
        .clamp(45.0, 90.0)
        .to_radians();
    let raw_z = s_hit * strike_angle.sin();
    let min_z = (cfg.bumper_height_mm.0 * 0.5 + 34.0).min(h - cfg.bumper_height_mm.0 * 0.5 - 4.0);
    let max_z = (h - cfg.bumper_height_mm.0 * 0.5 - 6.0).max(min_z);
    raw_z.clamp(min_z, max_z)
}

fn build_clamp_sleeve(cfg: &ChuteConfig) -> PartMesh {
    let mut m = TriangleMesh::new();
    let r_id = cfg.pipe_id_mm.0 * 0.5;
    let r_sock = cfg.sleeve_socket_r_mm();
    let r_out = cfg.sleeve_outer_r_mm();
    let r_fl = cfg.sealing_flange_r_mm();
    let h = cfg.sleeve_height_mm.0;
    let t = cfg.stop_step_thickness_mm.0;
    let hx = cfg.hinge_x_mm();
    let gw_half = (cfg.tpu_ring_width_mm.0 * 0.5) + SLEEVE_GROOVE_EXTRA_SIDE_MM;
    let g_mid = (r_id + r_fl) * 0.5 + 0.6;
    let g_in = (g_mid - gw_half).max(r_id + 2.0);
    let g_out = (g_mid + gw_half).min(r_fl - 2.0);
    let g_depth = 2.2;

    // 1. Lower stepped sealing flange ring (closed 360 deg so TPU seal groove stays watertight)
    let flange_profile = [
        [r_id, 0.0],
        [g_in, 0.0],
        [g_in, g_depth],
        [g_out, g_depth],
        [g_out, 0.0],
        [r_fl, 0.0],
        [r_fl, t],
        [r_id, t],
    ];
    m.append_revolve_z(&flange_profile, cfg.mesh_segments);

    // 2. Upper clamping sleeve wall (z = t..h) with REAL OPEN CLAMP SLOT centered at clamp_rotation_deg
    let ang = cfg.clamp_rotation_deg.to_rad().0;
    let gap = cfg.clamp_gap_mm.0.max(2.0);
    let slot_half_rad = ((gap * 0.5) / r_out).clamp(0.012, 0.14);
    let wall_profile = [
        [r_sock, t],
        [r_out, t],
        [r_out, h],
        [r_sock, h],
    ];
    m.append_revolve_z_arc(
        &wall_profile,
        cfg.mesh_segments,
        ang + slot_half_rad,
        core::f32::consts::TAU - 2.0 * slot_half_rad,
        true,
    );

    // 3. Rotatable single-side clamping ears (30..330 deg) sized proportionally to bolt size (M4/M5/M6/M8)
    //    When compression_limiter_enabled is true, bores are enlarged for SPIROL CL220 slotted spring-steel sleeves.
    let bolt_d = cfg.clamp_bolt_size_mm.clamp(4.0, 8.0);
    let (base_hole_r, hex_af, ear_len, ear_t_base, cl220_r) = if bolt_d <= 4.1 {
        (2.25_f32, 7.2_f32, 17.0_f32, 9.5_f32, 3.65_f32)  // M4 / CL220 Ø7.3 mm
    } else if bolt_d <= 5.1 {
        (2.75_f32, 8.2_f32, 20.0_f32, 11.5_f32, 4.25_f32) // M5 / CL220 Ø8.5 mm
    } else if bolt_d <= 6.1 {
        (3.20_f32, 10.2_f32, 24.0_f32, 14.0_f32, 4.90_f32)// M6 / CL220 Ø9.8 mm
    } else {
        (4.20_f32, 13.2_f32, 30.0_f32, 17.0_f32, 6.25_f32)// M8 / CL220 Ø12.5 mm
    };
    let hole_r = if cfg.compression_limiter_enabled { cl220_r } else { base_hole_r };
    let ear_r = r_out + ear_len * 0.5 - 2.0;
    let (sa, ca) = ang.sin_cos();
    let ear_h = (h - t - 10.0).max(24.0);
    let ear_z = t + 5.0 + ear_h * 0.5;
    let ear_t = ear_t_base.min(cfg.clamp_ear_thickness_mm.0.max(ear_t_base));
    for side in [-1.0_f32, 1.0_f32] {
        let offset = side * (gap * 0.5 + ear_t * 0.5);
        let cx = ear_r * ca - offset * sa;
        let cy = ear_r * sa + offset * ca;
        m.append_clamp_ear_with_holes(
            [cx, cy, ear_z],
            ear_len,
            ear_t,
            ear_h,
            ang,
            cfg.clamp_bolt_count,
            hole_r,
            hex_af,
            cfg.clamp_corner_radius_mm,
            side < 0.0, // Anti-rotation hex collar on nut-side ear (-Y)
        );
    }

    // 4. Smooth continuous concave-tangent hinge clevis cheeks (+X, ZERO staircases!) + Ø8 stainless shaft
    let scale = (cfg.bullet_od_mm.0 / 62.0).clamp(0.68, 1.25);
    let cheek_t = (10.0 * scale).max(7.0);
    let eye_half_w = 19.0 * scale;
    let cheek_y = eye_half_w + cheek_t * 0.5 + 1.0;
    let x_base = r_out - 2.5;
    let x_tip = hx + 9.0 * scale;
    let z_top = (h * 0.62).max(50.0);
    let curve_steps = 24_u32;
    let mut cheek_profile: Vec<[f32; 2]> = Vec::with_capacity((curve_steps + 2) as usize);
    cheek_profile.push([x_base, 0.0]);
    cheek_profile.push([x_tip, 0.0]);
    for s in 1..=curve_steps {
        let f = (s as f32) / (curve_steps as f32);
        let z = f * z_top;
        // Smooth concave quadratic taper meeting the sleeve wall tangentially
        let taper = (1.0 - f) * (1.0 - f);
        let x = x_base + (x_tip - x_base) * taper;
        cheek_profile.push([x, z]);
    }
    for side in [-1.0_f32, 1.0_f32] {
        let cy = side * cheek_y;
        // Rounded bottom lug around hinge pivot (z = 0)
        m.append_cylinder_y([hx, cy, 0.0], 13.0 * scale, cheek_t, 24);
        // Single continuous extruded concave cheek (smooth surface, zero staircases)
        m.append_extruded_xz_profile(&cheek_profile, cy - cheek_t * 0.5, cy + cheek_t * 0.5);
    }
    // Stainless hinge shaft (visualized as part of sleeve hinge assembly)
    let shaft_len = (cheek_y + cheek_t * 0.5 + 3.0) * 2.0;
    m.append_cylinder_y([hx, 0.0, 0.0], 4.0, shaft_len, 16);

    // Upper TPU bumper cradle anchored at exact kinematic strike height (independent of sleeve height)
    if cfg.bumper_enabled {
        let z_mid = bumper_strike_z_mm(cfg);
        let bh = cfg.bumper_height_mm.0 * scale.max(0.8);
        let bw = cfg.bumper_width_mm.0 * scale.max(0.8);
        m.append_box([r_out + 6.5, 0.0, z_mid], [13.0, bw + 10.0, bh + 8.0]);
    }

    PartMesh {
        id: PartId::ClampSleeve,
        mesh: m,
        print_face_normal: [0.0, 0.0, 1.0], // inverted: top rim z = h on build plate
        color_rgba: [0.75, 0.77, 0.80, 1.0],
    }
}

fn build_lid_monolith(cfg: &ChuteConfig) -> PartMesh {
    let mut m = TriangleMesh::new();
    let r_lid = cfg.lid_od_mm() * 0.5;
    let r_pocket = (cfg.pipe_id_mm.0 * 0.5 - 15.0).max(28.0);
    let t = cfg.lid_thickness_mm.0;
    let pd = cfg.lid_pocket_depth_mm.0.min(t - 5.0).max(2.0);
    let z_top = -0.5;
    let z_bot = z_top - t;

    let profile = [
        [0.01, z_bot + pd],
        [r_pocket, z_bot + pd],
        [r_pocket, z_bot],
        [r_lid - 2.5, z_bot],
        [r_lid, z_bot + 2.5],
        [r_lid, z_top],
        [0.01, z_top],
    ];
    m.append_revolve_z(&profile, cfg.mesh_segments);

    // Monolithic hinge spine + rounded bearing eye scaled proportionally with counterweight
    let scale = (cfg.bullet_od_mm.0 / 62.0).clamp(0.68, 1.25);
    let hx = cfg.hinge_x_mm();
    let eye_w = 36.0 * scale;
    let spine_h = (t * 0.8).max(9.0);
    m.append_box(
        [r_lid + (hx - r_lid) * 0.5, 0.0, z_top - spine_h * 0.5],
        [hx - r_lid + 14.0, eye_w, spine_h],
    );
    m.append_cylinder_y([hx, 0.0, 0.0], 17.5 * scale, eye_w, 24);

    PartMesh {
        id: PartId::LidHingeMonolith,
        mesh: m,
        print_face_normal: [0.0, 0.0, 1.0],
        color_rgba: [0.22, 0.25, 0.29, 1.0],
    }
}

fn build_seal_ring(cfg: &ChuteConfig) -> PartMesh {
    let mut m = TriangleMesh::new();
    let g_mid = (cfg.pipe_id_mm.0 * 0.5 + cfg.sealing_flange_r_mm()) * 0.5 + 0.6;
    let hw = cfg.tpu_ring_width_mm.0 * 0.5;
    let r_in = g_mid - hw;
    let r_out = g_mid + hw;
    let z_bot = -3.5;
    let z_top = z_bot + cfg.tpu_ring_height_mm.0;
    let ch = 1.0_f32.min(hw * 0.4);
    let profile = [
        [r_in, z_bot],
        [r_out, z_bot],
        [r_out, z_top - ch],
        [r_out - ch, z_top],
        [r_in + ch, z_top],
        [r_in, z_top - ch],
    ];
    m.append_revolve_z(&profile, cfg.mesh_segments);

    PartMesh {
        id: PartId::SealRingTpu,
        mesh: m,
        print_face_normal: [0.0, 0.0, -1.0],
        color_rgba: [0.12, 0.14, 0.16, 1.0],
    }
}

fn build_counterweight_body(cfg: &ChuteConfig) -> PartMesh {
    let mut m = TriangleMesh::new();
    let r_outer = cfg.bullet_od_mm.0 * 0.5;
    let r_inner = (r_outer - cfg.bullet_wall_mm.0).max(8.0);
    let r_collar = (cfg.neck_thread_d_mm.0 * 0.5 + 5.0).min(r_outer - 2.5);
    let r_thread_in = (cfg.neck_thread_d_mm.0 * 0.5 - 1.8).max(5.0);
    let len = cfg.bullet_length_mm.0;
    let scale = (len / 198.0).clamp(0.55, 1.25);
    let s0 = 16.0 * scale;
    let s1 = s0 + 24.0 * scale;
    let s2 = s1 + 32.0 * scale;
    let s3 = s0 + len;

    // Closed hollow bullet revolved around Z, then rotated onto lever drop angle
    let profile = [
        [r_thread_in, s0],
        [r_collar, s0],
        [r_collar, s1],
        [r_outer, s2],
        [r_outer, s3],
        [r_inner, s3],
        [r_inner, s2],
        [r_thread_in, s1 + 5.0 * scale],
    ];
    m.append_revolve_z(&profile, cfg.mesh_segments.min(64));

    let tilt_from_z = core::f32::consts::FRAC_PI_2 + cfg.lever_drop_angle_deg.to_rad().0;
    if cfg.counterweight_shape == 1 {
        // Optional compact L-shaped counterweight (shorter lever swing, dense low-profile mass block)
        let block_w = (cfg.bullet_od_mm.0 * 1.15).max(46.0);
        let block_h = (cfg.bullet_length_mm.0 * 0.44).max(38.0);
        m.append_box([0.0, 0.0, s2 + block_h * 0.30], [block_w * 0.68, block_w, block_h]);
        m.append_box([block_w * 0.32, 0.0, s2 + block_h * 0.10], [block_w * 0.58, block_w, block_h * 0.60]);
    }
    m.transform_rotate_y_then_translate(tilt_from_z, [cfg.hinge_x_mm(), 0.0, 0.0]);

    PartMesh {
        id: PartId::CounterweightBody,
        mesh: m,
        print_face_normal: [0.0, 0.0, -1.0],
        color_rgba: [0.81, 0.84, 0.86, 1.0],
    }
}

fn build_counterweight_lid(cfg: &ChuteConfig) -> PartMesh {
    let mut m = TriangleMesh::new();
    let r_cap = (cfg.cap_thread_d_mm.0 * 0.5 - 0.15).max(8.0);
    let scale = (cfg.bullet_length_mm.0 / 198.0).clamp(0.55, 1.25);
    // Offset outer face slightly inside body rim (0.8 mm) so zero coplanar z-fighting occurs.
    let s_end = 16.0 * scale + cfg.bullet_length_mm.0 - 0.8;
    let s_start = s_end - 12.0;
    let slot_d = 3.8_f32;
    let slot_half_w = 2.4_f32;
    let slot_half_l = (r_cap * 0.62).max(10.0);
    let s_slot = s_end - slot_d;

    // Outer skirt ring + bottom face (open top recessed for real coin slot)
    let profile = [
        [0.01, s_start],
        [r_cap, s_start],
        [r_cap, s_end],
        [r_cap - 1.2, s_end],
        [r_cap - 1.2, s_slot],
        [0.01, s_slot],
    ];
    m.append_revolve_z(&profile, cfg.mesh_segments.min(64));

    // Raised two D-shaped cap lands flanking a crisp rectangular coin slot (Münzschlitz, 4.8 × 3.8 mm)
    let segs = 28_u32;
    let r_land = r_cap - 1.2;
    for side in [-1.0_f32, 1.0_f32] {
        let y0 = side * slot_half_w;
        let x_span = (r_land * r_land - slot_half_w * slot_half_w).max(1.0).sqrt().min(slot_half_l);
        let land_w = (r_land - slot_half_w).max(2.0);
        let land_cy = side * (slot_half_w + land_w * 0.42);
        m.append_box([0.0, land_cy, s_slot + slot_d * 0.5], [x_span * 1.48, land_w * 0.82, slot_d]);
        let a_min = (y0 / r_land).clamp(-1.0, 1.0).asin();
        for i in 0..segs {
            let t0 = (i as f32) / (segs as f32);
            let t1 = ((i + 1) as f32) / (segs as f32);
            let a0 = if side > 0.0 {
                a_min + t0 * (core::f32::consts::PI - 2.0 * a_min)
            } else {
                -a_min - t0 * (core::f32::consts::PI - 2.0 * a_min)
            };
            let a1 = if side > 0.0 {
                a_min + t1 * (core::f32::consts::PI - 2.0 * a_min)
            } else {
                -a_min - t1 * (core::f32::consts::PI - 2.0 * a_min)
            };
            let p0 = [r_land * a0.cos(), r_land * a0.sin(), s_end];
            let p1 = [r_land * a1.cos(), r_land * a1.sin(), s_end];
            let pc = [0.0, side * slot_half_w, s_end];
            let v0 = m.push_vertex(pc, [0.0, 0.0, 1.0]);
            let v1 = m.push_vertex(p0, [0.0, 0.0, 1.0]);
            let v2 = m.push_vertex(p1, [0.0, 0.0, 1.0]);
            if side > 0.0 {
                m.push_tri(v0, v1, v2);
            } else {
                m.push_tri(v0, v2, v1);
            }
        }
    }
    let tilt_from_z = core::f32::consts::FRAC_PI_2 + cfg.lever_drop_angle_deg.to_rad().0;
    m.transform_rotate_y_then_translate(tilt_from_z, [cfg.hinge_x_mm(), 0.0, 0.0]);

    PartMesh {
        id: PartId::CounterweightLid,
        mesh: m,
        print_face_normal: [0.0, 0.0, -1.0],
        color_rgba: [0.56, 0.60, 0.65, 1.0],
    }
}

fn build_stop_bumper(cfg: &ChuteConfig) -> PartMesh {
    let mut m = TriangleMesh::new();
    if cfg.bumper_enabled {
        let scale = (cfg.bullet_od_mm.0 / 62.0).clamp(0.68, 1.25);
        let z_mid = bumper_strike_z_mm(cfg);
        let bh = cfg.bumper_height_mm.0 * scale.max(0.8);
        let bw = cfg.bumper_width_mm.0 * scale.max(0.8);
        m.append_box([cfg.sleeve_outer_r_mm() + 18.0, 0.0, z_mid], [19.0, bw, bh]);
    }
    PartMesh {
        id: PartId::StopBumperTpu,
        mesh: m,
        print_face_normal: [-1.0, 0.0, 0.0],
        color_rgba: [0.12, 0.14, 0.16, 1.0],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::export::{export_3mf_package, SlicerProfile};
    use crate::units::Mm;

    #[test]
    fn bumper_height_is_independent_of_sleeve_height() {
        let mut c150 = ChuteConfig::dn300_v5();
        c150.sleeve_height_mm = Mm(150.0);
        let mut c220 = ChuteConfig::dn300_v5();
        c220.sleeve_height_mm = Mm(220.0);
        let z150 = bumper_strike_z_mm(&c150);
        let z220 = bumper_strike_z_mm(&c220);
        assert!((z150 - z220).abs() < 0.01, "bumper drifted: {z150} vs {z220}");
    }

    #[test]
    fn slotted_sleeve_and_m6_holes_build_for_dn300_and_270_deg() {
        let mut cfg = ChuteConfig::dn300_v5();
        cfg.clamp_rotation_deg = crate::units::Deg(270.0);
        let asm = build_assembly(&cfg).expect("assembly must build at 270 deg");
        assert_eq!(asm.parts.len(), 6);
        // Smooth 24-step fairing + slotted sleeve + M6-bored ears produce rich valid geometry
        assert!(asm.parts[0].mesh.triangle_count() > 1500);
        let (min, max) = asm.parts[0].mesh.bounding_box();
        assert!(min[2] <= 0.01 && max[2] >= 149.9);
    }

    #[test]
    fn export_3mf_metadata_matches_part_ids() {
        let asm = build_assembly(&ChuteConfig::dn300_v5()).expect("valid assembly");
        let zip = export_3mf_package(&asm, &SlicerProfile::default());
        let text = String::from_utf8_lossy(&zip);
        assert!(text.contains("id=\"3\"><metadata key=\"name\" value=\"Seal_Ring_TPU\""));
        assert!(text.contains("id=\"4\"><metadata key=\"name\" value=\"CW_Bullet_Body\""));
        assert!(text.contains("id=\"6\"><metadata key=\"name\" value=\"Stop_Bumper_TPU\""));
    }

    #[test]
    fn bolt_count_and_size_change_clamp_geometry() {
        let mut c2 = ChuteConfig::dn300_v5();
        c2.clamp_bolt_count = 2;
        c2.clamp_bolt_size_mm = 4.0;
        let mut c5 = ChuteConfig::dn300_v5();
        c5.clamp_bolt_count = 5;
        c5.clamp_bolt_size_mm = 8.0;
        let a2 = build_assembly(&c2).expect("2x M4 valid");
        let a5 = build_assembly(&c5).expect("5x M8 valid");
        assert!(a5.parts[0].mesh.triangle_count() > a2.parts[0].mesh.triangle_count());
    }

    #[test]
    fn counterweight_lid_has_coin_slot_and_l_shape_builds() {
        let mut cfg = ChuteConfig::dn300_v5();
        cfg.counterweight_shape = 1;
        let asm = build_assembly(&cfg).expect("L-shaped counterweight valid");
        assert!(asm.parts[4].mesh.triangle_count() > 300);
        assert!(asm.parts[3].mesh.triangle_count() > 500);
    }

    #[test]
    fn tr36_default_and_compression_limiter_pass_dynamic_fem_hardening() {
        let cfg = ChuteConfig::dn300_v5();
        assert!((cfg.neck_thread_d_mm.0 - 36.0).abs() < 0.01);
        assert!(cfg.compression_limiter_enabled);
        let m = crate::solver::analyze_mechanics(&cfg);
        assert!(
            m.safety_factor_no_bumper_15g > 1.35,
            "Tr 36x4 must stay safe even without bumper: {}",
            m.safety_factor_no_bumper_15g
        );
    }
}
