# Threat Analysis & Risk Assessment (TARA)

**System:** Laundry Chute Configurator (V5) — Offline-first Desktop (Tauri v2) & Web (WASM/WebGL2)  
**Standard Alignment:** EU Cyber Resilience Act (Reg. (EU) 2024/2847), ISO/SAE 21434-style scoring (`Severity 1–5 × Likelihood 1–5 = Score 1–25`).

## 1. Assets Protected
| ID | Asset | Security Property |
| :--- | :--- | :--- |
| A1 | Application binary & WASM module | Integrity, Authenticity |
| A2 | Auto-updater channel & `latest.json` | Integrity, Anti-Downgrade |
| A3 | User configuration & exported STL/3MF/SVG/CSV | Integrity, Confidentiality (local-only) |
| A4 | Host OS (Windows/Linux/macOS) | Isolation, Confidentiality |
| A5 | Physical safety of generated mechanical part | Structural validity, accurate dimensions |

## 2. Threat Matrix
| ID | Threat Scenario | Asset | Sev | Lik | Score (Init) | Mitigation | Residual Risk |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| T1 | Compromised update server serves malicious binary | A1, A2, A4 | 5 | 2 | **10 (MED)** | Tauri v2 Ed25519 signature verification, fixed HTTPS endpoint, anti-downgrade version check, user-triggered updates only | **5 (LOW)** |
| T2 | Supply-chain compromise via unpinned npm/Cargo dependency | A1, A4 | 5 | 3 | **15 (HIGH)** | Exact pinned versions (no `@latest`), `Cargo.lock` / `package-lock.json`, `cargo audit` & `npm audit` in CI, CycloneDX SBOM | **5 (LOW)** |
| T3 | Malicious SVG/HTML injection via custom preset/filename | A3, A4 | 3 | 2 | **6 (LOW)** | Strict CSP (`default-src 'self'; script-src 'self' 'wasm-unsafe-eval'`), strict TS typing, no external CDNs, escaped export names | **3 (LOW)** |
| T4 | Browser UI freeze / DoS from extreme mesh parameters | A3, A4 | 2 | 3 | **6 (LOW)** | Hard validation bounds (`mesh_segments 24..256`, pipe/wall/height limits), execution isolated in Web Worker | **2 (LOW)** |
| T5 | Unsafe mechanical part exported due to invalid wall/thread thickness | A5 | 5 | 2 | **10 (MED)** | Explicit unit types (`Mm`, `Deg`, `Kg`, `Mpa`), Rust `ChuteConfig::validate()` invariants, `cargo test` manifold/clearance checks | **5 (LOW)** |
| T6 | Silent telemetry or unexpected outbound network call | A3, A4 | 3 | 2 | **6 (LOW)** | 100 % offline design, zero analytics/CDNs/external fonts, CSP blocks remote connections by default | **3 (LOW)** |
| T7 | Secret or private key leakage in repository/CI | A2, A4 | 5 | 2 | **10 (MED)** | Placeholder endpoint/pubkey in repo, Ed25519 signing key strictly in CI secret store, pre-release hygiene scan | **5 (LOW)** |
| T8 | File tampering of release downloads | A1 | 4 | 2 | **8 (MED)** | Automated `SHA256SUMS.txt` + Ed25519 signed `latest.json` published per release | **4 (LOW)** |

## 3. Open Pre-Release Actions
1. Replace placeholder updater endpoint and `pubkey` in `src-tauri/tauri.conf.json`.
2. Generate full transitive SBOM from committed `Cargo.lock` and `package-lock.json` in CI.
3. Run `cargo audit`, `npm audit --audit-level=high`, `cargo clippy -- -D warnings`, and E2E CSP/console check prior to tagging `v1.0.0`.
