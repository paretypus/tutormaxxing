# Deployment Plan (Azure VM + CI/CD)

Status: planning notes captured for later. `docker-compose.prod.yml`, `Caddyfile`, and
`.github/workflows/deploy.yml` are **not yet added** to the repo — the contents below are
the starting templates.

Chosen approach: **Option B — a single Azure Linux VM running Docker Compose** (Postgres +
web + Caddy), with GitHub Actions building the image to Azure Container Registry (ACR)
and deploying over SSH. No Azure-only dependencies in the app.

---

## 1. VM Setup

### 1.1 Sizing, region and cost notes

- **OS**: Ubuntu Server LTS (22.04/24.04). Cheapest effective OS option on Azure — Linux
  images have no license premium (Windows/RHEL/SUSE cost extra).
- **RAM matters**: Docker + Postgres + Next.js + Caddy do not fit comfortably in 1 GiB.
  - `Standard_B2ts_v2` / `Standard_B2ats_v2` (1 GiB) — too small, avoid.
  - **`Standard_B2als_v2`** (AMD) or **`Standard_B2ls_v2`** (Intel): 2 vCPU / 4 GiB —
    good minimum when the image is built in CI/ACR and the VM only runs containers.
    Add 2 GiB swap for safety.
  - `Standard_B2as_v2` / `Standard_B2s_v2` (8 GiB): comfortable if building on the VM.
  - Cheaper fallback: `Standard_B1ms` (1 vCPU / 2 GiB) + CI/ACR image build + swap.
- **Arm64** (`Standard_B2pls_v2`, 2 vCPU / 4 GiB) is ~10–12% cheaper than x64 where
  deployable, but requires a **linux/arm64** image build and is often unavailable/quota-
  blocked in East Asia. If needed, use **Southeast Asia (Singapore)** or **Central India**
  (verify SKU availability and quota with `az vm list-skus` / `az vm list-usage`).
- **Region pricing** (Standard_B2als_v2, Linux PAYG, HKD/mo compute 24/7): East Asia ~300,
  Malaysia West / Indonesia Central ~244, Taiwan North ~251, Korea Central ~267,
  Singapore ~269, Japan East/West ~279, East US ~214, Central India ~140. Pick based on
  latency + data-residency needs. Excludes disk, public IP, tax.
- **Auto-shutdown** saves compute cost only when the VM is **Stopped (deallocated)**
  (Portal Stop or VM → Operations → Auto-shutdown), not OS shutdown. Disk + public IP
  are still billed while off. Example (B2als_v2 at ~HKD 298/mo):
  - Off 7h/day (17h running): compute ~211 + disk/IP 60–80 ≈ **HKD 270–290/mo**.
  - Off 12h/day: ~149 + 60–80 ≈ HKD 210–230/mo.
  - Nightly off means the app/DB (and future scheduled jobs) are unavailable while off.
- **Extras**: 64 GB Standard SSD OS disk, no separate data disk (Postgres volume on OS
  disk), dynamic or static public IP (static needed for stable DNS), no reservations by
  default. Set a **Cost Management budget alert** (e.g. HKD 200/400).

### 1.2 Create the VM

Portal → **Virtual machines** → **Create**:

- Resource group: `shine-tutoring-rg`
- Region: same as planned (e.g. East Asia / nearest cheaper region)
- Image: Ubuntu 22.04 or 24.04 LTS
- Size: `Standard_B2als_v2` (or `Standard_B2pls_v2` if Arm64 is deployable)
- Authentication: **SSH public key**
- Inbound ports: allow SSH (22)

### 1.3 Network security group (NSG)

Inbound rules:

- `22` (SSH) — **restricted to your IP**
- `80` and `443` — public
- Do **not** open `5432` (Postgres) or `3000` (Next.js)

### 1.4 Install Docker + basics

```bash
ssh azureuser@<vm-public-ip>
sudo apt update && sudo apt install -y ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # log out/in
```

Also enable UFW (`22/80/443`) and `unattended-upgrades`.

### 1.5 Prepare `/opt/shine` on the VM

Clone the deployment files (or create them there) in `/opt/shine`:

- `docker-compose.prod.yml`
- `Caddyfile`
- `.env` (real secrets, never committed)

Do **not** reuse the dev `docker-compose.yml` as-is: it publishes Postgres `5432` and
uses dev secrets.

