# EstemGIS setup guide

EstemGIS is the geospatial division of estemsol. It lives at https://estemsol.cc.cd/estemgis/ on the same GitHub Pages site. It does not change estemsol, estemsol edu or estemart, apart from one new footer link and a new admin tab.

## What is included

| Address | What it is |
|---|---|
| `/estemgis/` | Home page with an interactive Malawi preview map |
| `/estemgis/explore/` | **Malawi GIS Explorer** (the map application) |
| `/estemgis/data/` | Data catalogue (EstemGIS, MASDAP, HDX, NASA) and the live status of each source |
| `/estemgis/solutions/disaster-risk/` and 4 more | Solution pages, each with a ready-made map |
| `/estemgis/services/`, `/contact/` | GIS services and the project request form |
| `/estemgis/platform/`, `/projects/`, `/learn/`, `/about/` | Capabilities, open-data demonstrations, GIS courses, about |
| Admin → **EstemGIS → GIS requests & data** | Project requests, saved-map numbers, live source status |

## 1. Install and build

```powershell
Expand-Archive "$HOME\Downloads\estemgis.zip" -DestinationPath . -Force
npm install
npm run build
git add -A
git commit -m "Add EstemGIS: Malawi GIS explorer, data catalogue, disaster risk module"
git push
```

`npm install` is needed once because new packages were added: `ol`, `proj4`, `shpjs`, `@turf/*`, `@types/proj4` and `@types/geojson`.

## 2. Database (Supabase → SQL Editor)

Run these files in this order:

1. `supabase/estemgis.sql`: project requests, saved maps, favourites and admin numbers.
2. `supabase/lms-phase4.sql`: **always run last.** It now also adds the rate limit for GIS requests (4 per hour per email).

Both files are safe to run more than once.

## 3. The `gis-proxy` edge function

Some public services (MASDAP's API, HDX, Copernicus, NASA CMR, World Bank, Overpass) do not allow browsers to read their data directly. The proxy forwards requests **only** to a fixed list of public hosts. It adds no keys, does not get around any sign-in, and limits size (15 MB), time (30 s) and rate.

```powershell
npx supabase functions deploy gis-proxy --no-verify-jwt
```

You can also use the dashboard: Edge Functions → gis-proxy → Details → turn **off** "Verify JWT".

There are no secrets to set. If you ever add a host, add it to two lists and keep them the same:
- `ALLOWED` in `supabase/functions/gis-proxy/index.ts`;
- `PROXY_HOSTS` in `src/estemgis/lib/net.ts`.

## 4. Check the sources after deploying

Open https://estemsol.cc.cd/estemgis/data/#status. Every service is checked live from your browser.

- **MASDAP not responding:**
  - Open https://masdap.gov.mw yourself. If it is down, the explorer is simply reporting that honestly.
  - If it is up, check that `gis-proxy` is deployed with Verify JWT off.
  - The catalogue tries the GeoNode v2 API, then v1, then the WMS layer list, and remembers whichever works.
- **NASA GIBS, Terrascope (WorldCover) and the tile services** are checked as images, so they do not need the proxy.
- The same table is in Admin → GIS requests & data → Data source status.

These services could not be reached from the build workspace: MASDAP, NASA GIBS, HDX, Copernicus and Nominatim. That is why their live status is checked in the browser after deployment.

## 5. Data and licences

**Bundled files** (in `public/estemgis/data/`) work even when the internet services are down:

| Data | Source | Licence |
|---|---|---|
| ADM0 (country), ADM1 (regions) | geoBoundaries (from OpenStreetMap) | ODbL |
| ADM2 (28 districts) | NSO Malawi / OCHA via geoBoundaries | CC BY 3.0 IGO |
| ADM3 (Traditional Authorities) | OpenStreetMap / MASDAP via geoBoundaries | ODbL |
| Towns, rivers, lakes | Natural Earth | Public domain |

**Basemaps:**

| Basemap | Notes |
|---|---|
| OpenStreetMap (default) | No key. Tile policy followed (normal browsing only, no bulk downloading). |
| Humanitarian OSM | No key. Hosted by OpenStreetMap France. |
| Esri light and dark grey | No key. Esri attribution shown; check Esri's terms before commercial use. |
| OpenTopoMap | |
| Esri World Imagery | Check Esri's terms if you use it commercially. |
| EOX Sentinel-2 cloudless | **Non-commercial** (CC BY-NC-SA). Do not use it in paid client deliverables. |

**Place search (Nominatim):**
- runs only when Enter is pressed;
- at most once per second;
- limited to Malawi;
- results are cached for 24 hours.

**Every layer** shows its source, period, licence and limitations under (i). Each layer is labelled as one of:
- Observed
- Community-mapped
- Model output
- Derived in your browser

## 6. What needs credentials or is planned

| Item | What is needed |
|---|---|
| NASA Earthdata downloads | A free Earthdata login (search works without one) |
| Sentinel-2 imagery download | A free Copernicus Data Space account (scene search works without one) |
| OpenTopography high-resolution elevation | An API key, to be stored in Supabase Secrets later. Never put it in website code. |
| Planned | GeoPackage/KMZ upload, travel-time analysis |
| Not offered | Flood forecasting. Add only validated models, clearly labelled. |

## 7. Tests

| Test | What it covers | Command |
|---|---|---|
| Unit tests | Analysis and share links (13 tests) | `npx esbuild tests/estemgis/analysis.test.ts --bundle --platform=node --format=esm --outfile=tmp-gis-test.mjs; node tmp-gis-test.mjs` |
| Database | Security and limits (23 checks). **Run against a LOCAL copy only**, never the live database. | `python tests/estemgis_db_test.py` |

## 8. Accounts by area

There is one estemsol account, but each area has its own sign-in page and "my" area:

| Area | Sign-in page | After signing in |
|---|---|---|
| estemsol | `account.html` | The person's own dashboard |
| estemsol edu | `account.html?side=edu` | My learning, or My classroom for instructors |
| estemart | `account.html?side=market` | My marketplace |
| EstemGIS | `account.html?side=gis` | **My EstemGIS** (`/estemgis/account/`): saved maps and project requests |

Project requests sent while signed in are linked to the account by the database (column `user_id`), so they appear on My EstemGIS. Run `supabase/estemgis.sql` again, then `lms-phase4.sql` last, to add this.
