<p align="center">
  <img src="src-tauri/app-icon.png" alt="Laundry Chute Configurator Icon" width="96" />
</p>

# Laundry Chute Flap Configurator (V5)

<p align="center">
  <strong>✓ Windows (x64 .exe / .msi)</strong> &nbsp;|&nbsp;
  <strong>✓ Linux (AppImage / .deb / .rpm)</strong> &nbsp;|&nbsp;
  <strong>✓ macOS (Apple Silicon .dmg)</strong> &nbsp;|&nbsp;
  <strong>✓ Non-Commercial Personal-Use License</strong>
</p>

**100% offline-first 3D-print configurator** for parametric laundry chute flaps (EN 1401-1 PVC-U **DN 110 – DN 300** KG pipes + custom dimensions).  
Built with **Rust + WebAssembly**, **TypeScript (strict)**, **WebGL2**, **Vite**, **Offline PWA**, and **Tauri v2** (Windows, Linux, macOS) — aligned with the **EU Cyber Resilience Act (Regulation (EU) 2024/2847)**.

> **Desktop Builds (`v0.1.0-alpha`):** All 5 CI jobs (**`rust-core`**, **`web` + `npm audit`**, **Windows**, **Linux**, **macOS**) pass green. See the repository [Releases](https://github.com/23parsival23/laundry-chute-configurator/releases) page for installers and `SHA256SUMS-*.txt`.

![Laundry Chute Flap V5 Frontal and Isometric Animation](docs/images/waescheschacht_animation_iso_front.gif)
*Live animation: Left = Frontal (`XZ` section `y = 0`), Right = Isometric (`3D`) — full `90°` clearance (`38 mm` gap) & upper `Stop_Bumper_TPU` engagement at `91.3°`.*

![Laundry Chute Flap V5 Isometric Closed](docs/images/v5_01_iso_front_right.png)

---

## Table of Contents
1. [Key Features](#key-features)
2. [3D Model, Details & Cross-Sections](#3d-model-details--cross-sections)
3. [Technical Drawings (ISO A3) & Exploded Views](#technical-drawings-iso-a3--exploded-views)
4. [Pipe Size Presets (EN 1401-1 KG)](#pipe-size-presets-en-1401-1-kg)
5. [Exports & Slicer Integration](#exports--slicer-integration)
6. [Languages (i18n) & Signed Updater](#languages-i18n--signed-updater)
7. [Accessibility & Offline-First](#accessibility--offline-first)
8. [EU CRA Compliance & Security](#eu-cra-compliance--security)
9. [Architecture & Local Build](#architecture--local-build)

---

## Key Features

| Area | Feature |
| :--- | :--- |
| **Parametric Geometry** | KG presets (**DN 110 / 125 / 160 / 200 / 250 / 300** + *Custom*), sleeve height (`70–250 mm`), wall thickness (`4–12 mm`), **rotatable clamping flange (`30°–180°`, default `90°` from hinge)**, bolt count (`2–5× M6`). |
| **Counterweight & Damper** | Sleek inline conical bullet with flush screw-in rear plug (`Ø 44–82 mm`, `L 110–250 mm`, fill mass `0.2–2.0 kg`, lever drop `0°–30°`), **upper `Stop_Bumper_TPU`** catching the barrel near its center of percussion (`s ≈ 135 mm`, contact `~91.3°`, **zero lost opening angle**). |
| **Auto Counterweight Sizing** | Enter target closing torque (`Nm`) → automatically computes bullet OD, length, and required steel-ball mass. |
| **3D Viewport & Live Simulation** | Lightweight **WebGL2** with **mouse-centered zoom**, orbit/pan, **live tumbling laundry drop simulation**, `90°` clearance indicator (`38 mm` gap to fall chute), and **live 3D `XZ` section cut**. |
| **Print Bed Fit Check** | Live validation for **`220×220`**, **`256×256`**, and **`350×350 mm`** beds with `45°` diagonal warning and optional dovetail split option. |
| **Weight, Time & Cost Estimator** | Live filament weight (`g`), print time (`h`), and total cost (`€`) including estimated norm-parts pricing and editable `€/kg`. |
| **Save / Load Profiles** | Fully local `.json` export/import with strict bounds validation. |
| **1-Click Test Coupon** | Instant STL export of a compact calibration coupon (`Tr 32×4`, `608-2RS`, `M6`). |

---

## 3D Model, Details & Cross-Sections

### Upper TPU End-Stop Bumper & Tangent Hinge Fairing (`R = 229.1 mm`)
| Bumper & Fairing Detail | Open `90°` (Clear) | Bumper Contact `92°` (`13.7°` Flush) |
| :---: | :---: | :---: |
| ![Bumper & Fairing Detail](docs/images/v5_02_detail_bumper_fairing.png) | ![Open 90°](docs/images/v5_03_open_90deg_iso.png) | ![Bumper Contact 92°](docs/images/v5_04_open_92deg_contact.png) |

### True Cross-Sections (`90°` Open — Damper Mounting)
| Full Section `XZ` (`90°`) | Detail `XZ` Bumper Pocket | Isometric Cutaway `XZ` | Horizontal Cut `XY` (`z = 134 mm`) |
| :---: | :---: | :---: | :---: |
| ![Full Section 90°](docs/images/v5_sec_03_open_90deg_full_xz.png) | ![Detail Bumper Pocket](docs/images/v5_sec_04_open_90deg_bumper_xz.png) | ![Iso Cutaway Bumper](docs/images/v5_sec_05_open_90deg_bumper_iso.png) | ![XY Cut Bumper](docs/images/v5_sec_06_open_90deg_xy_bumper.png) |

### Mechanical Details (Stop Step, Trapezoidal Threads & `M6` Flange)
| Stop Step & Dual TPU Groove | `Tr 32×4` Thread (7 Turns) | Flush `Tr 54×4` Rear Plug | `M6` Clamping Flange (`XY`, `z = 84`) |
| :---: | :---: | :---: | :---: |
| ![Stop Step & TPU](docs/images/v4_sec_03_detail_step_tpu.png) | ![Tr 32x4 Thread](docs/images/v4_sec_04_detail_tr32_thread.png) | ![Tr 54x4 Plug](docs/images/v4_sec_05_detail_tr54_cap.png) | ![M6 Flange](docs/images/v4_sec_06_clamp_xy_top.png) |

---

## Technical Drawings (ISO A3) & Exploded Views

### Exploded Views
| Full Assembly Exploded | Thread & `608-2RS` Bearing Detail |
| :---: | :---: |
| ![Exploded View](docs/images/v4_exp_01_iso_front_right.png) | ![Exploded Thread Detail](docs/images/v4_exp_02_detail_threads.png) |

### Native SolidCraft ISO A3 Overview Sheet
![SolidCraft ISO A3 Overview](docs/images/v5_solidcraft_overview_a3.png)

### Dimensioned Vector Drawings (ISO A3, 7 Sheets)
| New in V5: `Stop_Bumper_TPU` | Full Assembly & BOM |
| :---: | :---: |
| ![Stop Bumper TPU Drawing](docs/images/v5_dwg_06_Stop_Bumper_TPU.svg) | ![Assembly BOM Drawing](docs/images/v5_dwg_07_Assembly_BOM.svg) |

- [Sheet 1 — `Clamp_Sleeve_150`](docs/images/v5_dwg_01_Clamp_Sleeve_150.svg)
- [Sheet 2 — `Lid_Hinge_Monolith`](docs/images/v5_dwg_02_Lid_Hinge_Monolith.svg)
- [Sheet 3 — `CW_Bullet_Body`](docs/images/v5_dwg_03_CW_Bullet_Body.svg)
- [Sheet 4 — `CW_Bullet_Lid`](docs/images/v5_dwg_04_CW_Bullet_Lid.svg)
- [Sheet 5 — `Seal_Ring_TPU`](docs/images/v5_dwg_05_Seal_Ring_TPU.svg)
- [Sheet 6 — `Stop_Bumper_TPU` (New in V5)](docs/images/v5_dwg_06_Stop_Bumper_TPU.svg)
- [Sheet 7 — Full Assembly & BOM](docs/images/v5_dwg_07_Assembly_BOM.svg)

---

## Pipe Size Presets (EN 1401-1 KG)

| Preset | Outer Ø (mm) | Inner Ø (mm) | Rec. Sleeve Height | Rec. Fill Mass |
| :--- | ---: | ---: | ---: | ---: |
| **KG DN 110** | `110.0` | `103.6` | `90 mm` | `0.35 kg` |
| **KG DN 125** | `125.0` | `118.6` | `100 mm` | `0.45 kg` |
| **KG DN 160** | `160.0` | `152.0` | `110 mm` | `0.65 kg` |
| **KG DN 200** | `200.0` | `190.2` | `125 mm` | `0.85 kg` |
| **KG DN 250** | `250.0` | `237.6` | `140 mm` | `1.00 kg` |
| **KG DN 300 (Default)** | `315.0` | `299.6` | `150 mm` | `1.20 kg` |
| **Custom** | manual | manual | configurable | configurable |

---

## Exports & Slicer Integration

| Output | Formats | Contents |
| :--- | :--- | :--- |
| **3D Models** | `3MF`, `STL` | All 6 printable parts in mm; **`.3mf` embeds `Metadata/model_settings.config`** (PrusaSlicer/OrcaSlicer modifiers: `100%` infill / `6` walls on `Tr 32×4` neck, hinge eye & `M6` flange; `20%` gyroid on `Stop_Bumper_TPU`; `+0.20 mm` XY-hole-comp.). |
| **Full BOM** | `PDF`, `CSV` | All printed + purchased parts with estimated weight (`g`), print time (`h`), and cost (`€`). |
| **Purchased Parts BOM** | `PDF`, `CSV` | Norm & hardware shopping list (`Ø 8 h6 × 72`, `2× 608-2RS`, `N× M6×45 DIN 912`, `2N× DIN 9021`, `N× DIN 985`, steel balls, flexible glue, pipe reference). |
| **Drawings + Norm Parts** | `PDF`, `HTML / SVG` | ISO A3 vector sheets covering main dimensions, **dimensioned norm parts**, and full BOM. |
| **Report & Snapshot** | `PNG`, `MD` | Live 3D viewport PNG (including active section cut) & full Markdown report. |

---

## Languages (i18n) & Signed Updater
- **8 Built-in Languages (`web/src/i18n/translations.ts`):** Dropdown selector for **English**, **Deutsch**, **Español**, **Français**, **中文 (简体)**, **العربية (RTL)**, **हिन्दी**, and **Português**.
- **Explicit Signed Updater (`web/src/updater.ts` + Tauri v2):** Zero automatic outbound calls on startup. Clicking **Check for updates** invokes the Ed25519-signed `tauri-plugin-updater` with anti-downgrade verification.

---

## Accessibility & Offline-First
- **High Contrast (WCAG AAA):** Deep navy primary buttons (`#1e3a8a`) with crisp white text (`#ffffff`, **`10.36:1`** contrast), ice-blue headings (`#bfdbfe` on `#182338`, **`11.06:1`**) — no black-on-yellow controls.
- **Color-Blind-Safe:** Status indicators always pair **symbol + text + border** (`✓`, `◆`, `▲`, `⚠`).
- **Keyboard Focus:** Visible `2 px` `:focus-visible` outline on all interactive elements.
- **100% Offline:** Zero external CDNs, webfonts, or telemetry; cache-first PWA service worker (`sw.js`).

---

## EU CRA Compliance & Security
Documented in [`compliance/`](compliance/):
- [`compliance/SBOM.cdx.json`](compliance/SBOM.cdx.json) — CycloneDX 1.5 SBOM (direct dependencies, exact pinned versions & licenses)
- [`compliance/TARA.md`](compliance/TARA.md) — Threat Analysis & Risk Assessment (8 scenarios, Severity × Likelihood, residual risk)
- [`compliance/CRA_COMPLIANCE.md`](compliance/CRA_COMPLIANCE.md) — Traceability matrix against EU CRA (Reg. (EU) 2024/2847) Annex I Parts I & II
- [`compliance/SECURITY_CHECKLIST.md`](compliance/SECURITY_CHECKLIST.md) — Pre-release gate (`cargo audit`, `npm audit`, Ed25519 signing, `SHA256SUMS.txt`)
- [`SECURITY.md`](SECURITY.md) — Coordinated vulnerability disclosure policy (Art. 14 timelines)

---

## Architecture & Local Build
- `core/` — Pure Rust computational kernel (unit-safe types, geometry, solver, binary STL/3MF exporters)
- `core-wasm/` — Thin `wasm-bindgen` wrapper exposing flat `Float32Array`/`Uint32Array` buffers (`release`, `lto = true`, `opt-level = 3`)
- `web/` — TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), WebGL2 renderer, Web Worker (`Transferable Objects`), i18n, updater helper, PDF/CSV/SVG exporters
- `src-tauri/` — Tauri v2 desktop shell with Ed25519 updater configuration (replace placeholders before release)
- `.github/workflows/ci-release.yml` — Automated tests + Multi-OS build matrix (**Windows**, **Linux**, **macOS**)

```powershell
cargo test
cargo clippy -- -D warnings
npm --prefix web install
npm --prefix web run build:wasm
npm --prefix web run typecheck
npm --prefix web run test
npm --prefix web run build
```

---

## License
Free for **personal, private, educational, and non-commercial use**. **Commercial use** (including selling software, exported files, manufactured parts, or paid services) is **strictly prohibited without prior written permission** from the copyright holder. See [`LICENSE`](LICENSE) for full terms. Third-party dependencies remain under their respective open-source licenses (`compliance/SBOM.cdx.json`).