Point a DNS `A` record for your domain at the VM public IP **before** starting Caddy so
TLS issuance succeeds.

`docker-compose.prod.yml`:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: shine
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: shine_tutoring
    volumes:
      - shine_pgdata:/var/lib/postgresql/data
    restart: unless-stopped

  web:
    image: shinetutoringacr.azurecr.io/shine-tutoring:${IMAGE_TAG:-latest}
    environment:
      NODE_ENV: production
      APP_URL: https://yourdomain.com
      APP_TIMEZONE: Asia/Hong_Kong
      DATABASE_URL: postgresql://shine:${POSTGRES_PASSWORD}@postgres:5432/shine_tutoring?schema=public
      AUTH_SECRET: ${AUTH_SECRET}
      SEED_ADMIN_EMAIL: ${SEED_ADMIN_EMAIL}
      SEED_ADMIN_PASSWORD: ${SEED_ADMIN_PASSWORD}
      LOG_LEVEL: info
    depends_on:
      postgres:
        condition: service_healthy
    restart: unless-stopped

  caddy:
    image: caddy:2
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    depends_on:
      - web
    restart: unless-stopped

volumes:
  shine_pgdata:
  caddy_data:
  caddy_config:
```

`Caddyfile`:

```caddy
yourdomain.com {
  reverse_proxy web:3000
}
```

`.env` (in `/opt/shine`, permissions restricted):

```text
POSTGRES_PASSWORD=<strong random password>
AUTH_SECRET=<long random string, at least 32 chars>
SEED_ADMIN_EMAIL=<real admin email>
SEED_ADMIN_PASSWORD=<strong initial admin password>
IMAGE_TAG=latest
```

The web container startup runs `prisma migrate deploy` → seed roles/admin → `next start`.

### 1.6 Start

```bash
cd /opt/shine
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml logs -f web
```

Verify:

- `https://yourdomain.com` redirects to `/login`
- Sign in with the seeded admin credentials
- `/api/health` returns `{"status":"ok","timezone":"Asia/Hong_Kong"}`

For HTTPS without a domain (testing only): temporarily expose `3000` to your IP, or use
a `nip.io` hostname with Caddy.

### 1.7 Hardening and operations

- **Secrets**: keep only in `/opt/shine/.env`; later move to Azure Key Vault if desired.
- **Seed credentials**: after first successful deploy you can remove
  `SEED_ADMIN_PASSWORD` from the env; the existing admin remains. Never reuse dev
  credentials (`admin@shine.local` / `shine-admin-dev-123` / `shine` DB password).
- **Backups**: cron `pg_dump` off the VM (e.g. to Azure Blob Storage). Compose volume
  lives on the VM disk.
- **Single instance**: keep one web container — the login rate limiter is in-memory and
  migrations run at container start. Before scaling out, move rate limiting to a shared
  store and run migrations as a separate step.
- **OS updates**: `unattended-upgrades`; periodic `apt upgrade`.
- **Later worker milestone**: add another service to the same compose file using the
  same image/DB.

---

## 2. CI/CD Setup

Two parts: **CI** already exists, **CD** is to be added.

### 2.1 CI — already configured

`.github/workflows/ci.yml` runs on pushes to `main` and pull requests:

- PostgreSQL 16 service container
- `pnpm install`, Prisma generate, migrations, seed
- lint, format check, typecheck
- unit + integration tests
- production build
- Playwright E2E against the production build

Push the repo to GitHub and it runs under the **Actions** tab. For protection:
GitHub repo → **Settings → Branches** → branch protection rule for `main` requiring the
`verify` check to pass before merging.

### 2.2 Prepare the VM once

- Put the production compose files (Section 1.5) in `/opt/shine`.
- Ensure the VM can pull from ACR:
  - Simple: `docker login shinetutoringacr.azurecr.io` once with ACR admin credentials.
  - Better: assign the VM a managed identity with `AcrPull`.

### 2.3 Azure Container Registry + GitHub secrets

1. Portal → **Container Registry** → create `shinetutoringacr` (SKU **Basic**), enable
   **Admin user** (simplest; managed identity/OIDC is the hardened option).
2. GitHub repo → **Settings → Secrets and variables → Actions**, add:

