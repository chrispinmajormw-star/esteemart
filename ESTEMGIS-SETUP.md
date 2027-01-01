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

## 9. Map layout export

Explorer → **Export → Map layout…** makes a finished map sheet.

- **Sheet contents:**
  - title bar with author and date;
  - coordinate grid;
  - legend;
  - locator maps (Malawi and the district);
  - About the map (coordinate system and sources);
  - scale ratio and scale bar;
  - north arrow.
- **Format:** PDF, PNG or JPEG.
- **Paper:** A4, A3, A2 or Letter, landscape or portrait.
- **Resolution:** 96, 150, 200 or 300 dpi. Sheets over 36 megapixels are refused.
- **Coordinate system:**
  - WGS 1984 UTM Zone 36S (EPSG:32736): the map is really drawn in UTM, with a grid in metres.
  - Web Mercator with a degree grid.
- **Scale:** fit the current view, or a fixed scale from 1:2,500 to 1:3,000,000.
- The north arrow points to true north. The UTM grid-north difference is printed in About the map.
- Layers from servers that block saving their images, such as some added WMS or ArcGIS services, stop the export with a clear message. Hide them, or use Print.

New package: `jspdf` (run `npm install`).

## 10. Layers, drawing and shapefiles

- **Layer list:**
  - Each layer shows only its name and a properties (i) button.
  - Drag layers up or down to change what draws on top.
- **Layer properties** (right panel):
  - show or hide;
  - opacity;
  - drawing order;
  - zoom to the layer;
  - legend;
  - date (NASA imagery) or height (low land);
  - save as GeoJSON or KML;
  - remove;
  - source, licence and limitations.
- **Drawn layers:** Layers → **Draw layer**.
  - Name the layer, then choose points, lines or polygons and a colour.
  - Add shapes, edit their corners, or delete them.
  - Each shape can have a name (shown as a label) and notes.
  - Drawn layers are kept when a map is saved, up to about 250 kB.
  - They are not included in share links.
- **Shapefiles:** choose the .shp, .dbf and .prj files together, or a .zip of them. Several shapefiles can be loaded at once.
  - The .prj is used to reproject, so UTM 36S and other systems land in the right place.
  - Without a .prj, coordinates are read as WGS 1984 longitude/latitude.

**SQL:** run `supabase/estemgis.sql` again, then `lms-phase4.sql`. This raises the saved-map size limit for drawn layers.

## 11. Account menu and settings

Clicking your name in any header opens your account menu. It shows:
- your name and email;
- your area's own page;
- **Account settings**;
- your other areas;
- Sign out.

Account settings open in the look of the area you are in:

| Area | Address |
|---|---|
| estemsol | `settings.html` |
| estemsol edu | `settings.html?side=edu` |
| estemart | `settings.html?side=market` |
| EstemGIS | `/estemgis/account/#settings` |

Settings contain:
- your details (name, phone, and a bio for instructors and freelancers);
- password;
- a section for that area:
  - estemsol edu: course links;
  - estemart: WhatsApp updates and the freelancer profile;
  - EstemGIS: the starting basemap, coordinate format and map export defaults, kept on the device;
- links to your other areas;
- sign out, or sign out on every device.

No SQL changes. This uses the existing `update_my_profile` function.

## 12. One account, a role in each area

Each account now has roles per area, kept in the `memberships` table:

| Area | Roles |
|---|---|
| estemsol edu | student, instructor |
| estemart | client, freelancer |
| EstemGIS | member |

- `profiles.role` is still stored as the type chosen at sign-up, but access now follows the roles.
- **Instructor approval works as before** (Admin → Instructors).
  - Approving no longer changes the person's sign-up type, so a freelancer who becomes an instructor stays a freelancer.
  - Their estemsol edu instructor role becomes active automatically.
- **Adding a role:** Account settings → **Your roles**.
  - Applying to teach waits for approval.
  - Becoming a freelancer opens the freelancer profile form.
  - Opening My learning, My marketplace or My EstemGIS for the first time adds that area's basic role.
