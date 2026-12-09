# CI/CD Trexo — Staging & Production

Trexo berjalan di **PC hosting** (bukan VPS — VPS `103.93.135.76` sudah tidak dipakai),
dengan dua environment terpisah, sama seperti SEMU AMIS.

| | Production | Staging |
|---|---|---|
| Domain | https://trexo.anaki.id | https://stg-trexo.anaki.id |
| Branch | `main` | `develop` |
| Jenkins job | `trexo` | `stg-trexo` |
| Compose | `docker-compose.yml` (project `trexo-prod`) | `docker-compose.stg.yml` (project `stg-trexo`) |
| Container | `trexo-frontend`, `trexo-backend` | `stg-trexo-frontend`, `stg-trexo-backend` |
| Database | `trexo` (user `trexo_prod`) | `trexo_stg` (user `trexo_stg`) |
| Checkout server | `/home/KAWALI/apps/trexo/production` | `/home/KAWALI/apps/trexo/staging` |
| Secret server | `.env.production` di checkout | `.env.staging` di checkout |

```
Browser ─► Cloudflare ─► tunnel anaki-home ─► nginx-proxy ─► <prefix>-frontend:3000 (Next.js, better-auth)
                                                                   │  BFF /api/v1/*
                                                                   ▼
                                                            <prefix>-backend:8080 (Go) ─► mysql-server
```

Dokumentasi infrastruktur lengkap (Nginx, tunnel, MySQL, Jenkins): `/home/KAWALI/README.md` di PC hosting.

---

## 1. Alur kerja harian

```bash
# 1. Ambil perubahan terbaru (WAJIB bila bergantian device)
git switch develop
git pull --ff-only origin develop

# 2. Coding & cek build
(cd backend && go build ./... && go test ./...)
(cd frontend && yarn build)

# 3. Commit & push ke develop
git add <file>
git commit -m "feat: jelaskan perubahan"
git push origin develop

# 4. Deploy STAGING, tunggu selesai, lalu uji https://stg-trexo.anaki.id
python tools/publish_trexo.py --stg --wait
```

Bila staging sudah OK, samakan `main` dengan `develop`:

- **Cara A (disarankan):** buka `https://github.com/aridutomo/trexo/compare/main...develop`
  → **Create pull request** → **Merge pull request**.
- **Cara B (terminal):**
  ```bash
  git fetch origin && git switch main && git pull --ff-only origin main
  git merge --no-ff origin/develop -m "Merge develop into main"
  git push origin main
  git switch develop
  ```

Lalu deploy PRODUCTION:

```bash
python tools/publish_trexo.py --wait        # tanpa --stg = production
python tools/publish_trexo.py --status      # status build terakhir
```

Aturan:
- Commit hanya di `develop`; `main` hanya berubah lewat merge dari `develop`.
- Uji di staging dulu sebelum production.
- Migrasi DB (`backend/db/migrations`) jalan otomatis saat backend start. Migrasi pertama kali
  dijalankan di staging, jadi kesalahan ketahuan sebelum menyentuh data production.

---

## 2. Setup device baru (sekali per device)

### 2.1 SSH key GitHub

```bash
ssh-keygen -t ed25519 -C "trexo-<nama-device>"
cat ~/.ssh/id_ed25519.pub     # tempel di github.com → Settings → SSH and GPG keys → New SSH key
ssh -T git@github.com         # "Hi aridutomo! ..." = berhasil
```

Satu key per device; jangan menyalin private key antar device.

### 2.2 Clone

```bash
git clone git@github.com:aridutomo/trexo.git
cd trexo
git switch develop
git config user.name "Ari Dwi Utomo"
git config user.email "124109277+aridutomo@users.noreply.github.com"
```

### 2.3 Token Jenkins (untuk publish)

1. Login `https://jenkins.anaki.id` → klik nama user → **Security / Configure** → **API Token**
   → **Add new Token** → nama device (mis. `laptop-kantor`) → **Generate** → salin (hanya tampil sekali).
2. Buat `.env` di root repo (sudah di-ignore Git):
   ```bash
   cp tools/.env.example .env
   ```
   ```dotenv
   JENKINS_URL=https://jenkins.anaki.id
   JENKINS_USER=<username-jenkins>
   JENKINS_TOKEN=<token>
   ```
3. Tes:
   ```bash
   pip install requests
   python tools/publish_trexo.py --test     # harus "Connection successful", job trexo & stg-trexo terlihat
   ```

Satu token per device; bila device hilang cukup token itu yang dicabut.

### 2.4 Menjalankan lokal

Lihat `README.md` (bagian *Menjalankan (lokal)*) dan `docs/LOCAL_STG_PROD.md`.

---

## 3. Di PC hosting (referensi admin)

### File & lokasi

| Lokasi | Isi |
|---|---|
| `/home/KAWALI/infra/jenkins/pipelines/deploy-trexo.sh` | Script deploy: cek checkout bersih & branch benar → `git merge --ff-only` → `docker compose up -d --build --wait` → health check |
| `/home/KAWALI/infra/compose/trexo-production.yml` | Override: DSN `trexo_prod`, network `db-network` |
| `/home/KAWALI/infra/compose/trexo-staging.yml` | Override: DSN `trexo_stg`, network `db-network` |
| `/home/KAWALI/infra/mysql/app-users.env` | `TREXO_PROD_DB_PASSWORD`, `TREXO_STG_DB_PASSWORD` |
| `/home/KAWALI/apps/trexo/<env>/.env.<env>` | `BETTER_AUTH_SECRET` (beda per environment), `GO_API_KEY`, `BFF_API_KEYS` |
| `/home/KAWALI/infra/nginx/conf.d/trexo.conf`, `stg-trexo.conf` | Routing domain → container frontend |

### Deploy manual (tanpa Jenkins)

```bash
bash /home/KAWALI/infra/jenkins/pipelines/deploy-trexo.sh staging      # atau production
```

### Cek kesehatan

```bash
docker ps --filter name=trexo
docker exec stg-trexo-backend wget -qO- http://127.0.0.1:8080/healthz
curl -I https://stg-trexo.anaki.id
docker logs --tail 50 stg-trexo-frontend
```

### Backup DB sebelum deploy production

```bash
docker exec mysql-server sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction trexo' \
  > /home/KAWALI/backups/mysql/trexo-$(date +%Y%m%d-%H%M).sql
```

---

## 4. Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| Halaman "Sedang ada pembaruan" | Container frontend mati / sedang deploy | `docker ps --filter name=trexo`, `docker logs <container>` |
| Deploy gagal "memiliki perubahan lokal" | Ada file diubah langsung di checkout server | `git status` di `/home/KAWALI/apps/trexo/<env>`; pindahkan perubahan lewat GitHub |
| Deploy gagal "ada di branch X" | Checkout server di branch yang salah | production harus `main`, staging harus `develop` (`git switch <branch>`) |
| `publish_trexo.py`: 401 | Token salah / dicabut | Buat token baru (§2.3) |
| `publish_trexo.py`: timeout | PC hosting / tunnel mati | Nyalakan PC; `systemctl --user status cloudflared` |
| Login gagal setelah ganti secret | `BETTER_AUTH_SECRET` berubah → sesi lama tidak valid | Login ulang; jangan ganti secret production tanpa alasan |
| Backend crash: `Dirty database version N` | Migrasi gagal di tengah | Perbaiki SQL, lalu `UPDATE schema_migrations SET dirty=0, version=N-1` dan deploy ulang |
| `git push` ditolak | Device lain push duluan | `git pull --rebase origin develop`, lalu push lagi |
