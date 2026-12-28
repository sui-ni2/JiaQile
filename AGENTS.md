# JiaQile contributor instructions

## Purpose

JiaQile lets an organizer share a blank text checklist. Each participant builds named, ordered PDFs on a trusted device, directly from a local folder. Read README.md and CODEX-TASK.md first. Keep the Chinese and English guides in sync.

## Development and verification

- Open index.html from disk with the adjacent files intact. Preserve file URL support and offline operation.
- Start with Node.js 22.2 or newer and run `node --test` before and after changes. Check affected scripts with `node --check`.
- Follow docs/RELEASING.md. Use `node tools/release.cjs` in an empty output directory, then `node tools/browser-check.cjs --release dist --browsers chromium,firefox` with the documented development packages. Use synthetic data exclusively.
- Verify bundled files with `node tools/bundle.cjs --check`. Rebuild only via `node tools/bundle.cjs` with the exact documented dependencies in an isolated developer directory. Verify license notices and reproducibility.

## Boundaries and rollback

- Record the current Git state first. Preserve uncommitted work and keep a separate snapshot before changing any untracked or modified files. Never reset, delete user data, or rewrite published artifacts.
- Do not read or write credentials, .env files, private application materials, real identities, other projects, or browser profiles. Do not include them in tests, diagnostics or releases.
- Keep dependencies local. No analytics, external fonts, uploads, accounts, or automatic remote requests. Share blank instructions only. Preserve historical sample sources, dates, conditions and manual checks. Do not present them as current guidance.
- No pushes, publication, outreach, submissions or applications without the owner's explicit approval. Never treat automated tests as user adoption.
