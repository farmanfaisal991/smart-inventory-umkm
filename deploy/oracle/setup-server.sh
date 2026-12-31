#!/usr/bin/env bash
# Menyiapkan VM Ubuntu 24.04 (Oracle Cloud Always Free) untuk Smart Inventory:
# Nginx, PHP 8.4, MySQL, Composer, database, backend Laravel, HTTPS, dan cron.
#
# Jalankan sebagai user "ubuntu" dari folder repository yang sudah di-clone ke /var/www:
#   DOMAIN=namaanda.duckdns.org EMAIL=email@anda.com bash deploy/oracle/setup-server.sh
#
# Variabel opsional:
#   EMAIL      email untuk pemberitahuan Let's Encrypt (boleh kosong)
#   SEED_DEMO  yes (bawaan) = server demo (APP_ENV=staging) dan isi data demo bila database kosong;
#              no = APP_ENV=production tanpa data demo
#
# Aman dijalankan ulang: langkah yang sudah selesai dilewati atau diisi dengan nilai yang sama.
set -euo pipefail
umask 002

DOMAIN="${DOMAIN:?Isi DOMAIN, mis. DOMAIN=namaanda.duckdns.org bash deploy/oracle/setup-server.sh}"
EMAIL="${EMAIL:-}"
SEED_DEMO="${SEED_DEMO:-yes}"

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_DIR="$APP_DIR/backend"
CURRENT_USER="$(id -un)"
PHP_VERSION="8.4"
PHP_BIN="/usr/bin/php$PHP_VERSION"
DB_NAME="smart_inventory"
DB_USER="inventory_app"
DB_PASSWORD_FILE="$HOME/.smart-inventory-db-password"
FW_RULE=(-p tcp -m conntrack --ctstate NEW -m multiport --dports 80,443 -j ACCEPT)

step() {
    printf '\n==> %s\n' "$1"
}

# VM baru sering masih menjalankan update otomatis; tunggu kunci dpkg sampai 10 menit.
# confdef/confold: pertahankan file konfigurasi lama tanpa bertanya saat upgrade.
apt_get() {
    sudo -E apt-get -o DPkg::Lock::Timeout=600 \
        -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold "$@"
}

set_env() {
    local key="$1"
    local value="$2"
    if grep -q "^${key}=" .env; then
        sed -i "s|^${key}=.*|${key}=${value}|" .env
    else
        printf '%s=%s\n' "$key" "$value" >> .env
    fi
}

# DemoSeeder menolak berjalan di production, jadi server demo memakai APP_ENV=staging.
# Pesan error tetap disembunyikan karena APP_DEBUG=false.
if [ "$SEED_DEMO" = "yes" ]; then
    APP_ENV_VALUE="staging"
else
    APP_ENV_VALUE="production"
fi

if [ "$(id -u)" -eq 0 ]; then
    echo "Jalankan sebagai user biasa (ubuntu), bukan root. Script memakai sudo bila perlu." >&2
    exit 1
fi

if [ ! -f "$BACKEND_DIR/artisan" ]; then
    echo "Folder backend tidak ditemukan di $APP_DIR. Jalankan script dari repository yang sudah di-clone." >&2
    exit 1
fi

export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a

# VM kecil (mis. VM.Standard.E2.1.Micro, RAM 1 GB) butuh swap agar composer tidak kehabisan memori.
if [ "$(awk '/MemTotal/ {print $2}' /proc/meminfo)" -lt 2000000 ] && [ -z "$(swapon --show)" ]; then
    step "Membuat swap 2 GB"
    sudo fallocate -l 2G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab > /dev/null
fi

step "Memperbarui sistem dan memasang Nginx, MySQL, Certbot"
apt_get update
apt_get -y upgrade
apt_get -y install ca-certificates curl git unzip openssl nginx mysql-server \
    certbot python3-certbot-nginx iptables-persistent

step "Memasang PHP $PHP_VERSION"
# Ubuntu 24.04 hanya menyediakan PHP 8.3, sedangkan composer.lock membutuhkan PHP >= 8.4.
if ! apt-cache policy "php$PHP_VERSION-fpm" | grep -q 'Candidate: [0-9]'; then
    curl -sSL https://packages.sury.org/php/README.txt | bash
