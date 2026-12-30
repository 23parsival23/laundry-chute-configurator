# Pre-Release Security & CRA Checklist

- [x] Replace `https://example.invalid/updates/latest.json` in `src-tauri/tauri.conf.json` with GitHub Releases endpoint.
- [x] Replace `DUMMY_ED25519_PUBLIC_KEY_REPLACE_BEFORE_RELEASE` in `src-tauri/tauri.conf.json` with real Ed25519 public key (private key stored only in GitHub Actions secret `TAURI_SIGNING_PRIVATE_KEY`).
- [x] Replace `security@example.invalid` in `SECURITY.md` with GitHub Private Vulnerability Reporting URL (enable in repo settings before going public).
- [ ] Generate and commit `Cargo.lock` and `web/package-lock.json`.
- [x] Run `cargo test` and `cargo clippy -- -D warnings` (verified in CI run `50673181898`).
- [ ] Run `cargo audit` (0 high/critical advisories).
- [x] Run `npm --prefix web audit --audit-level=high` (0 high/critical advisories, verified in CI run `50673181898`).
- [x] Run `npm --prefix web run typecheck`, `npm --prefix web run test`, `npm --prefix web run build` (verified in CI run `50673181898`).
- [ ] Regenerate full transitive CycloneDX SBOM (`compliance/SBOM.cdx.json`) via `cargo-cyclonedx` / `syft`.
- [ ] Sign release artifacts with Ed25519 key (stored in CI secret, never in Git) and publish `SHA256SUMS.txt` + `latest.json`.
- [ ] Verify offline PWA mode & WCAG AA contrast (≥ 4.5:1) in headless browser test.
