# CAD / WASM / Windows Installer Checklist (Workspace Rule)

Learned from `laundry-chute-configurator` v0.1.x → v0.2.0 debugging:

1. **UI ↔ WASM Parity:** Every user-facing parameter affecting geometry or material strength MUST have:
   - a Rust `ChuteConfig` field (`core/src/params.rs`),
   - a `WasmChuteConfig` setter (`core-wasm/src/lib.rs`) wired in `web/src/worker/geometryWorker.ts`, and
   - a `cargo test` verifying changing it updates mesh geometry or mechanics output.
2. **Watertight Hole Meshing:** Never ray-clip radial hole rings against rectangular cell walls; inject every exterior corner and corner-arc vertex explicitly into the closed CCW outer loop.
3. **No Coplanar Assembly Faces:** Offset mating display surfaces by ≥ `0.5 mm` or model explicit recesses/chamfers to prevent WebGL2 z-fighting.
4. **Windows Tauri Packaging & Lock Diagnostics:** Use **WiX `.msi`** (with `WindowEvent::Destroyed -> std::process::exit(0)`) instead of NSIS `.exe`. On file-lock failures, run a read-only `File::Open(ReadWrite, None)` + `Get-Service` probe before guessing the locking process (e.g. antivirus host `mc-fw-host`).
