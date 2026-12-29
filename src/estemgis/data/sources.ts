// =====================================================================
// EstemGIS data-source registry.
//
// One entry per external provider. Each entry says what the service is,
// how to reach it, whether it needs credentials, its licence and the
// attribution it requires, and how its health is checked. Nothing here is
// assumed to work: the status shown to users always comes from a live
// check (see checkSource), so an unavailable service is reported as such.
// To add a provider, add an entry here (and its host to the proxy list
// if browsers cannot read it directly).
// =====================================================================

import { fetchText, netError, probeImage } from '../lib/net';

export type ServiceKind =
  | 'GeoNode API'
  | 'OGC WMS'
  | 'OGC WFS'
  | 'OGC CSW'
  | 'XYZ tiles'
  | 'WMTS tiles'
  | 'Geocoder'
  | 'Overpass API'
  | 'CKAN API'
  | 'STAC API'
  | 'CMR API'
  | 'REST API'
  | 'Bundled file'
  | 'Reference';

/** connected: works with no credentials. credentials: connector exists, needs an account or key. reference: no API to connect. */
export type Availability = 'connected' | 'credentials' | 'reference';

export interface Source {
  id: string;
  name: string;
  owner: string;
  home: string;
  endpoint: string;
  kind: ServiceKind;
  auth: 'None' | 'API key' | 'Account (OAuth)';
  coverage: string;
  formats: string[];
  licence: string;
  attribution: string;
  availability: Availability;
  /** what EstemGIS uses it for */
  uses: string;
  /** usage rules we follow */
  policy?: string;
  check?: { type: 'json' | 'xml' | 'image'; url: string; mode?: 'auto' | 'direct' | 'proxy' };
  retry: string;
}

const MW_TILE = { z: 6, x: 38, y: 34 }; // a tile over central Malawi
const tile = (t: string) => t.replace('{z}', String(MW_TILE.z)).replace('{x}', String(MW_TILE.x)).replace('{y}', String(MW_TILE.y));