- **Existing accounts** get their roles from what they have already done: sign-up type, enrolments, freelancer profile, hire requests and job posts, saved maps and GIS requests.
- **Admin → People** shows every role a person has.

**SQL order:**
1. `supabase/memberships.sql`, after `estemgis.sql`.
2. `lms-phase4.sql` last.

`memberships.sql` is safe to run more than once.

**Not yet split by area:** admin rights. Any admin can still manage every area. Area-specific admins (for example an EstemGIS-only admin) are the next step.

## 13. AI map maker ("Describe your map")

Explorer → **Make a map** (top bar) or the **AI map** tab. A person describes the map they want; EstemGIS builds it from its own curated layers and basemaps, zooms to the place named, explains each layer with its source, and lists anything it does not have. **Undo** puts the previous map back (drawn and imported layers are never touched).

How it works:
- `supabase/functions/gis-ai` sends the request to the AI with the list of EstemGIS layer names, and checks the answer again: any layer or basemap that is not on the list is dropped.
- Privacy: only the typed request is sent, with email addresses and phone numbers removed. No account, client or saved-map data. The request text is never stored or logged; `supabase/gis-ai.sql` keeps only a daily count per person.
- Allowance: signed-in people get 10 AI maps a day, admins 50. Failed AI answers do not count.
- When the AI is busy, over its free allowance, not set up, or the person is not signed in, Explorer matches the words to layers itself and says so.

Setup:
1. Supabase → Edge Functions → Secrets: `GEMINI_API_KEY` (Google AI Studio, free tier).
2. Run `supabase/gis-ai.sql`, then `supabase/lms-phase4.sql` last.
3. `npx supabase functions deploy gis-ai --no-verify-jwt` (with your project ref).

Switching provider later: add `ANTHROPIC_API_KEY` (Claude) or `GROQ_API_KEY` as a secret and set `AI_PROVIDER` to `anthropic` or `groq`. Optional: `GEMINI_MODEL`, `ANTHROPIC_MODEL`, `GROQ_MODEL` to choose models. No website change is needed.

## 14. Interactive maps

- **Hover:** moving over a feature highlights it in orange and shows its name and layer; the pointer becomes a hand.
- **Click:** opens a details card with readable field names (for example "Run by" instead of `operator`), clickable phone numbers, emails and websites, computed area or length, and a Zoom button.
- **Show only:** in a layer's properties (i), filter any layer with features by one of its fields (is, is not, contains, more than, less than). The layer list marks filtered layers; "Show all" removes the filter. OpenStreetMap layers that load as you move stay filtered.

## 15. My data (people's and organisations' own layers)

Explorer → **My data** tab (signed in). Make a layer for points, lines or areas, give it your own fields (text, number, date, yes/no, choice list, phone, email, website), then add features by clicking the map or by importing a CSV (latitude/longitude columns), GeoJSON, KML or zipped shapefile; new columns become fields. Every change saves to the account by itself, and layers marked "Show on the map when Explorer opens" appear every time.

Sharing, per layer (Settings):
- **Private** (default): only the owner, plus EstemGIS admins for support.
- **Anyone with the link**: `estemgis/explore/?data=<id>` opens it read-only; not listed anywhere.
- **Public on EstemGIS**: listed under Community data, marked "added by …, not checked by EstemGIS".

Admins: Admin → EstemGIS → **Community data** lists public layers with **Hide / Unhide** (for misleading, offensive or private content). The owner keeps their data and is told it was hidden.

Limits: 50 layers per person, 5000 features per layer, 30 fields. Export: CSV (points) or GeoJSON. The database keeps the rules (owner, shape type, counts, hiding) whatever the browser sends.

Setup: run `supabase/gis-mydata.sql`, then `supabase/lms-phase4.sql` last. No function to deploy.

## 16. Focus area

Whitens everything outside the area being studied, so it stands out:
- search for a district or Traditional Authority and click **Focus on this area**;
- or click any area on the map (a district, a TA, an imported or drawn polygon, a My data area) and click **Focus here**;
- or, after an AI map, click **Focus on [place]**.

The bar at the top of the map names the focus area, sets how strongly the outside is whitened (Light, Strong, White) and clears it. A district or TA focus is kept in the map address, share links and saved maps; exports (PDF, PNG, JPEG) include the whitening.

