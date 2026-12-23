#!/usr/bin/env python3
"""Back up or restore every Supabase Storage bucket (uploaded files).

The database backup does not contain the files themselves (assignment
uploads, course files, review files...), so the nightly backup runs this
too. It uses only Python's standard library.

  backup : python3 scripts/backup/storage.py backup  <folder>
  restore: python3 scripts/backup/storage.py restore <folder>

Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment.
The service-role key is a master key: keep it in GitHub Secrets only,
never in a file, never in the website code.
"""
import json, mimetypes, os, sys, time
import urllib.error, urllib.parse, urllib.request

URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")


def call(method, path, body=None, raw=None, headers=None, tries=4):
    h = {"apikey": KEY, "Authorization": f"Bearer {KEY}"}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        h["Content-Type"] = "application/json"
    if raw is not None:
        data = raw
    h.update(headers or {})
    for attempt in range(tries):
        req = urllib.request.Request(URL + path, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:300]
            if e.code in (429, 500, 502, 503, 504) and attempt < tries - 1:
                time.sleep(2 ** attempt)
                continue
            raise RuntimeError(f"{method} {path} -> {e.code}: {msg}") from None
        except urllib.error.URLError:
            if attempt < tries - 1:
                time.sleep(2 ** attempt)
                continue
            raise


def q(path):
    return urllib.parse.quote(path, safe="/")


def list_files(bucket, prefix=""):
    """every file in a bucket (folders are walked)"""
    out, offset = [], 0
    while True:
        rows = json.loads(call("POST", f"/storage/v1/object/list/{bucket}",
                               {"prefix": prefix, "limit": 1000, "offset": offset,
                                "sortBy": {"column": "name", "order": "asc"}}))
        for r in rows:
            full = f"{prefix}{r['name']}"
            if r.get("id") is None:          # a folder
                out += list_files(bucket, full + "/")
            else:
                out.append({"name": full, "type": (r.get("metadata") or {}).get("mimetype") or ""})
        if len(rows) < 1000:
            return out
        offset += 1000


def backup(folder):
    os.makedirs(folder, exist_ok=True)
    buckets = json.loads(call("GET", "/storage/v1/bucket"))
    manifest = {"made_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "buckets": []}
    total = 0
    for b in buckets:
        files = list_files(b["id"])
        for f in files:
            dest = os.path.join(folder, b["id"], *f["name"].split("/"))
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(dest, "wb") as fh:
                fh.write(call("GET", f"/storage/v1/object/{b['id']}/{q(f['name'])}"))
            total += 1
        manifest["buckets"].append({"id": b["id"], "public": bool(b.get("public")),
                                    "file_size_limit": b.get("file_size_limit"),
                                    "allowed_mime_types": b.get("allowed_mime_types"),
                                    "files": files})
        print(f"  {b['id']}: {len(files)} files")
    with open(os.path.join(folder, "manifest.json"), "w") as fh:
        json.dump(manifest, fh, indent=1)
    print(f"Storage backup: {total} files from {len(buckets)} buckets")


def restore(folder):
    with open(os.path.join(folder, "manifest.json")) as fh:
        manifest = json.load(fh)
    existing = {b["id"] for b in json.loads(call("GET", "/storage/v1/bucket"))}
    total = 0
    for b in manifest["buckets"]:
        if b["id"] not in existing:
            body = {"id": b["id"], "name": b["id"], "public": b["public"]}
            if b.get("file_size_limit"): body["file_size_limit"] = b["file_size_limit"]
            if b.get("allowed_mime_types"): body["allowed_mime_types"] = b["allowed_mime_types"]
            call("POST", "/storage/v1/bucket", body)
        for f in b["files"]:
            src = os.path.join(folder, b["id"], *f["name"].split("/"))
            with open(src, "rb") as fh:
                data = fh.read()
            ctype = f["type"] or mimetypes.guess_type(f["name"])[0] or "application/octet-stream"
            call("POST", f"/storage/v1/object/{b['id']}/{q(f['name'])}", raw=data,
                 headers={"Content-Type": ctype, "x-upsert": "true"})
            total += 1
        print(f"  {b['id']}: {len(b['files'])} files")
    print(f"Storage restore: {total} files into {len(manifest['buckets'])} buckets")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("backup", "restore"):
        sys.exit(__doc__)
    if not URL or not KEY:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.")
    (backup if sys.argv[1] == "backup" else restore)(sys.argv[2])
