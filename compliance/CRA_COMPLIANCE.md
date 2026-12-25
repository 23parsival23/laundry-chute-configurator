# EU CRA Compliance Matrix (Regulation (EU) 2024/2847)

> **Status note:** This matrix documents architectural compliance implemented in the source repository. Formal CE / CRA conformity requires running the full build, lockfile SBOM generation, automated audits, and signing steps listed in `SECURITY_CHECKLIST.md`.

## Annex I, Part I — Essential Cybersecurity Requirements (Design)
| Requirement | Implementation | Status |
| :--- | :--- | :--- |
| No known exploitable vulnerabilities at release | Exact version pinning, CI `cargo audit` & `npm audit` gates | Planned CI gate (pending toolchain) |
| Secure by default | 100 % offline, strict CSP, no open network ports, no telemetry | Implemented |
| Protection against unauthorized access / tampering | Ed25519-signed Tauri v2 updater, anti-downgrade, `SHA256SUMS.txt` | Placeholder config ready |
| Confidentiality & integrity of data | Local-only processing (no cloud upload), strict input validation | Implemented |
| Minimize attack surface | Pure Rust `core/` (zero external deps), minimal WASM surface, Web Worker isolation | Implemented |
| Resilience against DoS | Parameter bounds validation, bounded mesh resolution (`24..256`), worker isolation | Implemented |

## Annex I, Part II — Vulnerability Handling Requirements
| Requirement | Implementation | Status |
| :--- | :--- | :--- |
| Machine-readable SBOM | `compliance/SBOM.cdx.json` (CycloneDX 1.5; direct deps) | Direct SBOM created; transitive pending lockfiles |
| Coordinated vulnerability disclosure | `SECURITY.md` with response SLAs | Implemented (placeholder contact) |
| Timely security updates | Signed updater endpoint + explicit cache versioning (`sw.js`) | Implemented |
| Technical documentation & risk assessment | `compliance/TARA.md`, `docs/ARCHITECTURE.md` | Implemented |
| Free & clear security release notes | `.github/workflows/ci-release.yml` release job | Template implemented |
