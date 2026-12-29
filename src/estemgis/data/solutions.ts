// Content for the five solution pages. Each lists only layers and tools
// that exist in the explorer, and says plainly what EstemGIS does not do.

export interface Solution {
  slug: string;
  title: string;
  short: string;
  intro: string;
  questions: string[];
  layers: string[]; // ids in LAYERS
  tools: string[];
  preset: string;
  services: string[];
  limits: string[];
  course?: string; // keyword for estemsol edu courses
}

export const SOLUTION_CONTENT: Solution[] = [
  {
    slug: 'disaster-risk',
    title: 'Disaster risk and resilience',
    short: 'See where water has been, which land lies low, and what people and services sit nearby.',
    intro:
      'Malawi’s floods, from the Lower Shire to Karonga, follow places that have flooded before. EstemGIS brings the open evidence together on one map: where satellites have seen surface water since 1984, which land lies low, where health facilities, schools and roads are, and how districts and Traditional Authorities divide the area. It is a screening and planning tool for district councils, NGOs and researchers, not a warning system.',
    questions: [
      'Which Traditional Authorities in this district have had surface water often since 1984?',
      'How many health facilities lie within 2 km of a river or the low-lying land?',
      'How high is this village above the river channel, and what does the ground do along this road?',
      'Which roads and schools sit inside the area we drew for an evacuation plan?',
    ],
    layers: ['gsw-occurrence', 'gsw-seasonality', 'terrain-lowland', 'terrain-elevation', 'mwi-rivers', 'osm-health', 'osm-schools', 'osm-roads', 'mwi-adm3', 'gibs-modis-truecolor'],
    tools: ['Count features in an area', 'Buffer around rivers or sites', 'Summary by district or TA', 'Elevation profile', 'NASA imagery by date to look at a past event', 'Sentinel-2 scene search'],
    preset: 'disaster-risk',
    services: ['Hazard and exposure mapping for a district or catchment', 'Community and school preparedness maps', 'Field data collection with mobile GIS', 'Post-event mapping from satellite imagery'],
    limits: [
      'EstemGIS does not forecast floods or give warnings. For warnings follow the Department of Climate Change and Meteorological Services and DoDMA.',
      'Global Surface Water shows where water was observed by Landsat, not where it will be. Short floods under cloud can be missed.',
      'The low-land layer only compares ground height with a number you choose. It ignores rivers, drainage, rainfall and defences and has not been validated.',
      'OpenStreetMap facilities are community-mapped and may be incomplete; check against official lists before planning.',
    ],
    course: 'Disaster',
  },
  {
    slug: 'environment',
    title: 'Environment',
    short: 'Land cover, vegetation condition and surface water for monitoring and reporting.',
    intro:
      'Land cover change, wetland loss and vegetation stress show up from space before they show up in reports. The explorer combines ESA WorldCover 10 m land cover for 2020 and 2021, the NASA 8-day vegetation index, long-term surface water and daily satellite images so you can look at a forest reserve, a wetland or a catchment and measure what you see.',
    questions: [
      'How much of this forest reserve was tree cover in 2020 and 2021?',
      'Is vegetation greener or browner this week than in the same week last year?',
      'Has this wetland held water every year or only in some seasons?',
    ],
    layers: ['worldcover-2021', 'worldcover-2020', 'gibs-ndvi', 'gsw-occurrence', 'gsw-seasonality', 'gibs-modis-truecolor', 'mwi-adm2'],
    tools: ['Measure area', 'Overlap of two areas', 'NASA imagery by date', 'Sentinel-2 scene search'],
    preset: 'environment',
    services: ['Land cover and change mapping', 'Catchment and wetland studies', 'Environmental and social impact mapping', 'Monitoring dashboards'],
    limits: [
      'WorldCover 2020 and 2021 used different algorithm versions, so part of the difference between them is method, not real change.',
      'NDVI is an 8-day composite at about 250 m: good for trends over large areas, not for single fields.',
    ],
    course: 'Remote',
  },
  {
    slug: 'agriculture',
    title: 'Agriculture',
    short: 'Cropland, vegetation condition and access for food security work.',
    intro:
      'Most Malawians farm, and much of the planning around inputs, extension and food security is spatial. The explorer shows mapped cropland, recent vegetation condition, rivers, roads and the district and TA boundaries used for reporting, and lets you bring your own farm or survey points as a CSV or shapefile to count and summarise them by area.',
    questions: [
      'How are our surveyed farmers spread across Traditional Authorities?',
      'Which extension areas are furthest from a main road?',
      'Is vegetation behind its usual condition in this district this season?',
    ],
    layers: ['worldcover-2021', 'gibs-ndvi', 'mwi-adm3', 'mwi-rivers', 'osm-roads'],
    tools: ['Add your survey points (CSV, shapefile)', 'Summary by district or TA', 'Buffer', 'NASA vegetation index by date'],
    preset: 'agriculture',
    services: ['Farm and plot mapping with mobile data collection', 'Crop and land suitability analysis', 'Programme coverage maps', 'Remote sensing of crop condition'],
    limits: ['WorldCover cropland is a 10 m global class and can confuse cropland with grassland or bare land in the dry season.', 'EstemGIS does not estimate yields.'],
    course: 'GIS',
  },
  {
    slug: 'land-planning',
    title: 'Land and development planning',
    short: 'Terrain, settlements and boundaries for site screening and planning.',
    intro:
      'Choosing a site for a school, a health post or a new settlement starts with the ground: slope, height, access, what is already built and which boundaries apply. The explorer brings elevation, buildings and roads from OpenStreetMap, satellite imagery and administrative boundaries together, with measuring, buffers and elevation profiles for first-pass screening.',
    questions: [
      'How steep is the ground between these two points?',
      'How many mapped buildings are inside this planning area?',
      'What is the area of this plot in hectares, and its coordinates in UTM 36S?',
    ],
    layers: ['terrain-elevation', 'osm-buildings', 'osm-roads', 'mwi-adm3', 'worldcover-2021'],
    tools: ['Measure area and distance', 'Elevation profile', 'Coordinates in UTM 36S and DMS', 'Count features in an area'],
    preset: 'land-planning',
    services: ['Site suitability analysis', 'Base maps for physical planning', 'Digitising and georeferencing old plans', 'Settlement and growth mapping'],
    limits: ['Measurements here are not cadastral surveys and have no legal standing for land boundaries; use a licensed land surveyor.', 'Elevation is SRTM-based (about 30 m detail) and can be several metres off.'],
    course: 'Spatial',
  },
  {
    slug: 'infrastructure',
    title: 'Infrastructure',
    short: 'Roads, facilities and service coverage for access and investment planning.',
    intro:
      'Where facilities are, and how far people live from them, shapes every infrastructure decision. The explorer loads roads, health facilities and schools from OpenStreetMap for the area you look at, lets you draw service areas as buffers and counts what falls inside, district by district.',
    questions: [
      'How many schools lie more than 5 km from a health facility in this area?',
      'Which TAs have the fewest mapped health facilities per 1,000 km²?',
      'How long is this road section, and what is the terrain along it?',
    ],
    layers: ['osm-roads', 'osm-health', 'osm-schools', 'mwi-adm3', 'terrain-elevation'],
    tools: ['Buffer service areas', 'Count features in an area', 'Summary by district or TA', 'Elevation profile along a route'],
    preset: 'infrastructure',
    services: ['Facility and asset mapping', 'Service coverage and access analysis', 'Utility network digitisation', 'Infrastructure dashboards'],
    limits: ['Distances in the explorer are straight-line, not travel time along roads.', 'OpenStreetMap coverage varies by area; rural features may be missing.'],
    course: 'Web Mapping',
  },
];

export const solutionBySlug = (slug: string) => SOLUTION_CONTENT.find((s) => s.slug === slug);