fi
apt_get -y install "php$PHP_VERSION-fpm" "php$PHP_VERSION-cli" "php$PHP_VERSION-opcache" \
    "php$PHP_VERSION-mysql" "php$PHP_VERSION-mbstring" "php$PHP_VERSION-xml" "php$PHP_VERSION-curl" \
    "php$PHP_VERSION-zip" "php$PHP_VERSION-bcmath" "php$PHP_VERSION-intl"
sudo update-alternatives --set php "$PHP_BIN"

# Batas unggah PHP di atas batas validasi gambar (2 MB) agar pesan validasi Laravel yang tampil.
printf 'upload_max_filesize = 4M\npost_max_size = 8M\nexpose_php = Off\n' \
    | sudo tee "/etc/php/$PHP_VERSION/fpm/conf.d/99-smart-inventory.ini" > /dev/null

# File yang dibuat PHP-FPM (log, cache, gambar) tetap bisa ditulis user ubuntu lewat grup www-data.
sudo mkdir -p "/etc/systemd/system/php$PHP_VERSION-fpm.service.d"
printf '[Service]\nUMask=0002\n' \
    | sudo tee "/etc/systemd/system/php$PHP_VERSION-fpm.service.d/umask.conf" > /dev/null
sudo systemctl daemon-reload
sudo systemctl restart "php$PHP_VERSION-fpm"

step "Memasang Composer"
if ! command -v composer > /dev/null 2>&1; then
    expected_signature="$(curl -fsSL https://composer.github.io/installer.sig)"
    "$PHP_BIN" -r "copy('https://getcomposer.org/installer', '/tmp/composer-setup.php');"
    actual_signature="$("$PHP_BIN" -r "echo hash_file('sha384', '/tmp/composer-setup.php');")"
    if [ "$expected_signature" != "$actual_signature" ]; then
        rm -f /tmp/composer-setup.php
        echo "Checksum installer Composer tidak cocok, pemasangan dibatalkan." >&2
        exit 1
    fi
    sudo "$PHP_BIN" /tmp/composer-setup.php --quiet --install-dir=/usr/local/bin --filename=composer
    rm -f /tmp/composer-setup.php
fi

step "Menyiapkan database MySQL"
if [ -f "$DB_PASSWORD_FILE" ]; then
    DB_PASSWORD="$(cat "$DB_PASSWORD_FILE")"
else
    DB_PASSWORD="$(openssl rand -hex 16)"
    (umask 077 && printf '%s' "$DB_PASSWORD" > "$DB_PASSWORD_FILE")
fi
sudo mysql <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL

step "Menyiapkan backend Laravel"
cd "$BACKEND_DIR"
if [ ! -f .env ]; then
    cp .env.example .env
fi
set_env APP_ENV "$APP_ENV_VALUE"
set_env APP_DEBUG false
set_env APP_URL "https://$DOMAIN"
set_env LOG_LEVEL warning
set_env DB_PASSWORD "$DB_PASSWORD"
set_env CORS_ALLOWED_ORIGINS "https://$DOMAIN"
# Tautan di email lupa password membuka halaman frontend di domain yang sama.
set_env FRONTEND_URL "https://$DOMAIN"

composer install --no-dev --optimize-autoloader --no-interaction

if ! grep -q '^APP_KEY=base64:' .env; then
    "$PHP_BIN" artisan key:generate --force
fi

# storage dan bootstrap/cache: pemilik ubuntu, grup www-data (PHP-FPM dan Nginx), tertutup untuk user lain.
sudo usermod -aG www-data "$CURRENT_USER"
sudo chown -R "$CURRENT_USER":www-data storage bootstrap/cache
sudo find storage bootstrap/cache -type d -exec chmod 2770 {} +
sudo find storage bootstrap/cache -type f -exec chmod 660 {} +
sudo chgrp www-data .env
chmod 640 .env

"$PHP_BIN" artisan migrate --force