## 17. Exporting maps: area, grids and other servers' layers

**Area to export (snip).** Export → **Snip an area…** (or **Snip an area** inside Map layout) dims the map: press and drag a box over what you want, like a screenshot. The size shows while you drag; Esc or Cancel stops. The export is fitted to that box, north up, and the orientation switches to suit its shape. **What's on screen** goes back to the whole view.

**Scale.** Type any scale in the Scale box, for example `1:234,000`, `234000` or `250k`, or pick a common one from the list; the map is drawn at exactly that scale, centred on the snipped area or the current view. Leave it empty to fit.

**Legend and map details.** On a map sheet the legend, locator maps, About the map and the scale box can go along the bottom, down the right side or down the left side, on landscape or portrait paper.

**What to export.** **Map sheet** gives the full layout (title, legend, north arrow, scale, grid, locator maps, About the map). **Map picture only** gives just the map in the shape of the snipped area, with a line of source credits along the bottom (the data licences ask for it); the paper size sets how big the picture is.

**Coordinate grid.** Choose none, latitude and longitude, UTM metres (Zone 36S), or both. Latitude and longitude can be shown as degrees and minutes (15°30′S) or decimal degrees (15.50°S). Spacing is automatic or chosen (from 1° to 10″, or from 100 km to 100 m). The grid can be drawn as ticks and crosses, or as full lines. With both grids, latitude and longitude are labelled on the top and left, and UTM in blue on the bottom and right. Grid lines follow the true shape of each system, so latitude/longitude lines on a UTM map, and UTM lines on a Web Mercator map, are exact.

**Layers from other servers.** A browser only lets a map image be saved when the server that sent it allows it. For export, each layer's images are fetched as files: directly first, then through the gis-proxy for hosts on its allowlist (MASDAP, Terrascope and the others listed in the function). A layer whose server still refuses is left out of that export and named in the notes; the rest of the map is exported, and the legend and sources list only what is on the sheet. To include a service that refuses, add its host to the allowlist in both `supabase/functions/gis-proxy/index.ts` and `src/estemgis/lib/net.ts`, then redeploy gis-proxy.


## 18. Analysis tab

The explorer's left panel has an **Analysis** tab (open it directly with `/estemgis/explore/?tab=analysis`). Each analysis uses the layers on the map, runs in the browser, and adds its result as a new layer marked "Derived in your browser" that can be styled, exported in a map, or downloaded as GeoJSON or KML. Results with tables can be downloaded as CSV.

- **Distance and access:** Buffer; Distance to the nearest feature (for example each school to the nearest health facility, with average, median, longest and how many are farther than a chosen distance); Features within a distance (or farther than it) of another layer; Nearest-facility catchments (the land nearest each facility inside Malawi, a district or an area, optionally counting another layer in each).
- **Areas and overlays:** Count features in an area; Summary by district or TA; Clip a layer to an area; Combine two areas (overlap, merge, or the first minus the second).
- **Patterns and statistics:** Density map in hexagons of a chosen size; Field statistics (sum, average, median, spread for numbers; counts for categories).
- **Terrain:** Terrain of an area (lowest, highest, average, share below a chosen height, from evenly spaced samples of Terrain Tiles); Elevation and profile.

Every result states its limits: distances are straight lines, not along roads; catchments assume people use the nearest facility; counts depend on how completely a layer is mapped; and OpenStreetMap layers load only for the area in view. Measuring, coordinates, zoom to a district and Sentinel-2 search stay in the **Tools** tab.

## 19. Home page map

The map at the top of the EstemGIS home page shows the 28 districts over the background video. Pointing at a district fills the card beside the map with its region, area and share of Malawi; clicking it, or choosing it from the list in the card, opens the explorer focused on that district with its Traditional Authorities, district boundaries and towns. On phones the card sits under the map. Links of the form `/estemgis/explore/#f=District%3AZomba` open the explorer zoomed to and focused on that district.


## 20. Explorer tab bar