| Secret               | Value                         |
| -------------------- | ----------------------------- |
| `ACR_LOGIN_SERVER`   | `shinetutoringacr.azurecr.io` |
| `ACR_USERNAME`       | ACR → Access keys username    |
| `ACR_PASSWORD`       | ACR → Access keys password    |
| `VM_HOST`            | VM public IP / hostname       |
| `VM_USER`            | `azureuser`                   |
| `VM_SSH_PRIVATE_KEY` | private key for VM SSH        |

Optionally create a GitHub **Environment** named `production` with required reviewers.

### 2.4 Add the CD workflow

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4

      - uses: docker/setup-buildx-action@v3

      - uses: docker/login-action@v3
        with:
          registry: ${{ secrets.ACR_LOGIN_SERVER }}
          username: ${{ secrets.ACR_USERNAME }}
          password: ${{ secrets.ACR_PASSWORD }}

      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: |
            ${{ secrets.ACR_LOGIN_SERVER }}/shine-tutoring:${{ github.sha }}
            ${{ secrets.ACR_LOGIN_SERVER }}/shine-tutoring:latest

      - name: Deploy to VM
        env:
          VM_HOST: ${{ secrets.VM_HOST }}
          VM_USER: ${{ secrets.VM_USER }}
          VM_SSH_PRIVATE_KEY: ${{ secrets.VM_SSH_PRIVATE_KEY }}
          ACR_LOGIN_SERVER: ${{ secrets.ACR_LOGIN_SERVER }}
          ACR_USERNAME: ${{ secrets.ACR_USERNAME }}
          ACR_PASSWORD: ${{ secrets.ACR_PASSWORD }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          echo "$VM_SSH_PRIVATE_KEY" > key
          chmod 600 key
          ssh -i key -o StrictHostKeyChecking=no "$VM_USER@$VM_HOST" \
            "echo '$ACR_PASSWORD' | docker login '$ACR_LOGIN_SERVER' -u '$ACR_USERNAME' --password-stdin && \
             cd /opt/shine && \
             IMAGE_TAG='$IMAGE_TAG' docker compose -f docker-compose.prod.yml pull web && \
             IMAGE_TAG='$IMAGE_TAG' docker compose -f docker-compose.prod.yml up -d web"
```

What it does on every push to `main`:

1. Builds the Docker image and pushes it tagged with the commit SHA (plus `latest`).
2. Logs into ACR on the VM, pulls the SHA-tagged `web` image, restarts only `web`.
3. The web container startup runs `prisma migrate deploy` + seed + start.

### 2.5 Guardrails and notes

- **Gate deployment on CI**: add the deploy job to `ci.yml` with `needs: verify`, or
  trigger `deploy.yml` via `workflow_run` after CI succeeds. As written it runs
  independently of CI.
- **Rollback**: `IMAGE_TAG` is the commit SHA — re-deploy an old tag by re-running with
  that tag (or reverting the commit).
- **Migrations**: run at container start; fine for one web instance. With replicas, run
  migrations as a separate job first and remove them from startup.
- **Auth hardening**: prefer GitHub Actions OIDC with Azure (`azure/login@v2`, federated
  credentials) + ACR push role, and managed identity on the VM for pull, to avoid storing
  cloud passwords. Replace SSH with `azure/webapps-deploy@v3` if moving to App Service.
- **Arm64 builds**: if using an Arm64 VM, add `docker/setup-qemu-action@v3` and
  `platforms: linux/arm64` to the build step (or use an arm64 runner).

---

## 3. Alternative (not chosen): App Service + Flexible Server + ACR

A managed alternative discussed, ~HKD 300–400/mo:

- Azure Database for PostgreSQL Flexible Server (Burstable B1ms, 32 GB, public access
  allowed for Azure services, SSL required), DB `shine_tutoring`
- Azure Container Registry (Basic)
- Web App for Containers (Linux, Basic B1, ACR image, `WEBSITES_PORT=3000`)
- Env vars: `APP_URL`, `APP_TIMEZONE=Asia/Hong_Kong`, `DATABASE_URL` (with
  `sslmode=require`), `AUTH_SECRET`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`,
  `LOG_LEVEL=info`
- Always on, HTTPS Only, min TLS 1.2, health check `/api/health`; keep 1 instance
- Build image via `az acr build` (no local Docker) in Azure Cloud Shell; redeploy by
  building a new tag and updating the Web App container tag
- Note: verify the Dockerfile builds (add
  `RUN corepack prepare pnpm@9.15.4 --activate` to the base stage if pnpm download fails
  on startup)

The VM approach above was chosen as simpler and cheaper.
