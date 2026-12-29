#!/usr/bin/env bash
# Langkah deploy di server (VPS atau hosting dengan SSH), dijalankan dari folder backend
# setelah kode terbaru diambil (git pull). Contoh:
#   bash deploy.sh
#   PHP_BIN=/opt/alt/php84/usr/bin/php COMPOSER_BIN=/usr/local/bin/composer2 bash deploy.sh
set -euo pipefail

PHP_BIN="${PHP_BIN:-php}"
COMPOSER_BIN="${COMPOSER_BIN:-composer}"

# Pengguna melihat halaman pemeliharaan (503) selama proses berjalan.
"$PHP_BIN" artisan down --retry=60 || true
trap '"$PHP_BIN" artisan up' EXIT

"$PHP_BIN" "$(command -v "$COMPOSER_BIN")" install --no-dev --optimize-autoloader --no-interaction

# Backup dulu: jika migrasi bermasalah, database bisa dikembalikan dengan db:restore.
"$PHP_BIN" artisan db:backup
"$PHP_BIN" artisan migrate --force

"$PHP_BIN" artisan storage:link 2>/dev/null || true
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache
"$PHP_BIN" artisan view:cache

echo "Deploy selesai."
