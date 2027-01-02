//! Parametric configuration and documented engineering constants (no magic numbers).

use crate::units::{Deg, Kg, Mm, Mpa};

/// Default radial clearance per side between KG pipe OD and sleeve socket ID (mm).
pub const DEFAULT_PIPE_FIT_CLEARANCE_MM: f32 = 0.20;
/// Minimum structural wall thickness allowed for the clamp sleeve (mm).
pub const MIN_SLEEVE_WALL_MM: f32 = 4.0;
/// Minimum radial wall around trapezoidal threads (mm).
pub const MIN_THREAD_WALL_MM: f32 = 3.5;
/// Standard 608-2RS ball bearing outer diameter (mm).
pub const BEARING_608_OD_MM: f32 = 22.0;
/// Standard 608-2RS ball bearing bore diameter (mm).
pub const BEARING_608_ID_MM: f32 = 8.0;
/// Standard 608-2RS ball bearing width (mm).
pub const BEARING_608_WIDTH_MM: f32 = 7.0;
/// Default radial print clearance for 608-2RS press/slip seat (mm).
pub const BEARING_SEAT_CLEARANCE_MM: f32 = 0.05;
/// Default depth margin on 608-2RS seat (mm).
pub const BEARING_SEAT_DEPTH_MARGIN_MM: f32 = 0.20;
/// Default M6 clamping bolt clearance hole diameter (DIN 912 / ISO 273 medium) (mm).
pub const M6_CLEARANCE_HOLE_MM: f32 = 6.4;
/// Default M8 hinge shaft clearance hole diameter in sleeve clevis (mm).
pub const M8_SHAFT_CLEARANCE_MM: f32 = 8.2;
/// Standard TPU groove radial extra clearance on each side inside sleeve (mm).
pub const SLEEVE_GROOVE_EXTRA_SIDE_MM: f32 = 2.5;
/// Glue gap per side for removable upper TPU end-stop bumper (mm).
pub const BUMPER_GLUE_GAP_SIDE_MM: f32 = 0.20;
/// Typical Z-axis interlayer tensile strength of printed PETG (MPa).
pub const PETG_Z_STRENGTH_MPA: f32 = 24.0;
/// Notch stress concentration factor for coarse 45 deg trapezoidal threads.
pub const TRAPEZOIDAL_NOTCH_FACTOR_KT: f32 = 2.0;

#[derive(Debug, Clone, PartialEq)]
pub struct ChuteConfig {
    pub pipe_od_mm: Mm,
    pub pipe_id_mm: Mm,
    pub sleeve_height_mm: Mm,
    pub sleeve_wall_mm: Mm,
    pub stop_step_thickness_mm: Mm,
    pub flange_extension_mm: Mm,
    pub clamp_rotation_deg: Deg,
    pub clamp_ear_thickness_mm: Mm,
    pub clamp_gap_mm: Mm,
    pub clamp_bolt_count: u8,
    pub clamp_bolt_size_mm: f32,
    pub clamp_corner_radius_mm: f32,
    pub compression_limiter_enabled: bool,
    pub tie_rod_m8_enabled: bool,
    pub lid_thickness_mm: Mm,
    pub lid_pocket_depth_mm: Mm,
    pub tpu_ring_width_mm: Mm,
    pub tpu_ring_height_mm: Mm,
    pub hinge_offset_mm: Mm,
    pub lever_drop_angle_deg: Deg,
    pub neck_thread_d_mm: Mm,
    pub thread_pitch_mm: Mm,
    pub thread_radial_clearance_mm: Mm,
    pub bullet_od_mm: Mm,
    pub bullet_length_mm: Mm,
    pub bullet_wall_mm: Mm,
    pub bullet_fill_mass_kg: Kg,
    pub counterweight_shape: u8,
    pub counterweight_infill_pct: u8,
    pub fill_density_kg_m3: f32,
    pub cap_thread_d_mm: Mm,
    pub torsion_spring_enabled: bool,
    pub bumper_enabled: bool,
    pub bumper_contact_angle_deg: Deg,
    pub bumper_width_mm: Mm,
    pub bumper_height_mm: Mm,
    pub material_z_strength_mpa: Mpa,
    pub mesh_segments: u32,
    pub model_threads: bool,
}

impl Default for ChuteConfig {
    fn default() -> Self {
        Self::dn300_v5()
    }
}

