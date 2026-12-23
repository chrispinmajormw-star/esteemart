#!/usr/bin/env bash
# Restore a database backup (roles.sql, schema.sql, data.sql) into a Supabase
# database. Use a NEW, EMPTY project unless you really mean to overwrite.
#   bash scripts/backup/restore_db.sh <unpacked backup folder> "<session pooler connection string>"
# Everything runs in one transaction: if anything fails, nothing is changed.
set -euo pipefail
dir="$1"; url="$2"
for f in schema.sql data.sql; do
  [ -s "$dir/$f" ] || { echo "Missing $dir/$f" >&2; exit 1; }
done
args=(--single-transaction --variable ON_ERROR_STOP=1 --quiet)
[ -s "$dir/roles.sql" ] && args+=(--file "$dir/roles.sql")
args+=(--file "$dir/schema.sql" --command 'SET session_replication_role = replica' --file "$dir/data.sql")
psql "${args[@]}" --dbname "$url"
echo "Database restored from $dir"
