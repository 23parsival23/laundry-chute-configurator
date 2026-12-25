//! Explicit physical unit wrappers to prevent unit mix-ups inside the calculation core.

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Mm(pub f32);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Deg(pub f32);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Rad(pub f32);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Kg(pub f32);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Newton(pub f32);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Mpa(pub f32);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct NewtonMeter(pub f32);

impl Deg {
    #[inline]
    pub fn to_rad(self) -> Rad {
        Rad(self.0 * core::f32::consts::PI / 180.0)
    }
}

impl Rad {
    #[inline]
    pub fn to_deg(self) -> Deg {
        Deg(self.0 * 180.0 / core::f32::consts::PI)
    }
}

impl Mm {
    #[inline]
    pub fn to_m(self) -> f32 {
        self.0 * 0.001
    }
}

/// Standard gravitational acceleration (m/s^2).
pub const GRAVITY_M_S2: f32 = 9.80665;
