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

Install Docker and, for the Compose option, the Docker Compose plugin. Both options build from source; you do not need Node.js, pnpm, a database, or a registry account on the host.

```sh
git clone https://github.com/Agilbay04/carkit.git
cd carkit
```

### Option 1: Docker Compose

```sh
docker compose up -d --build --wait
docker compose ps
```

Open **http://localhost:4293** on the Docker host. If that port is in use, run `APP_PORT=4300 docker compose up -d --build --wait` and open **http://localhost:4300**. Stop the app with `docker compose down`. To update it, run `git pull --ff-only`, then repeat the same `docker compose up` command (including `APP_PORT` if you changed it).

### Option 2: Docker CLI

Use this instead of Compose, not at the same time on the same port:

```sh
docker build -t carkit:local .
docker run -d --name carkit --restart unless-stopped \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  -p 127.0.0.1:4293:8080 carkit:local
docker ps --filter name=carkit
```

Open **http://localhost:4293**. Stop and remove the container with `docker stop carkit && docker rm carkit`. To update, pull the source, rebuild the image, then stop and remove the old container and run it again with the same port mapping.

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