The explorer's AI map, Layers, Catalogue, My data, Analysis and Tools tabs are a rail of icons down the left edge (names show as tooltips on hover and are read out by screen readers). Clicking one opens its panel beside the rail; the panel's × or the top-bar button hides it. The up and down arrow keys move between tabs. See section 26 for the layout.

## 21. Light and dark look (all of estemsol)

Everyone can choose **Light**, **Dark** or **System** (follows the device) in **Account settings → Look**. It is deliberately only there, not in account menus or footers. Each division has its own account settings in its own look (see section 25). One choice covers all four areas and is kept on that device. Light is the default.

How it works: `src/lib/theme.ts` holds the setting; the build (`vite.config.ts`) adds a tiny script to every page's `<head>` so the choice is applied before the page draws, and writes `src/styles/dark-theme.css` from the colour classes used in `src/` (`scripts/dark-theme.mjs`). Light backgrounds and borders become dark, dark text becomes light, brand and accent colours stay, and text on accent buttons keeps its colour. New pages get the dark look automatically at the next build; commit the regenerated `src/styles/dark-theme.css` with them. Documents meant to be printed or saved (certificate, company profile, document, ops report, portfolio book), printing in general, maps and map exports always stay light. Logos that come as images use the white version in dark: give the light-background image `logo-on-light` and add the white image with `logo-on-dark`.

## 22. Division logos and accent colours

estemsol keeps one corporate look; each division is told apart by its logo and its accent colour only.

| Division | Pages | Accent | Logo |
|---|---|---|---|
| estemsol (web) | the main site, account, admin and shared parts | #3BCBF2 | estemsol |
| estemsol edu | training, course, register, my-training, learn, teach, builder | #7C63D6 | estemedu |
| estemart | freelancers, freelancer, jobs, market | #E5A323 | estemart |
| EstemGIS | everything under /estemgis/ | #159B83 | estemgis |

**How it works.** The build puts `data-division="web|edu|market|gis"` on each page's `<html>` (`vite.config.ts`); account and settings pages follow `?side=`. `src/index.css` defines the accent for each division as CSS variables, used through these classes:

- `bg-accent` and `hover:bg-accent-strong` for buttons, selected items and highlights, with `text-on-accent` for their text;
- `text-accent-ink` for links, icons and accent text on light backgrounds (a darker shade of the accent so it is readable);
- `text-accent-bright` for accent text on dark navy;
- `border-accent`, `ring-accent` for active and focus states; `bg-accent-soft` for pale highlights.

Use these classes, not fixed colours, for anything that should follow the division. Body text, headings, layout, status colours (green for done or paid, red for errors) and category colours stay the same everywhere. Text on accent buttons is navy for estemsol, estemart and EstemGIS and white for estemsol edu, chosen to meet WCAG AA contrast.

**Logos.** `src/site/DivisionLogo.tsx` shows the right logo for each division: the coloured version on white headers and the white version on dark bars, footers and in the dark look. The files are in `public/images/brand/` (`estemedu-*`, `estemart-*`, `estemgis-*`, and the estemsol `logo-horizontal-*`). The division strip at the top of every page marks each division with a small square in its colour and underlines the current one.


## 23. Terms of Service by division

The Terms page (`/terms.html`) has a part for each division: **General terms** (all of estemsol), **estemsol** (projects and consultancy, including paid GIS work), **estemsol edu**, **estemart** and **EstemGIS**. Open a part with `?d=web`, `?d=edu`, `?d=market` or `?d=gis`; the page takes that division's colour, and each division's footer links to its own part (EstemGIS: `/terms.html?d=gis`).

