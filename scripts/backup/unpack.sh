#!/usr/bin/env bash
# Decrypt and unpack a backup made by pack.sh. Works in Git Bash on Windows too.
#   bash scripts/backup/unpack.sh <backup.tgz.gpg> <output folder>
# Asks for the passphrase unless BACKUP_PASSPHRASE is set.
set -euo pipefail
in="$1"; out="$2"
if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  read -r -s -p "Backup passphrase: " BACKUP_PASSPHRASE; echo
fi
mkdir -p "$out"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
if ! printf '%s' "$BACKUP_PASSPHRASE" | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 0 \
     --decrypt --output "$tmp" "$in" 2>/dev/null; then
  echo "Could not decrypt: wrong passphrase or damaged file." >&2; exit 1
fi
tar -xzf "$tmp" -C "$out"
echo "Unpacked into $out:"; ls -l "$out"
