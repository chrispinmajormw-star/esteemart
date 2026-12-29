// EstemGIS uses the estemsol colours: it is an estemsol division, like
// estemsol edu and estemart. Green is kept only for "working / OK" states.
export const GIS = {
  navy: '#071C41',
  blue: '#0690CF',
  blueDark: '#057BB1',
  pulse: '#5CD6FF',
  ink: '#0B1220',
  offwhite: '#F7FAFD',
  mapbg: '#EEF3F9',
  line: '#D6E4F3',
  muted: '#52627A',
  ok: '#0F9D76',
} as const;

export const SITE_URL = 'https://estemsol.cc.cd';
export const GIS_HOME = '/estemgis/';
export const TAGLINE = 'Mapping Our World. Empowering Decisions.';
export const POSITIONING = "Geospatial Intelligence for Africa's Development.";

/** Malawi in lon/lat: [west, south, east, north] */
export const MALAWI_EXTENT: [number, number, number, number] = [32.67, -17.13, 35.92, -9.36];
