# Changelog

All notable changes to carkit are documented here. This project follows
[Semantic Versioning](https://semver.org/) and releases are published as
`vMAJOR.MINOR.PATCH` git tags with matching container images at
`ghcr.io/agilbay04/carkit`.

## [v0.1.0] - 2026-12-29

First public release of carkit, a local-first, account-free career workspace.

### Added

- **Home** launcher with global ID/EN interface language and light/dark/system themes (Ctrl/⌘ + K to find a tool).
- **Job Tracker:** applications in a table or Kanban board, with filters, linked CVs and cover letters, and CSV export.
- **CV Builder:** create and duplicate CVs, choose a layout and font, live A4 preview with autosave drafts, print or save as PDF.
- **Cover Letters:** application letters and offer acceptance replies with live A4 preview, exported to PDF or Word (`.docx`).
- **Photo Editor:** crop and resize photos, adjust brightness, contrast and sharpening with a live preview, export as JPEG, PNG or WebP.
- **Sign:** reusable visual signatures (canvas or upload), PNG download, placement on cover letters and directly on PDF pages. Visual marks only, not certified digital signatures.
- **PDF Tools:** merge, split, extract, reorder, and compress PDF pages entirely on-device.
- **Data Settings:** JSON backup export/restore (merge or replace) and local data reset. Backups are not encrypted; original source PDFs and photos are not included.
- **Deployment:** self-hosted production deployment via GitHub Actions (GHCR image pushed on every `main` push, SSH deploy over Tailscale), plus Docker Compose / Docker CLI self-host installs from source.

### Container image

- `ghcr.io/agilbay04/carkit:v0.1.0` (also pushed as `latest` and by commit SHA).
- Self-host: `docker run -d --name carkit --restart unless-stopped -p 127.0.0.1:4293:8080 ghcr.io/agilbay04/carkit:v0.1.0`, or use the bundled `compose.yaml` with `CARKIT_VERSION` (see README).

[Unreleased]: https://github.com/Agilbay04/carkit/commits/HEAD
[v0.1.0]: https://github.com/Agilbay04/carkit/releases/tag/v0.1.0
