#!/usr/bin/env bash
# Pack a backup folder into one encrypted file (AES-256, passphrase from BACKUP_PASSPHRASE).
#   bash scripts/backup/pack.sh <folder> <output.tgz.gpg>
set -euo pipefail
src="$1"; out="$2"
if [ -z "${BACKUP_PASSPHRASE:-}" ]; then echo "BACKUP_PASSPHRASE is not set." >&2; exit 1; fi
if [ "${#BACKUP_PASSPHRASE}" -lt 16 ]; then echo "BACKUP_PASSPHRASE must be at least 16 characters." >&2; exit 1; fi
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
tar -czf "$tmp" -C "$src" .
printf '%s' "$BACKUP_PASSPHRASE" | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 0 \
  --symmetric --cipher-algo AES256 --output "$out" "$tmp"
echo "Encrypted backup: $out ($(wc -c < "$out") bytes)"
