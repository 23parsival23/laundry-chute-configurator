//! Geometry invariants, determinism, mechanics, and export verification tests.

use laundry_chute_core::units::{Deg, Mm};
use laundry_chute_core::{analyze_mechanics, build_assembly, export_3mf_package, export_binary_stl, ChuteConfig, SlicerProfile};

#[test]
fn dn300_default_is_valid_and_deterministic() {
    let cfg = ChuteConfig::dn300_v5();
    assert!(cfg.validate().is_ok());

    let a1 = build_assembly(&cfg).expect("assembly 1");
    let a2 = build_assembly(&cfg).expect("assembly 2");
    assert_eq!(a1.parts.len(), 6);
    for (p1, p2) in a1.parts.iter().zip(a2.parts.iter()) {
        assert_eq!(p1.mesh.positions, p2.mesh.positions, "bit-identical positions");
        assert_eq!(p1.mesh.indices, p2.mesh.indices, "bit-identical indices");
        assert!(p1.mesh.triangle_count() > 0);
    }
}

#[test]
fn mechanics_clearance_and_bumper_relief_hold() {
    let cfg = ChuteConfig::dn300_v5();
    let rep = analyze_mechanics(&cfg);
    assert!(rep.open_clearance_to_pipe_mm > 35.0, "expected >= 35 mm clearance at 90 deg");
    assert!(rep.safety_factor_with_bumper_15g > rep.safety_factor_no_bumper_15g);
    assert!(rep.safety_factor_with_bumper_15g > 4.0);
}

#[test]
fn clamp_rotation_and_wall_invariants_enforced() {
    let mut cfg = ChuteConfig::dn300_v5();
    cfg.clamp_rotation_deg = Deg(10.0);
    assert!(cfg.validate().is_err());

    cfg = ChuteConfig::dn300_v5();
    cfg.sleeve_wall_mm = Mm(2.0);
    assert!(cfg.validate().is_err());
}

#[test]
fn stl_and_3mf_exports_have_valid_headers() {
    let cfg = ChuteConfig::dn300_v5();
    let asm = build_assembly(&cfg).expect("assembly");
    let stl = export_binary_stl(&asm.parts[0].mesh, "Clamp_Sleeve_150");
    assert_eq!(stl.len(), 84 + asm.parts[0].mesh.triangle_count() * 50);

    let pkg = export_3mf_package(&asm, &SlicerProfile::default());
    assert_eq!(&pkg[0..4], &[0x50, 0x4b, 0x03, 0x04], "ZIP magic");
}