if [ "$SEED_DEMO" = "yes" ]; then
    business_count="$(sudo mysql -N -B -e "SELECT COUNT(*) FROM \`$DB_NAME\`.businesses")"
    if [ "$business_count" = "0" ]; then
        step "Mengisi data demo"
        "$PHP_BIN" artisan db:seed --force
    fi
fi

"$PHP_BIN" artisan storage:link 2> /dev/null || true
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache
"$PHP_BIN" artisan view:cache

if ! sudo -u www-data test -r "$BACKEND_DIR/public/index.php"; then
    echo "Nginx (www-data) tidak bisa membaca $APP_DIR. Clone repository ke /var/www, bukan ke folder home." >&2
    exit 1
fi

step "Mengonfigurasi Nginx"
nginx_site="/etc/nginx/sites-available/smart-inventory"
sed -e "s|__DOMAIN__|$DOMAIN|g" -e "s|__APP_DIR__|$APP_DIR|g" -e "s|__PHP_VERSION__|$PHP_VERSION|g" \
    "$APP_DIR/deploy/oracle/nginx-smart-inventory.conf" | sudo tee "$nginx_site" > /dev/null
sudo ln -sf "$nginx_site" /etc/nginx/sites-enabled/smart-inventory
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

step "Membuka port 80 dan 443 di firewall VM"
# Image Ubuntu di Oracle Cloud menolak semua port selain 22 lewat iptables.
if ! sudo iptables -C INPUT "${FW_RULE[@]}" 2> /dev/null; then
    reject_line="$(sudo iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" {print $1; exit}')"
    if [ -n "$reject_line" ]; then
        sudo iptables -I INPUT "$reject_line" "${FW_RULE[@]}"
    else
        sudo iptables -A INPUT "${FW_RULE[@]}"
    fi
    sudo netfilter-persistent save
fi

step "Memasang cron untuk scheduler Laravel (backup harian dan pembersihan token)"
cron_line="* * * * * umask 002; cd $BACKEND_DIR && $PHP_BIN artisan schedule:run >> /dev/null 2>&1"
(crontab -l 2> /dev/null | grep -v 'artisan schedule:run' || true; echo "$cron_line") | crontab -

step "Memasang sertifikat HTTPS (Let's Encrypt)"
public_ip="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]' || true)"
domain_ip="$(getent ahostsv4 "$DOMAIN" | awk 'NR == 1 {print $1}' || true)"
https_ready="no"
if [ -z "$public_ip" ] || [ "$public_ip" != "$domain_ip" ]; then
    echo "PERINGATAN: $DOMAIN mengarah ke '${domain_ip:-tidak ditemukan}', sedangkan IP publik VM '${public_ip:-tidak diketahui}'."
    echo "Perbaiki IP di DuckDNS, tunggu 1-2 menit, lalu jalankan ulang script ini."
else
    email_args=(--register-unsafely-without-email)
    if [ -n "$EMAIL" ]; then
        email_args=(-m "$EMAIL")
    fi
    if sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect \
        --keep-until-expiring "${email_args[@]}"; then
        https_ready="yes"
    else
        echo "Certbot gagal. Pastikan port 80 dan 443 sudah dibuka di Security List Oracle, lalu jalankan ulang script ini."
    fi
fi

step "Ringkasan"
echo "Password database tersimpan di $DB_PASSWORD_FILE (sudah diisi juga ke backend/.env)."
if [ "$https_ready" = "yes" ]; then
    curl -fsS "https://$DOMAIN/api/v1/health" && echo || echo "Health check belum berhasil, periksa log: $BACKEND_DIR/storage/logs/laravel.log"
fi
if [ ! -f "$APP_DIR/frontend/dist/index.html" ]; then
    echo "Frontend belum diunggah: build di laptop lalu salin folder dist ke $APP_DIR/frontend/ (deploy/oracle/README.md)."
fi
if [ -f /var/run/reboot-required ]; then
    echo "Update sistem meminta restart VM: jalankan 'sudo reboot' setelah selesai, lalu SSH lagi."
fi
echo "Alamat aplikasi: https://$DOMAIN"