The EstemGIS part covers: what EstemGIS is for, not for emergencies or forecasts, open data sources and licences (including non-commercial layers), how analysis results are worked out, the AI map maker (what is sent, not stored, daily limit), My data and community data (responsibility, other people's personal information, sharing), saved maps and exports, fair use of the services it connects to, and no guarantee for the free tools. The Privacy Policy explains the AI map maker, map services and location, and the Refund Policy notes that the free EstemGIS tools involve no payment.

Edit every part, plus Privacy and Refund, in **Admin → Site Settings → Legal Pages**. Have a Malawian lawyer review the texts.


## 24. Project maps (NGOs, government and companies)

An organisation can show where a programme is working and how far each site has got, on its own map, kept up to date by its field team.

**Set up.** Run `supabase/gis-projects.sql` (after `gis-mydata.sql`), then `supabase/lms-phase4.sql` again last. Until it is run, the **Project map** button in My data says it is not set up, and ordinary layers keep working.

**Make one.** Explorer → **My data** → **Project map**. Give it a name, the organisation and the project details (programme, sector, implementing organisation, funders, dates, target sites and beneficiaries, website, a public office contact). Every site gets: status (Planned, In progress, Completed, On hold, Cancelled), progress %, start and end dates, district, beneficiaries, partner or contractor, and a latest update. Extra fields can be added as for any layer. Add sites by clicking the map or importing a file (see **Importing a spreadsheet** below), GeoJSON, KML or shapefile. Sites are coloured by status, with the statuses in the legend.

**Importing a spreadsheet (Excel .xlsx or CSV).** In My data, **Import** on a layer or project map and choose the file. An import step opens:
- **Sheet** (if the workbook has more than one).
- **Coordinates**: latitude and longitude columns (found by name: lat/latitude/y, lon/long/longitude/x, KoBo's `_..._latitude`), or **one column** holding WKT (`POINT`, `LINESTRING`, `POLYGON`, `MULTI…`), GeoJSON, `lat, lon` in one cell, or KoboToolbox/ODK geopoint, geotrace and geoshape (`lat lon alt acc;…`). Decimal degrees, WGS 84.
- **Name** column (found by name, or the first column of words), and for project maps the columns for **status, progress, start and end dates, district, beneficiaries, partner and latest update** (matched by name, e.g. Stage, % complete, Households, Contractor, Remarks). Status words are matched in any case; progress is 0–100 (a % sign is fine); dates from Excel or written dd/mm/yyyy become dates; values the database would refuse are left blank.
- **Other columns to show**: tick the ones to keep (All / None); each becomes a field of the layer and appears in the details when someone clicks the point or area (Explorer, shared links and the project page). Team members can fill only fields the map already has.
- A count of the rows that will be added, those without usable coordinates and those of another shape (a layer holds one kind: points, lines or areas).
Old `.xls` files must be saved as `.xlsx` or CSV first. The file is read in the browser; only the chosen values are saved, to the account. **Add data** (this visit only) also opens Excel files with latitude/longitude or WKT columns, keeping every column.

**Team.** In the project map's **Settings → Team**, **Make an invitation link** and send it to field officers and partners. They sign in (or make a free account), open the link and the project appears in their My data as a **Team project**: they can add, move and update sites but cannot change its settings, share it or delete it. A link works for 14 days and up to 25 people; making a new one or **Stop the link** ends the old one. The owner can remove anyone; a member can leave. People are added only through the link, never by matching email addresses.

**History.** Each time a site's status, progress or latest update changes, the database records it (the latest 100 per site). The site form in Explorer shows its history.

**Project page.** `/estemgis/project/?id=<id>` shows the project on its own map: organisation, details, totals (sites against target, completed, in progress, average progress, beneficiaries), status buttons that filter the map and list, search, a district filter, a card for each site, and recent updates. It checks for changes every minute while open (and on returning to the tab), with a **Refresh now** button. Who can open it follows the layer's sharing: private (owner and team only), anyone with the link, or public. Public project maps are listed under **Live project maps** on `/estemgis/projects/` and in Community data. Admins can hide one from the EstemGIS tab as for any community layer; the team still sees it. Visitors never see team members' names; the team and admins do.

**On another website.** For maps shared by link or public, **Copy embed code** gives an `<iframe>` with `&embed=1`: just the map, totals, status buttons and site list, with a "Map by EstemGIS" link. The page is `noindex`.

**Honesty.** Everything on a project map is entered by the organisation; pages say so and that EstemGIS has not checked it. Totals are worked out only from what has been entered ("Not entered yet" otherwise), and nothing is estimated. Ask organisations not to put personal details of beneficiaries in site names or notes.

**Database.** `gis_datasets.kind` ('data' or 'project') and `project` (details); `gis_dataset_members`, `gis_dataset_invites` (not readable from the website), `gis_feature_updates` (written only by a trigger). Functions: `gis_project_invite`, `gis_project_stop_invites`, `gis_project_join`, `gis_project_members`, `gis_project_remove_member`, `gis_project_page`, `gis_public_projects`; `gis_shared_dataset` now also returns the kind. Tests: `/tmp/projtest/db_test.py` (46 checks) against a local database copy.


## 25. Account settings in each division

One estemsol account, but each division shows its own short account settings, in its own header, logo and accent colour, one section at a time (a side list of tabs; `#profile`-style addresses such as `#look` open a section directly):

| Where | Address | Sections |
|---|---|---|
| estemsol | `/settings.html` | Profile, Password, Look, Roles (all areas), Your areas, Sign out |
| estemsol edu | `/settings.html?side=edu` | Profile, Password, Look, Learning (student/instructor roles, classroom links), Sign out |
| estemart | `/settings.html?side=market` | Profile, Password, Look, Marketplace (client/freelancer roles, WhatsApp, profile links), Sign out |
| EstemGIS | `/estemgis/account/#settings` | Profile, Password, Look, Map settings, Sign out (stays inside EstemGIS) |
| Admin dashboard | Admin → **Account settings** (bottom of the menu) | Profile, Password, Look, Sign out (inside the dashboard) |

Each division's account menu links to its own page. The component is `src/site/AccountSettings.tsx` (`area` = main, edu, market, gis or admin).

**Name in the top bars.** Headers show the first name only (never the email). The last known name is kept on the device (`estemsol.account-name`) so a reload shows it at once; the account menu still shows the full name and email.


## 26. Rounded corners and the explorer layout

**Rounded or square (whole system).** `src/styles/shape.css` decides it once for estemsol, estemsol edu, estemart, EstemGIS and the admin dashboard:

| Rounded | Radius |
|---|---|
| Buttons, link-buttons, inputs, selects, small icon buttons | 8 px |
| Cards, panels, menus, pop-up lists, notices, toasts | 12 px |
| Dialogs and the explorer's floating panels | 16 px |
| Status labels, chips, counters, progress bars | fully round |

| Square |
|---|
| Page-wide bands (heroes, sections, the division strip), headers and footers, the admin side menu, tables, the map itself, and documents made to print (certificate, quotes, invoices, reports, company profile: pages marked `data-no-theme`) |

The rules find things by what they are (a padded button with a border or fill, a bordered white box, a menu, a dialog…), sit in `@layer base`, and use low specificity, so any `rounded-*` or `rounded-none` class on an element wins. Segmented button groups are rounded as a group, not per button. Tailwind's `rounded-*` sizes are back to the normal scale (they were all forced to 0 before).

**The explorer layout.** The top bar is a plain square navy bar along the top (no rounding, no see-through). Under it the map fills the screen; the left icon rail, the left panel and the details panel float over the map as solid rounded panels (`.gis-panel`, `.gis-panel-dark` in `explorer.css`; dark look supported). Panel text is a step smaller than the rest of the site so labels sit neatly beside their icons.

**Top bar icons** (names show as tooltips and are read by screen readers), left to right:
- home logo, side panel, **search** (click or press `/`; Esc closes), **AI map**, **basemap** menu;
- map tools: **hand** (move the map), **select** (click for details), **measure a distance**, **measure an area**, **drop a point**;
- view: **all of Malawi**, **my location**, **clear drawings and results**, **full screen**;
- on the right: Save, Share, **Snip an area**, **Print**, Export, **Help and shortcuts**, your account, details panel.
Smaller screens drop the less-used groups (tools below 1024 px, view and snip below 768 px, print below 1280 px); on phones the hand/select and Malawi/location buttons appear on the map instead. Long explanations sit behind an (i) button (`Hint` in `explore/ui.tsx`); Help lists the keyboard shortcuts.

## 27. Sign-in screens, the consultation form and the certificate showcase

**Sign in and create account** (`account.html`, all divisions) is a screen of its own, like the admin console's sign-in: no site menus or footer. Left, a brand panel in the division's logo and accent with what the account gives you; right, the form, a link back to that division and links to the other sign-ins (learner/instructor, estemart, EstemGIS, staff). The division comes from the address: `?side=edu|market|gis`, `?as=student|instructor|freelancer|client`, or `?next=/estemgis/…`. On phones only the form shows. Component: `src/site/AuthShell.tsx`.

**Book a consultation** (the "Start a project" pop-up on estemsol, edu and estemart) is wide and side by side: a short "what happens next" panel on the left and the form in two columns on the right, so the whole form and its Send button fit the window (checked at 1280×680). It scrolls inside the pop-up only on very small screens, closes with Esc, and stops the page behind from scrolling. The EstemGIS project request form (services, contact and solution pages) now uses four columns on wide screens.

**Certificate showcase.** The estemsol edu home (`training.html#certificate`) has a section presenting the certificate: a drawn sample (`src/site/CertificateSample.tsx`, the same design as `certificate.html`, marked SAMPLE, with a QR code that opens the courses) and what it offers (QR check, LinkedIn, PDF). The estemsol edu sign-in panel shows the same sample.

**"How we work" section** (home and services pages, `src/components/ProcessSection.tsx`): every piece in the three step cards now does something. Step 1: "Tell us your goal" and "Book a discovery session" open the consultation form (the second with "Not sure yet" chosen), "See packages and prices" opens pricing. Step 2: the tiles open that service on the services page (`services.html#view-websites`, `#view-gis`, `#view-dashboards`, `#graphics`), and "See projects we have delivered" opens the portfolio. Step 3: Web, Apps, GIS and AI training open their pages, and "Training for your team" opens `training.html#corporate`.

**Sign-in: the three divisions.** Under the form, every sign-in screen shows estemsol edu, estemart and EstemGIS as three cards (logo and one line) that open that division's sign-in; the current one is marked. Staff get an "Admin sign-in" link.

## 28. estemsol edu study tools and further reading

Run `supabase/lms-study.sql`, then `supabase/lms-readings.sql`, then `supabase/lms-phase4.sql` last.

- `lms-study.sql`: adds `lms_modules.readings` (a list of references per module, at most 30), the private `lms_notes` table (one note per student per lesson, readable only by its owner) and a new `lms_outline` that returns each module's readings.
- `lms-readings.sql`: fills the further reading of all 252 modules of the 42 curriculum courses with well-known books, journal articles (with DOI links) and official guides, chosen for each course and module stage. It only fills modules with no list, so instructors' own lists are never replaced. Instructors should review them.
- Course player (`course.html`): Data saver (on by default; videos load on tap, transcript offered), My study plan (finish date → steps per week; saved on the device), My notes (saved to the account, downloadable), Print or save as PDF, Ask your lecturer (opens the discussion), Further reading as the last step of each module and a card under the module's last item.
- Builder: Further reading editor on each module; lesson checklist under each lesson; module headers can now be opened with the keyboard.


## 29. The estemsol edu certificate

New design (`src/site/CertificateDesign.tsx`), used by `certificate.html` and by the sample on the website: A4 landscape, a blue-to-navy band with the white estemsol edu logo and "Estemsol Academy", a large round seal (beaded edge, two rings, "ESTEMSOL EDU · EDUCATION FOR EVERYONE" round the rim, the estemsol edu symbol in the middle, level with "Certificate of completion"), fine security lines on a white sheet, the name and course, the signature, date issued, certificate number, a QR code and the address to check it. The statement that a certificate is not a university award is in the Terms (estemsol edu part, section 3, Certificates). Revoked certificates are stamped REVOKED. Download PDF prints one A4 landscape page.

**Your signature.** Admin → Site Settings → Certificate signature: set the name and title, and upload **Signature on certificates** (sign in dark ink on white paper, scan or photograph it; a PNG with a clear background looks best). It appears above the signature line on certificates signed by that name. Without a picture, the line stays empty for the name and title.

Logos added: `public/images/brand/estemedu-wordmark-white.png`, `estemedu-wordmark-blue.png`, `estemedu-mark-blue.png`.
