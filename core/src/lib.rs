//! Pure Rust computational kernel for parametric laundry chute flaps (V5 architecture).
//!
//! No DOM, UI, network, or filesystem dependencies. Identical inputs always produce
//! bit-identical meshes, solver outputs, and STL/3MF exports.

pub mod export;
pub mod geometry;
pub mod mesh;
pub mod params;
pub mod solver;
pub mod units;

pub use export::{export_3mf_package, export_binary_stl, SlicerProfile};
pub use geometry::{build_assembly, AssemblyMesh, PartId, PartMesh};
pub use params::{ChuteConfig, ValidationError};
pub use solver::{analyze_mechanics, MechanicsReport};
