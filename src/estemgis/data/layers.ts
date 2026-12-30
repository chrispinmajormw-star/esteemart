// =====================================================================
// Curated EstemGIS layers: every layer here points at a real, documented
// service or a bundled open dataset. `nature` tells users what kind of
// information it is (observed, administrative, community-mapped, derived
// in the browser...), so nothing is mistaken for a validated hazard model.
// MASDAP layers are added at runtime from the live catalogue.
// =====================================================================

export type Category =
  | 'Administrative boundaries'
  | 'Population'
  | 'Health'
  | 'Education'
  | 'Agriculture'
  | 'Climate'
  | 'Flooding'
  | 'Drought'
  | 'Disaster risk'
  | 'Land use'
  | 'Land cover'
  | 'Elevation'
  | 'Water resources'
  | 'Roads'
  | 'Transport'
  | 'Buildings'
  | 'Infrastructure'
  | 'Environment'
  | 'Natural resources'
  | 'Urban development'
  | 'Satellite imagery'
  | 'Places';

export const CATEGORIES: Category[] = [
  'Administrative boundaries', 'Population', 'Health', 'Education', 'Agriculture', 'Climate', 'Flooding', 'Drought', 'Disaster risk',
  'Land use', 'Land cover', 'Elevation', 'Water resources', 'Roads', 'Transport', 'Buildings', 'Infrastructure', 'Environment',
  'Natural resources', 'Urban development', 'Satellite imagery', 'Places',
];

export type Nature = 'Administrative' | 'Reference' | 'Observed' | 'Community-mapped' | 'Model output' | 'Derived in your browser' | 'Published dataset' | 'Drawn by you' | 'Your data' | 'Community data';

export interface VectorStyle {
  stroke?: string;
  fill?: string;
  width?: number;
  point?: { radius: number; fill: string; stroke?: string };
  label?: string; // property shown as label
  labelMinZoom?: number;
}

export type LayerSpec =
  | { kind: 'geojson'; url: string; style: VectorStyle; nameField?: string }
  | { kind: 'xyz'; url: string; maxZoom?: number; crossOrigin?: boolean }
  | { kind: 'wms'; url: string; layers: string; styles?: string; version?: string; featureInfo?: boolean; crossOrigin?: boolean }
  | { kind: 'gibs'; layer: string; ext: 'jpg' | 'png'; matrix: string; maxZoom: number }
  | { kind: 'overpass'; query: string; minZoom: number; style: VectorStyle; nameField?: string }
  | { kind: 'terrain'; mode: 'elevation' | 'lowland' };

export type DrawType = 'Point' | 'LineString' | 'Polygon';

export interface LayerDef {
  id: string;
  title: string;
  category: Category;
  source: string; // id in SOURCES
  description: string;
  nature: Nature;
  period: string;
  licence: string;
  attribution: string;
  limitations: string;
  spec: LayerSpec;
  opacity?: number;
  legend?: { color: string; label: string; shape?: 'line' | 'fill' | 'point' }[];
  /** for layers added at runtime (MASDAP, files, services) */
  dynamic?: boolean;
  /** a layer the person draws: its shape type and colour */
  draw?: { type: DrawType; color: string };
  detailUrl?: string;
  bbox?: [number, number, number, number];
}

const GB = 'geoBoundaries';
const OSM_ATTR = '© OpenStreetMap contributors (ODbL)';

export const WORLDCOVER_LEGEND = [
  { color: '#006400', label: 'Tree cover' },
  { color: '#FFBB22', label: 'Shrubland' },
  { color: '#FFFF4C', label: 'Grassland' },
  { color: '#F096FF', label: 'Cropland' },
  { color: '#FA0000', label: 'Built-up' },
  { color: '#B4B4B4', label: 'Bare / sparse vegetation' },
  { color: '#0064C8', label: 'Permanent water' },
  { color: '#0096A0', label: 'Herbaceous wetland' },
].map((l) => ({ ...l, shape: 'fill' as const }));

