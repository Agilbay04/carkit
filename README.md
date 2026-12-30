# carkit — Career Toolkit

carkit is a private browser workspace for tracking job applications and preparing career documents. No account is required: records stay in the current browser, and document and image processing runs on your device.

## Features

- **Job Tracker:** Track applications in a table or Kanban board, filter records, link saved CVs and cover letters, and export to CSV.
- **CV Builder:** Create and duplicate CVs, choose a layout and font, and use the live A4 preview before printing or saving as PDF. Drafts autosave. The text-based layouts are designed for readability, not guaranteed ATS acceptance.
- **Cover Letters:** Draft application letters or offer acceptance replies, preview them on A4, and export to PDF or Word (`.docx`).
- **Photo Editor:** Crop and resize photos, adjust brightness, contrast and sharpening in a live preview, and export as JPEG, PNG or WebP.
- **Sign:** Save reusable visual signatures, download them as PNG, add them to letters, or place them directly on PDF pages. These are visual marks, not certified digital signatures.
- **PDF Tools:** Merge, split, extract, reorder, and compress PDF pages without uploading files.
- **Data Settings:** Export a JSON backup, merge or replace saved data from a backup, or reset local data. Backups are not encrypted and can contain personal information; original source PDFs and photos are not included.

Use **Ctrl/⌘ + K** to find a tool. The global **ID/EN** control switches the interface language without translating the contents of your documents. Light, dark, and system themes are available.

## Self-host with Docker

Releases are published as SemVer tags (`v0.1.0`, `v0.2.0`, …) with a matching container image at `ghcr.io/agilbay04/carkit`. Install Docker and, for the Compose option, the Docker Compose plugin. You do not need Node.js, pnpm, a database, or a registry account on the host — the GHCR image is public and pulls anonymously.

### Option 1: Docker Compose (prebuilt GHCR image)

Only a `docker-compose.yml` is needed; no clone required:

```yaml
services:
  carkit:
    image: ghcr.io/agilbay04/carkit:v0.1.0
    ports:
      - "127.0.0.1:${APP_PORT:-4293}:8080"
    restart: unless-stopped
    read_only: true
    tmpfs:
      - /tmp:rw,noexec,nosuid,size=32m
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
```

```sh
docker compose up -d --wait
docker compose ps
```

Open **http://localhost:4293** on the Docker host. If that port is in use, set `APP_PORT=4300` in a `.env` file next to the compose file (or in the shell) and open **http://localhost:4300**. Stop the app with `docker compose down`. To update, bump the image tag (or set `CARKIT_VERSION=v0.2.0` when using the bundled `compose.yaml` from the repo) and run `docker compose pull && docker compose up -d --wait`.

### Option 2: Docker CLI (prebuilt GHCR image)

Use this instead of Compose, not at the same time on the same port:

```sh
docker run -d --name carkit --restart unless-stopped \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -p 127.0.0.1:4293:8080 ghcr.io/agilbay04/carkit:v0.1.0
docker ps --filter name=carkit
```

Open **http://localhost:4293**. Stop and remove the container with `docker stop carkit && docker rm carkit`. To update, pull the new tag and recreate the container with the same run flags and port mapping.

### Option 3: Build from source

```sh
git clone https://github.com/Agilbay04/carkit.git
cd carkit
docker build -t carkit:local .
```

Then run the image with the Docker CLI command above, substituting `carkit:local` for the GHCR image, or adapt `compose.yaml` locally. This path needs no registry account either, but the host must build the image (including running the test suite) instead of pulling it.

Both examples listen on loopback only. For access from another device, put an HTTPS reverse proxy in front of carkit and use a stable URL. carkit has no built-in login; add access control at the proxy if needed. Data lives in each browser profile, not in a server database or Docker volume. Export a JSON backup from **Data Settings** before changing hostname, port, protocol, or browser profile, then restore it at the new address. Use HTTPS for PWA features away from localhost.

## Screenshots

### Home

![carkit home in dark mode, with the navigation sidebar and career tools](docs/screenshots/home.jpg)

### Job Tracker

![Job Tracker in Kanban view, with filters and linked documents](docs/screenshots/job-tracker.jpg)

### CV Builder

![carkit CV Builder in dark mode, with the editable form beside a live A4 preview](docs/screenshots/cv-builder.jpg)

### Cover Letters

![Cover letter editor alongside an A4 preview and export buttons](docs/screenshots/cover-letters.jpg)

### Photo Editor

![Photo Editor with crop presets, adjustment sliders and a live preview](docs/screenshots/photo-editor.jpg)

### Sign

![Signature drawing canvas alongside the saved signature library](docs/screenshots/sign.jpg)

### PDF Tools

![PDF page extraction and reordering workspace with selected page thumbnails](docs/screenshots/pdf-tools.jpg)

### Data Settings

![Data Settings with backup, restore and reset controls](docs/screenshots/data-settings.jpg)

<!-- Refresh the deployment from main. -->