export const SOURCES: Source[] = [
  {
    id: 'masdap-api',
    name: 'MASDAP dataset catalogue',
    owner: 'Malawi Spatial Data Platform (Government of Malawi)',
    home: 'https://masdap.gov.mw/',
    endpoint: 'https://masdap.gov.mw/api/v2/datasets',
    kind: 'GeoNode API',
    auth: 'None',
    coverage: 'Malawi',
    formats: ['JSON metadata', 'WMS', 'WFS', 'WCS', 'downloads'],
    licence: 'Set per dataset by its publisher on MASDAP',
    attribution: 'Malawi Spatial Data Platform (MASDAP) and the dataset owner',
    availability: 'connected',
    uses: 'Search Malawi datasets and their metadata; open them as map layers.',
    policy: 'Read-only public catalogue. Results cached for 10 minutes.',
    check: { type: 'json', url: 'https://masdap.gov.mw/api/v2/datasets?page_size=1' },
    retry: 'Direct, then the EstemGIS proxy. If the v2 API is missing, the WMS capabilities list is used instead.',
  },
  {
    id: 'masdap-wms',
    name: 'MASDAP map service (WMS)',
    owner: 'Malawi Spatial Data Platform (Government of Malawi)',
    home: 'https://masdap.gov.mw/developer/',
    endpoint: 'https://masdap.gov.mw/geoserver/ows',
    kind: 'OGC WMS',
    auth: 'None',
    coverage: 'Malawi',
    formats: ['PNG map images', 'GetFeatureInfo (JSON)'],
    licence: 'Set per dataset by its publisher on MASDAP',
    attribution: 'Malawi Spatial Data Platform (MASDAP)',
    availability: 'connected',
    uses: 'Draw MASDAP layers on the map and identify features by clicking.',
    check: { type: 'xml', url: 'https://masdap.gov.mw/geoserver/ows?service=WMS&version=1.3.0&request=GetCapabilities' },
    retry: 'Map images load directly; capabilities and feature info go through the proxy when needed.',
  },
  {
    id: 'masdap-csw',
    name: 'MASDAP metadata catalogue (CSW)',
    owner: 'Malawi Spatial Data Platform (Government of Malawi)',
    home: 'https://masdap.gov.mw/developer/',
    endpoint: 'https://masdap.gov.mw/catalogue/csw',
    kind: 'OGC CSW',
    auth: 'None',
    coverage: 'Malawi',
    formats: ['ISO 19139 / Dublin Core XML'],
    licence: 'Set per record',
    attribution: 'Malawi Spatial Data Platform (MASDAP)',
    availability: 'connected',
    uses: 'Standards-based metadata access for GIS desktop software (QGIS, ArcGIS) and future harvesting.',
    check: { type: 'xml', url: 'https://masdap.gov.mw/catalogue/csw?service=CSW&version=2.0.2&request=GetCapabilities' },
    retry: 'Through the proxy.',
  },
  {
    id: 'geoboundaries',
    name: 'Malawi administrative boundaries',
    owner: 'geoBoundaries (William & Mary geoLab); districts from the National Statistical Office of Malawi and OCHA ROSEA',
    home: 'https://www.geoboundaries.org/',
    endpoint: '/estemgis/data/mwi_adm0..3.geojson',
    kind: 'Bundled file',
    auth: 'None',
    coverage: 'Malawi: country, 3 regions, 28 districts, 245 Traditional Authority areas',
    formats: ['GeoJSON (simplified)'],
    licence: 'Districts: CC BY 3.0 IGO. Country, regions and TAs: ODbL 1.0 (OpenStreetMap, MASDAP)',
    attribution: 'geoBoundaries; NSO Malawi and OCHA ROSEA (districts); © OpenStreetMap contributors and MASDAP (regions, TAs)',
    availability: 'connected',
    uses: 'Reliable base layers, district search, zoom-to and district summaries, even when online services are down.',
    policy: 'Simplified copies (build of 12 Dec 2023) shipped with the site; areas computed geodesically.',
    retry: 'Served from estemsol.cc.cd.',
  },
  {
    id: 'naturalearth',
    name: 'Natural Earth towns, rivers and lakes',
    owner: 'Natural Earth',
    home: 'https://www.naturalearthdata.com/',
    endpoint: '/estemgis/data/mwi_towns_ne.geojson',
    kind: 'Bundled file',
    auth: 'None',
    coverage: 'Malawi and neighbours (1:10 million scale)',
    formats: ['GeoJSON'],
    licence: 'Public domain',
    attribution: 'Made with Natural Earth',
    availability: 'connected',
    uses: 'Major towns, main rivers and Lake Malawi as reference layers. Coarse: not for site-level work.',
    retry: 'Served from estemsol.cc.cd.',
  },
  {
    id: 'osm-tiles',
    name: 'OpenStreetMap standard map',
    owner: 'OpenStreetMap Foundation',
    home: 'https://www.openstreetmap.org/',
    endpoint: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global',
    formats: ['PNG tiles'],
    licence: 'ODbL 1.0 (data), CC BY-SA 2.0 (tiles)',
    attribution: '© OpenStreetMap contributors',
    availability: 'connected',
    uses: 'Street basemap.',
    policy: 'Light use under the OSMF tile usage policy, with attribution. Heavy or commercial use must move to a paid or self-hosted tile provider.',
    check: { type: 'image', url: tile('https://tile.openstreetmap.org/{z}/{x}/{y}.png') },
    retry: 'Tiles retried by the map; the basemap can be switched.',
  },
  {
    id: 'osm-hot',
    name: 'Humanitarian OpenStreetMap basemap',
    owner: 'Humanitarian OpenStreetMap Team / OpenStreetMap France',
    home: 'https://www.hotosm.org/updates/2013-09-29_a_new_window_on_openstreetmap_data/',
    endpoint: 'https://{a-b}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global',
    formats: ['PNG tiles'],
    licence: 'Data ODbL © OpenStreetMap contributors; tiles CC0 (OpenStreetMap France)',
    attribution: '© OpenStreetMap contributors, Humanitarian OpenStreetMap Team, OpenStreetMap France',
    availability: 'connected',
    uses: 'A free basemap styled for humanitarian work, showing health, water and other services clearly.',
    policy: 'Free with no key; hosted by volunteers at OpenStreetMap France, so it should not be used for bulk downloading.',
    check: { type: 'image', url: tile('https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png') },
    retry: 'Two tile hosts.',
  },
  {
    id: 'esri-canvas',
    name: 'Esri light and dark grey canvas basemaps',
    owner: 'Esri',
    home: 'https://www.arcgis.com/home/item.html?id=ed712cb1db3e4bae9e85329040fb9a49',
    endpoint: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global',
    formats: ['PNG tiles'],
    licence: 'Esri Terms of Use',
    attribution: 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community',
    availability: 'connected',
    uses: 'Quiet grey basemaps that let thematic layers stand out. No API key is needed.',
    policy: 'Shown with Esri’s attribution. Free for public, non-commercial viewing; check Esri’s terms before commercial or high-volume use.',
    check: { type: 'image', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/6/34/38' },
    retry: 'Single host.',
  },
  {
    id: 'opentopomap',
    name: 'OpenTopoMap terrain basemap',
    owner: 'OpenTopoMap',
    home: 'https://opentopomap.org/',
    endpoint: 'https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global (to zoom 17)',
    formats: ['PNG tiles'],
    licence: 'CC BY-SA 3.0; data ODbL, SRTM',
    attribution: 'Map data © OpenStreetMap contributors, SRTM | Map style © OpenTopoMap (CC BY-SA)',
    availability: 'connected',
    uses: 'Contours and relief for terrain-oriented work.',
    policy: 'Free service with limited capacity: light use only.',
    check: { type: 'image', url: tile('https://a.tile.opentopomap.org/{z}/{x}/{y}.png') },
    retry: 'Three tile hosts.',
  },
  {
    id: 'esri-imagery',
    name: 'Esri World Imagery',
    owner: 'Esri and imagery partners',
    home: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
    endpoint: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global, high resolution in many areas',
    formats: ['JPEG tiles'],
    licence: 'Esri Master Licence Agreement / Terms of Use',
    attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    availability: 'connected',
    uses: 'High-resolution satellite basemap for visual reference.',
    policy: 'Shown with Esri’s attribution. Check Esri’s current terms before commercial or high-volume use.',
    check: { type: 'image', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/6/34/38' },
    retry: 'Single host.',
  },
  {
    id: 'eox-s2',
    name: 'Sentinel-2 cloudless mosaic (EOX)',
    owner: 'EOX IT Services, with Copernicus Sentinel data',
    home: 'https://s2maps.eu/',
    endpoint: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg',
    kind: 'WMTS tiles',
    auth: 'None',
    coverage: 'Global, 10 m, yearly cloud-free mosaic (2023)',
    formats: ['JPEG tiles'],
    licence: 'CC BY-NC-SA 4.0 (non-commercial use only)',
    attribution: 'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2023)',
    availability: 'connected',
    uses: 'Cloud-free 10 m satellite view of Malawi.',
    policy: 'Non-commercial licence: fine for public exploration; a commercial licence from EOX is needed for paid client work.',
    check: { type: 'image', url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/6/34/38.jpg' },
    retry: 'Single host.',
  },
  {
    id: 'nominatim',
    name: 'Nominatim place search',
    owner: 'OpenStreetMap Foundation',
    home: 'https://nominatim.org/',
    endpoint: 'https://nominatim.openstreetmap.org/search',
    kind: 'Geocoder',
    auth: 'None',
    coverage: 'Global',
    formats: ['JSON'],
    licence: 'ODbL 1.0',
    attribution: '© OpenStreetMap contributors',
    availability: 'connected',
    uses: 'Find towns, villages, landmarks and roads by name.',
    policy: 'At most one request per second, only when the user presses search (no autocomplete), results cached.',
    check: { type: 'json', url: 'https://nominatim.openstreetmap.org/search?q=Zomba&countrycodes=mw&format=jsonv2&limit=1', mode: 'direct' },
    retry: 'No automatic retries (usage policy).',
  },
  {
    id: 'overpass',
    name: 'OpenStreetMap features (Overpass API)',
    owner: 'Overpass API (overpass-api.de)',
    home: 'https://wiki.openstreetmap.org/wiki/Overpass_API',
    endpoint: 'https://overpass-api.de/api/interpreter',
    kind: 'Overpass API',
    auth: 'None',
    coverage: 'Global',
    formats: ['JSON'],
    licence: 'ODbL 1.0',
    attribution: '© OpenStreetMap contributors',
    availability: 'connected',
    uses: 'Health facilities, schools, roads and buildings as mapped in OpenStreetMap, loaded for the area in view.',
    policy: 'Queries only for the visible area above a minimum zoom, with a timeout, cached for 30 minutes. Completeness depends on community mapping.',
    check: { type: 'json', url: 'https://overpass-api.de/api/interpreter?data=%5Bout%3Ajson%5D%5Btimeout%3A10%5D%3Bnode%5Bplace%3Dcity%5D%2833.7%2C-14.1%2C33.9%2C-13.9%29%3Bout%201%3B' },
    retry: 'One retry through the proxy.',
  },
  {
    id: 'nasa-gibs',
    name: 'NASA GIBS satellite imagery',
    owner: 'NASA Earthdata (EOSDIS)',
    home: 'https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api',
    endpoint: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/',
    kind: 'WMTS tiles',
    auth: 'None',
    coverage: 'Global, daily (MODIS, VIIRS) and 8-day products',
    formats: ['JPEG/PNG tiles by date'],
    licence: 'NASA open data policy (no restrictions; attribution requested)',
    attribution: 'Imagery: NASA EOSDIS Global Imagery Browse Services (GIBS)',
    availability: 'connected',
    uses: 'Near-daily true-colour imagery and vegetation index (NDVI) by date: time-based exploration of floods, burns and seasons.',
    check: { type: 'image', url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2024-03-01/GoogleMapsCompatible_Level9/6/34/38.jpg' },
    retry: 'Tiles retried by the map.',
  },
  {
    id: 'nasa-cmr',
    name: 'NASA Earthdata collection search (CMR)',
    owner: 'NASA Earthdata',
    home: 'https://cmr.earthdata.nasa.gov/search/site/docs/search/api.html',
    endpoint: 'https://cmr.earthdata.nasa.gov/search/collections.json',
    kind: 'CMR API',
    auth: 'None',
    coverage: 'Global Earth observation collections',
    formats: ['JSON metadata'],
    licence: 'NASA open data policy',
    attribution: 'NASA Earthdata',
    availability: 'connected',
    uses: 'Discover NASA datasets covering Malawi (climate, hazards, land, water). Downloading the data itself needs a free Earthdata login.',
    check: { type: 'json', url: 'https://cmr.earthdata.nasa.gov/search/collections.json?keyword=rainfall&page_size=1' },
    retry: 'Direct, then the proxy.',
  },
  {
    id: 'esa-worldcover',
    name: 'ESA WorldCover land cover',
    owner: 'European Space Agency (ESA WorldCover consortium), served by VITO Terrascope',
    home: 'https://esa-worldcover.org/',
    endpoint: 'https://services.terrascope.be/wms/v2',
    kind: 'OGC WMS',
    auth: 'None',
    coverage: 'Global, 10 m, 2020 and 2021',
    formats: ['PNG map images'],
    licence: 'CC BY 4.0',
    attribution: '© ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
    availability: 'connected',
    uses: 'Land cover classes (cropland, tree cover, built-up, water, wetland...) for environment, agriculture and exposure work.',
    check: {
      type: 'image',
      url: 'https://services.terrascope.be/wms/v2?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=WORLDCOVER_2021_MAP&STYLES=&CRS=EPSG:4326&BBOX=-15.9,34.9,-15.7,35.1&WIDTH=64&HEIGHT=64&FORMAT=image/png',
    },
    retry: 'Map images load directly.',
  },
  {
    id: 'jrc-gsw',
    name: 'JRC Global Surface Water',
    owner: 'European Commission Joint Research Centre',
    home: 'https://global-surface-water.appspot.com/',
    endpoint: 'https://storage.googleapis.com/global-surface-water/tiles2021/{layer}/{z}/{x}/{y}.png',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global, 30 m, Landsat 1984–2021',
    formats: ['PNG tiles'],
    licence: 'Copernicus programme / EC JRC free and open access (attribution required)',
    attribution: 'Source: EC JRC/Google (Pekel et al. 2016, Nature)',
    availability: 'connected',
    uses: 'Where water has been observed and how often: observed history of floodplains, wetlands and seasonal water.',
    check: { type: 'image', url: tile('https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png') },
    retry: 'Tiles retried by the map.',
  },
  {
    id: 'terrain-tiles',
    name: 'Terrain Tiles (elevation)',
    owner: 'Mapzen / Linux Foundation, hosted by the AWS Open Data programme',
    home: 'https://registry.opendata.aws/terrain-tiles/',
    endpoint: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    kind: 'XYZ tiles',
    auth: 'None',
    coverage: 'Global (SRTM, GMTED2010, ETOPO1 and national sources)',
    formats: ['Terrarium-encoded PNG (elevation in metres)'],
    licence: 'Open (attribution to the underlying sources required)',
    attribution: 'Elevation: Terrain Tiles (Mapzen/AWS) — SRTM, GMTED2010, ETOPO1 and others',
    availability: 'connected',
    uses: 'Elevation colouring, low-lying area screening, point elevation and elevation profiles, computed in the browser.',
    check: { type: 'image', url: tile('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png') },
    retry: 'Tiles retried by the map.',
  },
  {
    id: 'hdx',
    name: 'Humanitarian Data Exchange (HDX)',
    owner: 'UN OCHA Centre for Humanitarian Data',
    home: 'https://data.humdata.org/group/mwi',
    endpoint: 'https://data.humdata.org/api/3/action/package_search',
    kind: 'CKAN API',
    auth: 'None',
    coverage: 'Malawi datasets (and global)',
    formats: ['JSON metadata', 'GeoJSON, SHP, CSV, XLSX downloads'],
    licence: 'Set per dataset',
    attribution: 'Humanitarian Data Exchange (HDX) and the dataset contributor',
    availability: 'connected',
    uses: 'Discover Malawi humanitarian datasets (population, health, education, disasters). Small GeoJSON files can be previewed on the map.',
    check: { type: 'json', url: 'https://data.humdata.org/api/3/action/package_search?fq=groups:mwi&rows=1' },
    retry: 'Direct, then the proxy.',
  },
  {
    id: 'copernicus-stac',
    name: 'Copernicus Data Space catalogue (STAC)',
    owner: 'European Commission / ESA — Copernicus Data Space Ecosystem',
    home: 'https://dataspace.copernicus.eu/',
    endpoint: 'https://stac.dataspace.copernicus.eu/v1/search',
    kind: 'STAC API',
    auth: 'None',
    coverage: 'Global Sentinel missions',
    formats: ['STAC JSON (scene footprints, dates, cloud cover)'],
    licence: 'Copernicus open data licence',
    attribution: 'Contains modified Copernicus Sentinel data',
    availability: 'connected',
    uses: 'Find Sentinel-2 scenes for the area in view by date and cloud cover. Rendering or downloading full scenes needs a free Copernicus account (Sentinel Hub / openEO).',
    check: { type: 'json', url: 'https://stac.dataspace.copernicus.eu/v1/' },
    retry: 'Direct, then the proxy.',
  },
  {
    id: 'worldbank',
    name: 'World Bank indicators',
    owner: 'World Bank',
    home: 'https://data.worldbank.org/country/malawi',
    endpoint: 'https://api.worldbank.org/v2/country/MWI/indicator/',
    kind: 'REST API',
    auth: 'None',
    coverage: 'Country level',
    formats: ['JSON'],
    licence: 'CC BY 4.0',
    attribution: 'World Bank, World Development Indicators',
    availability: 'connected',
    uses: 'National context figures (population, rural population, land area) with their year.',
    check: { type: 'json', url: 'https://api.worldbank.org/v2/country/MWI/indicator/SP.POP.TOTL?format=json&mrnev=1' },
    retry: 'Direct, then the proxy.',
  },
  {
    id: 'opentopography',
    name: 'OpenTopography global DEMs',
    owner: 'OpenTopography (UC San Diego)',
    home: 'https://opentopography.org/',
    endpoint: 'https://portal.opentopography.org/API/globaldem',
    kind: 'REST API',
    auth: 'API key',
    coverage: 'Global DEMs (SRTM, Copernicus DEM, ALOS)',
    formats: ['GeoTIFF'],
    licence: 'Per dataset',
    attribution: 'OpenTopography',
    availability: 'credentials',
    uses: 'Download DEM extracts for analysis. Needs a free API key held on the server (never in the website).',
    retry: '—',
  },
  {
    id: 'un-geospatial',
    name: 'UN Geospatial',
    owner: 'United Nations',
    home: 'https://www.un.org/geospatial/',
    endpoint: 'https://www.un.org/geospatial/',
    kind: 'Reference',
    auth: 'None',
    coverage: 'Global',
    formats: ['Maps and guidance (no data API)'],
    licence: 'United Nations terms',
    attribution: 'United Nations Geospatial',
    availability: 'reference',
    uses: 'Reference maps and standards. There is no public data API to connect to.',
    retry: '—',
  },
];

export const sourceById = (id: string) => SOURCES.find((s) => s.id === id);

export interface Health {
  state: 'ok' | 'down' | 'unchecked' | 'not-applicable';
  ms?: number;
  via?: string;
  detail?: string;
  at?: number;
}

/** run the source's live check */
export async function checkSource(s: Source): Promise<Health> {
  if (!s.check) return { state: 'not-applicable', detail: s.kind === 'Bundled file' ? 'Shipped with the website' : 'Nothing to check' };
  try {
    if (s.check.type === 'image') {
      const ms = await probeImage(s.check.url);
      return { state: 'ok', ms, via: 'direct', at: Date.now() };
    }
    const r = await fetchText(s.check.url, { mode: s.check.mode || 'auto', ttlMs: 60_000, timeoutMs: 15_000 });
    if (s.check.type === 'json') JSON.parse(r.data);
    if (s.check.type === 'xml' && !/<\?xml|<[A-Za-z:_]+Capabilities|<csw:/i.test(r.data.slice(0, 2000)))
      throw new Error('Unexpected answer (not a capabilities document)');
    return { state: 'ok', ms: r.ms, via: r.via, at: Date.now() };
  } catch (e) {
    return { state: 'down', detail: netError(e), at: Date.now() };
  }
}