impl ChuteConfig {
    /// KG DN 300 (OD 315.0 / ID 299.6 mm) V5 default with clamp rotated 90 deg from hinge.
    pub fn dn300_v5() -> Self {
        Self {
            pipe_od_mm: Mm(315.0),
            pipe_id_mm: Mm(299.6),
            sleeve_height_mm: Mm(150.0),
            sleeve_wall_mm: Mm(6.0),
            stop_step_thickness_mm: Mm(12.0),
            flange_extension_mm: Mm(5.5),
            clamp_rotation_deg: Deg(90.0),
            clamp_ear_thickness_mm: Mm(16.0),
            clamp_gap_mm: Mm(3.0),
            clamp_bolt_count: 3,
            clamp_bolt_size_mm: 5.0,
            clamp_corner_radius_mm: 5.0,
            compression_limiter_enabled: true,
            tie_rod_m8_enabled: false,
            lid_thickness_mm: Mm(16.0),
            lid_pocket_depth_mm: Mm(8.0),
            tpu_ring_width_mm: Mm(8.0),
            tpu_ring_height_mm: Mm(5.7),
            hinge_offset_mm: Mm(26.5), // x = 163.5 + 26.5 = 190.0 mm
            lever_drop_angle_deg: Deg(15.0),
            neck_thread_d_mm: Mm(36.0),
            thread_pitch_mm: Mm(4.0),
            thread_radial_clearance_mm: Mm(0.20),
            bullet_od_mm: Mm(62.0),
            bullet_length_mm: Mm(198.0),
            bullet_wall_mm: Mm(5.0),
            bullet_fill_mass_kg: Kg(1.20),
            counterweight_shape: 0,
            counterweight_infill_pct: 100,
            fill_density_kg_m3: 4600.0,
            cap_thread_d_mm: Mm(54.0),
            torsion_spring_enabled: false,
            bumper_enabled: true,
            bumper_contact_angle_deg: Deg(91.3),
            bumper_width_mm: Mm(23.6),
            bumper_height_mm: Mm(25.6),
            material_z_strength_mpa: Mpa(PETG_Z_STRENGTH_MPA),
            mesh_segments: 72,
            model_threads: true,
        }
    }

    pub fn sleeve_outer_r_mm(&self) -> f32 {
        self.pipe_od_mm.0 * 0.5 + DEFAULT_PIPE_FIT_CLEARANCE_MM + self.sleeve_wall_mm.0
    }

    pub fn sleeve_socket_r_mm(&self) -> f32 {
        self.pipe_od_mm.0 * 0.5 + DEFAULT_PIPE_FIT_CLEARANCE_MM
    }

    pub fn sealing_flange_r_mm(&self) -> f32 {
        self.sleeve_outer_r_mm() + self.flange_extension_mm.0
    }

    pub fn hinge_x_mm(&self) -> f32 {
        self.sleeve_outer_r_mm() + self.hinge_offset_mm.0
    }

    pub fn lid_od_mm(&self) -> f32 {
        self.sealing_flange_r_mm() * 2.0 - 2.0
    }

    pub fn validate(&self) -> Result<(), ValidationError> {
        if self.pipe_id_mm.0 <= 40.0 || self.pipe_od_mm.0 <= self.pipe_id_mm.0 + 2.0 {
            return Err(ValidationError::InvalidPipeDimensions);
        }
        if self.sleeve_wall_mm.0 < MIN_SLEEVE_WALL_MM {
            return Err(ValidationError::WallTooThin);
        }
        if self.sleeve_height_mm.0 < 50.0 || self.sleeve_height_mm.0 > 400.0 {
            return Err(ValidationError::InvalidSleeveHeight);
        }
        if self.clamp_rotation_deg.0 < 30.0 || self.clamp_rotation_deg.0 > 330.0 {
            return Err(ValidationError::InvalidClampAngle);
        }
        if self.bullet_od_mm.0 - 2.0 * self.bullet_wall_mm.0 < self.neck_thread_d_mm.0 + 2.0 {
            return Err(ValidationError::BulletTooSmallForThread);
        }
        if self.cap_thread_d_mm.0 >= self.bullet_od_mm.0 - 2.0 * MIN_THREAD_WALL_MM {
            return Err(ValidationError::CapThreadTooLarge);
        }
        if self.mesh_segments < 24 || self.mesh_segments > 256 {
            return Err(ValidationError::InvalidMeshResolution);
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ValidationError {
    InvalidPipeDimensions,
    WallTooThin,
    InvalidSleeveHeight,
    InvalidClampAngle,
    BulletTooSmallForThread,
    CapThreadTooLarge,
    InvalidMeshResolution,
}