export const LAYERS: LayerDef[] = [
  // ---------------- boundaries and places (bundled, always available) ----------------
  {
    id: 'mwi-adm0',
    title: 'Malawi national boundary',
    category: 'Administrative boundaries',
    source: 'geoboundaries',
    description: 'Outline of Malawi.',
    nature: 'Administrative',
    period: '2017 boundary (geoBoundaries build Dec 2023)',
    licence: 'ODbL 1.0',
    attribution: `${GB}; ${OSM_ATTR}`,
    limitations: 'Simplified for web display; not a legal boundary.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_adm0.geojson', style: { stroke: '#123B2A', width: 2.5 } },
    legend: [{ color: '#123B2A', label: 'National boundary', shape: 'line' }],
  },
  {
    id: 'mwi-adm1',
    title: 'Regions',
    category: 'Administrative boundaries',
    source: 'geoboundaries',
    description: 'Northern, Central and Southern Regions.',
    nature: 'Administrative',
    period: '2017 (geoBoundaries build Dec 2023)',
    licence: 'ODbL 1.0',
    attribution: `${GB}; ${OSM_ATTR}`,
    limitations: 'Simplified for web display.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_adm1.geojson', style: { stroke: '#2E8B57', width: 2, label: 'name' }, nameField: 'name' },
    legend: [{ color: '#2E8B57', label: 'Region boundary', shape: 'line' }],
  },
  {
    id: 'mwi-adm2',
    title: 'Districts',
    category: 'Administrative boundaries',
    source: 'geoboundaries',
    description: 'The 28 districts of Malawi, with their area. Click a district for its details and summaries.',
    nature: 'Administrative',
    period: '2020 (NSO Malawi / OCHA ROSEA)',
    licence: 'CC BY 3.0 IGO',
    attribution: `${GB}; National Statistical Office of Malawi, OCHA ROSEA`,
    limitations: 'City boundaries (Lilongwe, Blantyre, Mzuzu, Zomba cities) are inside their districts in this edition. Simplified for web display.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_adm2.geojson', style: { stroke: '#22704A', width: 1.2, fill: 'rgba(46,139,87,0.04)', label: 'name', labelMinZoom: 7 }, nameField: 'name' },
    legend: [{ color: '#22704A', label: 'District boundary', shape: 'line' }],
  },
  {
    id: 'mwi-adm3',
    title: 'Traditional Authorities',
    category: 'Administrative boundaries',
    source: 'geoboundaries',
    description: 'Traditional Authority areas (245 parts).',
    nature: 'Administrative',
    period: '2019 (OpenStreetMap, MASDAP)',
    licence: 'ODbL 1.0',
    attribution: `${GB}; ${OSM_ATTR}; MASDAP`,
    limitations: 'Some TAs consist of several parts; names may differ from official gazettes. Simplified for web display.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_adm3.geojson', style: { stroke: '#6E8B7A', width: 0.8, label: 'name', labelMinZoom: 9 }, nameField: 'name' },
    legend: [{ color: '#6E8B7A', label: 'TA boundary', shape: 'line' }],
  },
  {
    id: 'mwi-towns',
    title: 'Major towns',
    category: 'Places',
    source: 'naturalearth',
    description: 'Cities and district centres.',
    nature: 'Reference',
    period: 'Natural Earth 1:10m (v5)',
    licence: 'Public domain',
    attribution: 'Made with Natural Earth',
    limitations: 'Only major towns; positions approximate at small scale.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_towns_ne.geojson', style: { point: { radius: 4.5, fill: '#D6A44D', stroke: '#182320' }, label: 'name', labelMinZoom: 6 }, nameField: 'name' },
    legend: [{ color: '#D6A44D', label: 'Town', shape: 'point' }],
  },
  {
    id: 'mwi-rivers',
    title: 'Main rivers',
    category: 'Water resources',
    source: 'naturalearth',
    description: 'Main river centrelines including the Shire.',
    nature: 'Reference',
    period: 'Natural Earth 1:10m (v5)',
    licence: 'Public domain',
    attribution: 'Made with Natural Earth',
    limitations: 'Coarse (1:10 million). Use OpenStreetMap or MASDAP hydrology for local work.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_rivers_ne.geojson', style: { stroke: '#2C7FB8', width: 1.6, label: 'name', labelMinZoom: 8 }, nameField: 'name' },
    legend: [{ color: '#2C7FB8', label: 'River', shape: 'line' }],
  },
  {
    id: 'mwi-lakes',
    title: 'Lakes',
    category: 'Water resources',
    source: 'naturalearth',
    description: 'Lake Malawi and other large lakes.',
    nature: 'Reference',
    period: 'Natural Earth 1:10m (v5)',
    licence: 'Public domain',
    attribution: 'Made with Natural Earth',
    limitations: 'Coarse (1:10 million); small lakes such as Chilwa may be missing.',
    spec: { kind: 'geojson', url: '/estemgis/data/mwi_lakes_ne.geojson', style: { stroke: '#2C7FB8', width: 0.8, fill: 'rgba(44,127,184,0.25)', label: 'name' }, nameField: 'name' },
    legend: [{ color: '#2C7FB8', label: 'Lake', shape: 'fill' }],
  },

  // ---------------- OpenStreetMap features for the area in view ----------------
  {
    id: 'osm-health',
    title: 'Health facilities (OpenStreetMap)',
    category: 'Health',
    source: 'overpass',
    description: 'Hospitals, clinics, health posts and doctors mapped in OpenStreetMap, loaded for the area in view.',
    nature: 'Community-mapped',
    period: 'Live from OpenStreetMap',
    licence: 'ODbL 1.0',
    attribution: OSM_ATTR,
    limitations: 'Completeness depends on community mapping; not an official facility register (see the Ministry of Health MHFR or MASDAP).',
    spec: {
      kind: 'overpass',
      minZoom: 8,
      query: '[out:json][timeout:25];(nwr["amenity"~"^(hospital|clinic|doctors)$"]({{bbox}});nwr["healthcare"~"^(hospital|clinic|centre|health_post|doctor)$"]({{bbox}}););out center 3000;',
      style: { point: { radius: 5, fill: '#C0392B', stroke: '#FFFFFF' }, label: 'name', labelMinZoom: 13 },
      nameField: 'name',
    },
    legend: [{ color: '#C0392B', label: 'Health facility', shape: 'point' }],
  },
  {
    id: 'osm-schools',
    title: 'Schools (OpenStreetMap)',
    category: 'Education',
    source: 'overpass',
    description: 'Schools mapped in OpenStreetMap, loaded for the area in view.',
    nature: 'Community-mapped',
    period: 'Live from OpenStreetMap',
    licence: 'ODbL 1.0',
    attribution: OSM_ATTR,
    limitations: 'Completeness depends on community mapping; not the EMIS school register.',
    spec: {
      kind: 'overpass',
      minZoom: 10,
      query: '[out:json][timeout:25];nwr["amenity"="school"]({{bbox}});out center 3000;',
      style: { point: { radius: 4, fill: '#7B4FB8', stroke: '#FFFFFF' }, label: 'name', labelMinZoom: 14 },
      nameField: 'name',
    },
    legend: [{ color: '#7B4FB8', label: 'School', shape: 'point' }],
  },
  {
    id: 'osm-roads',
    title: 'Main roads (OpenStreetMap)',
    category: 'Roads',
    source: 'overpass',
    description: 'Trunk, primary and secondary roads in OpenStreetMap, loaded for the area in view.',
    nature: 'Community-mapped',
    period: 'Live from OpenStreetMap',
    licence: 'ODbL 1.0',
    attribution: OSM_ATTR,
    limitations: 'Road classes follow OSM tagging, which may differ from the Roads Authority classification.',
    spec: {
      kind: 'overpass',
      minZoom: 9,
      query: '[out:json][timeout:25];way["highway"~"^(motorway|trunk|primary|secondary)$"]({{bbox}});out geom 4000;',
      style: { stroke: '#B9862F', width: 2, label: 'ref', labelMinZoom: 11 },
      nameField: 'name',
    },
    legend: [{ color: '#B9862F', label: 'Main road', shape: 'line' }],
  },
  {
    id: 'osm-buildings',
    title: 'Buildings (OpenStreetMap)',
    category: 'Buildings',
    source: 'overpass',
    description: 'Building footprints mapped in OpenStreetMap. Zoom in to street level to load them.',
    nature: 'Community-mapped',
    period: 'Live from OpenStreetMap',
    licence: 'ODbL 1.0',
    attribution: OSM_ATTR,
    limitations: 'Only loads when zoomed in (zoom 15+). Coverage varies by area.',
    spec: {
      kind: 'overpass',
      minZoom: 15,
      query: '[out:json][timeout:25];way["building"]({{bbox}});out geom 5000;',
      style: { stroke: '#55635C', width: 0.7, fill: 'rgba(85,99,92,0.35)' },
    },
    legend: [{ color: '#55635C', label: 'Building', shape: 'fill' }],
  },

  // ---------------- observed earth observation ----------------
  {
    id: 'worldcover-2021',
    title: 'Land cover 2021 (ESA WorldCover, 10 m)',
    category: 'Land cover',
    source: 'esa-worldcover',
    description: 'Land cover classes at 10 m from Sentinel-1 and Sentinel-2 imagery.',
    nature: 'Observed',
    period: '2021',
    licence: 'CC BY 4.0',
    attribution: '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021)',
    limitations: 'Global classification with about 77% overall accuracy; cropland and grassland are often confused in smallholder landscapes.',
    spec: { kind: 'wms', url: 'https://services.terrascope.be/wms/v2', layers: 'WORLDCOVER_2021_MAP', version: '1.3.0' },
    opacity: 0.8,
    legend: WORLDCOVER_LEGEND,
  },
  {
    id: 'worldcover-2020',
    title: 'Land cover 2020 (ESA WorldCover, 10 m)',
    category: 'Land cover',
    source: 'esa-worldcover',
    description: 'Earlier WorldCover edition, for comparison with 2021.',
    nature: 'Observed',
    period: '2020',
    licence: 'CC BY 4.0',
    attribution: '© ESA WorldCover project 2020 / Contains modified Copernicus Sentinel data (2020)',
    limitations: 'The 2020 and 2021 maps used different algorithms, so differences are not all real change.',
    spec: { kind: 'wms', url: 'https://services.terrascope.be/wms/v2', layers: 'WORLDCOVER_2020_MAP', version: '1.3.0' },
    opacity: 0.8,
    legend: WORLDCOVER_LEGEND,
  },
  {
    id: 'gsw-occurrence',
    title: 'Surface water occurrence 1984–2021',
    category: 'Flooding',
    source: 'jrc-gsw',
    description: 'How often water was seen at each 30 m place in Landsat images from 1984 to 2021. Highlights rivers, lakes, wetlands and areas that flood often.',
    nature: 'Observed',
    period: 'March 1984 – December 2021',
    licence: 'Free and open, attribution required',
    attribution: 'EC JRC/Google, Global Surface Water (Pekel et al. 2016)',
    limitations: 'Observed history, not a flood forecast or a hazard model. Short floods between satellite passes and water under cloud or vegetation can be missed.',
    spec: { kind: 'xyz', url: 'https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png', maxZoom: 13 },
    legend: [
      { color: '#FFCCCC', label: 'Water seen rarely (1%)', shape: 'fill' },
      { color: '#9999FF', label: 'Often', shape: 'fill' },
      { color: '#0000FF', label: 'Always (100%)', shape: 'fill' },
    ],
  },
  {
    id: 'gsw-seasonality',
    title: 'Surface water seasonality 2021',
    category: 'Water resources',
    source: 'jrc-gsw',
    description: 'Number of months with water in 2021: seasonal versus permanent water.',
    nature: 'Observed',
    period: '2021',
    licence: 'Free and open, attribution required',
    attribution: 'EC JRC/Google, Global Surface Water (Pekel et al. 2016)',
    limitations: 'One year only; seasonal water depends on that year’s rainfall.',
    spec: { kind: 'xyz', url: 'https://storage.googleapis.com/global-surface-water/tiles2021/seasonality/{z}/{x}/{y}.png', maxZoom: 13 },
    legend: [
      { color: '#99D9EA', label: '1 month of water', shape: 'fill' },
      { color: '#0000AA', label: '12 months (permanent)', shape: 'fill' },
    ],
  },
  {
    id: 'gibs-modis-truecolor',
    title: 'Daily satellite image (MODIS Terra)',
    category: 'Satellite imagery',
    source: 'nasa-gibs',
    description: 'True-colour image from NASA’s Terra satellite for the date you choose (250 m). Useful for large floods, smoke and burns.',
    nature: 'Observed',
    period: 'Daily, choose a date',
    licence: 'NASA open data',
    attribution: 'NASA EOSDIS GIBS — MODIS Terra Corrected Reflectance',
    limitations: 'Coarse (250 m); clouds hide the ground, especially in the rainy season.',
    spec: { kind: 'gibs', layer: 'MODIS_Terra_CorrectedReflectance_TrueColor', ext: 'jpg', matrix: 'GoogleMapsCompatible_Level9', maxZoom: 9 },
  },
  {
    id: 'gibs-viirs-truecolor',
    title: 'Daily satellite image (VIIRS)',
    category: 'Satellite imagery',
    source: 'nasa-gibs',
    description: 'True-colour image from the Suomi NPP satellite (VIIRS) for the date you choose.',
    nature: 'Observed',
    period: 'Daily, choose a date',
    licence: 'NASA open data',
    attribution: 'NASA EOSDIS GIBS — VIIRS SNPP Corrected Reflectance',
    limitations: 'Coarse (about 250–375 m); clouds hide the ground.',
    spec: { kind: 'gibs', layer: 'VIIRS_SNPP_CorrectedReflectance_TrueColor', ext: 'jpg', matrix: 'GoogleMapsCompatible_Level9', maxZoom: 9 },
  },
  {
    id: 'gibs-ndvi',
    title: 'Vegetation index, 8-day (MODIS NDVI)',
    category: 'Agriculture',
    source: 'nasa-gibs',
    description: 'Greenness of vegetation over 8 days around the date you choose. Compare dates to follow the growing season.',
    nature: 'Observed',
    period: '8-day composites, choose a date',
    licence: 'NASA open data',
    attribution: 'NASA EOSDIS GIBS — MODIS Terra NDVI (8-day)',
    limitations: '250 m: shows landscape patterns, not individual fields. Not a crop-yield estimate.',
    spec: { kind: 'gibs', layer: 'MODIS_Terra_NDVI_8Day', ext: 'png', matrix: 'GoogleMapsCompatible_Level9', maxZoom: 9 },
    opacity: 0.85,
    legend: [
      { color: '#A67C52', label: 'Bare / little vegetation', shape: 'fill' },
      { color: '#D9E58A', label: 'Sparse', shape: 'fill' },
      { color: '#1A7F2E', label: 'Dense green vegetation', shape: 'fill' },
    ],
  },

  // ---------------- terrain, computed in the browser from elevation tiles ----------------
  {
    id: 'terrain-elevation',
    title: 'Elevation (coloured)',
    category: 'Elevation',
    source: 'terrain-tiles',
    description: 'Ground height coloured from low (green) to high (brown and white), decoded in your browser from open elevation tiles.',
    nature: 'Derived in your browser',
    period: 'Static (mostly SRTM, 2000)',
    licence: 'Open, attribution required',
    attribution: 'Terrain Tiles (Mapzen/AWS): SRTM, GMTED2010, ETOPO1',
    limitations: 'About 30 m detail at best; heights can be off by several metres, more in forests and steep terrain.',
    spec: { kind: 'terrain', mode: 'elevation' },
    opacity: 0.7,
    legend: [
      { color: '#1A9850', label: 'Below 200 m', shape: 'fill' },
      { color: '#D9EF8B', label: '500 m', shape: 'fill' },
      { color: '#FEE08B', label: '1,000 m', shape: 'fill' },
      { color: '#A6611A', label: '1,800 m', shape: 'fill' },
      { color: '#FFFFFF', label: '2,500 m+', shape: 'fill' },
    ],
  },
  {
    id: 'terrain-lowland',
    title: 'Low-lying land (below a height you choose)',
    category: 'Disaster risk',
    source: 'terrain-tiles',
    description: 'Shades land below the height you set. A quick screening of low ground, for example in the Lower Shire valley.',
    nature: 'Derived in your browser',
    period: 'Static (mostly SRTM, 2000)',
    licence: 'Open, attribution required',
    attribution: 'Terrain Tiles (Mapzen/AWS): SRTM, GMTED2010, ETOPO1',
    limitations:
      'Screening only: height alone does not make a flood hazard map. It ignores river flow, rainfall, embankments and drainage, and it has not been validated against flood events.',
    spec: { kind: 'terrain', mode: 'lowland' },
    opacity: 0.6,
    legend: [{ color: '#3B6FB6', label: 'Below the chosen height', shape: 'fill' }],
  },
];

export const layerById = (id: string) => LAYERS.find((l) => l.id === id);
