//! Bending stress, shock safety factor, and counterweight closing-torque solver.

use crate::params::{ChuteConfig, TRAPEZOIDAL_NOTCH_FACTOR_KT};
use crate::units::{Mpa, NewtonMeter, GRAVITY_M_S2};

#[derive(Debug, Clone, PartialEq)]
pub struct MechanicsReport {
    pub thread_core_diameter_mm: f32,
    pub section_modulus_mm3: f32,
    pub static_stress_1g_mpa: Mpa,
    pub shock_stress_8g_mpa: Mpa,
    pub shock_stress_15g_mpa: Mpa,
    pub safety_factor_no_bumper_15g: f32,
    pub safety_factor_with_bumper_15g: f32,
    pub closing_torque_nm: NewtonMeter,
    pub open_clearance_to_pipe_mm: f32,
    pub bumper_relief_ratio: f32,
}

pub fn analyze_mechanics(cfg: &ChuteConfig) -> MechanicsReport {
    // Minor / core diameter approximation for ISO trapezoidal 4 mm pitch thread
    let d_core = (cfg.neck_thread_d_mm.0 - 1.125 * cfg.thread_pitch_mm.0).max(8.0);
    let w_mm3 = core::f32::consts::PI * d_core.powi(3) / 32.0;

    // Effective lever arm from thread root to center of mass of bullet barrel
    let arm_m = (cfg.bullet_length_mm.0 * 0.43) * 0.001;
    let m_static = cfg.bullet_fill_mass_kg.0 * GRAVITY_M_S2 * arm_m;
    let sigma_1g = (m_static * 1000.0 / w_mm3) * TRAPEZOIDAL_NOTCH_FACTOR_KT;
    let sigma_8g = sigma_1g * 8.0;
    let sigma_15g = sigma_1g * 15.0;

    // Upper TPU bumper catches bullet near center of percussion -> ~80% peak thread shock reduction
    let relief_ratio = if cfg.bumper_enabled { 0.80 } else { 0.0 };
    let sigma_15g_effective = sigma_15g * (1.0 - relief_ratio);

    let z_str = cfg.material_z_strength_mpa.0;
    let sf_no_bumper = if sigma_15g > 0.0 { z_str / sigma_15g } else { 99.0 };
    let sf_with_bumper = if sigma_15g_effective > 0.0 {
        z_str / sigma_15g_effective
    } else {
        99.0
    };

    let drop_cos = cfg.lever_drop_angle_deg.to_rad().0.cos();
    let bullet_arm_total_m = (20.0 + cfg.bullet_length_mm.0 * 0.62) * 0.001;
    let closing_torque = cfg.bullet_fill_mass_kg.0 * GRAVITY_M_S2 * bullet_arm_total_m * drop_cos;

    // At 90 deg open, TPU seal top edge is at hinge_x - 2.2 mm vs pipe ID radius
    let tpu_edge_x = cfg.hinge_x_mm() - (cfg.tpu_ring_height_mm.0 - 3.5);
    let clearance = tpu_edge_x - cfg.pipe_id_mm.0 * 0.5;

    MechanicsReport {
        thread_core_diameter_mm: d_core,
        section_modulus_mm3: w_mm3,
        static_stress_1g_mpa: Mpa(sigma_1g),
        shock_stress_8g_mpa: Mpa(sigma_8g),
        shock_stress_15g_mpa: Mpa(sigma_15g),
        safety_factor_no_bumper_15g: sf_no_bumper,
        safety_factor_with_bumper_15g: sf_with_bumper,
        closing_torque_nm: NewtonMeter(closing_torque),
        open_clearance_to_pipe_mm: clearance,
        bumper_relief_ratio: relief_ratio,
    }
}
