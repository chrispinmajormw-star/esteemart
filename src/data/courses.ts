// =====================================================================
// Online courses for individuals (Training → Individual tab).
// The live list comes from the Supabase "courses" table (edited in the
// dashboard). This file is the starting catalogue: it seeds that table
// (supabase/training-academy.sql) and is shown if the database can't be reached.
// =====================================================================

export interface Course {
  id: string;
  category: string;
  title: string;
  summary: string;
  /** optional bullet list shown under "What you'll learn" */
  outcomes: string[];
  level: string;
  duration: string;
  format: string;
  price: string;
  /** shown under "Recommended" */
  featured: boolean;
  published?: boolean;
  sort_order?: number;
}

export const COURSE_CATEGORIES = [
  'GIS & Geospatial Technology',
  'Remote Sensing & Earth Observation',
  'Data Analysis & Research',
  'Disaster Risk & Environment',
  'Graphic Design & Visual Communication',
  'Web, Dashboards & Digital Technology',
  'Professional Development',
];

export const COURSE_LEVELS = ['Beginner', 'Beginner to Intermediate', 'Intermediate', 'Advanced', 'Beginner to Advanced'];

/** what every course includes (shown in the course details) */
export const COURSE_INCLUDES = [
  'Live online, instructor-led sessions',
  'Practical demonstrations and exercises',
  'Real-world assignments and projects',
  'Certificate of completion',
];

const ONLINE = 'Live online';

type Seed = [category: number, title: string, summary: string, level: string, duration: string, price: string, featured?: boolean];

const SEED: Seed[] = [
  // 1. GIS and Geospatial Technology
  [0, 'ArcGIS Pro for Beginners to Advanced', 'Learn how to use ArcGIS Pro to create professional maps, manage spatial data, perform geoprocessing, conduct spatial analysis and produce high-quality cartographic outputs.', 'Beginner to Advanced', '6 weeks', 'MWK 250,000', true],
  [0, 'ArcGIS Desktop (ArcMap 10.8)', 'Practical training in ArcMap, covering data management, digitisation, georeferencing, spatial analysis, map production and geographic information systems.', 'Beginner to Intermediate', '4 weeks', 'MWK 220,000', true],
  [0, 'QGIS: Open-Source Geographic Information Systems', 'Learn how to use QGIS to create maps, manage spatial datasets, perform spatial analysis and develop professional GIS outputs using free and open-source tools.', 'Beginner to Intermediate', '4 weeks', 'MWK 220,000', true],
  [0, 'Introduction to Geographic Information Systems (GIS)', 'Understand GIS concepts, spatial data types, coordinate systems, projections, data acquisition, spatial analysis and practical applications of GIS in different sectors.', 'Beginner', '3 weeks', 'MWK 180,000'],
  [0, 'Professional Cartographic Design and Map Production', 'Learn the principles of map design, symbology, labelling, colour selection, map layouts and professional map presentation using GIS and graphic design software.', 'Intermediate', '4 weeks', 'MWK 220,000', true],
  [0, 'GPS Data Collection and Spatial Data Management', 'Learn how to collect, organise, process and manage GPS coordinates and field-based spatial datasets for mapping, research and project implementation.', 'Beginner', '3 weeks', 'MWK 180,000'],
  [0, 'Spatial Analysis and Geoprocessing', 'Develop practical skills in buffer analysis, overlay analysis, proximity analysis, terrain analysis, interpolation, spatial queries and other GIS operations.', 'Intermediate', '4 weeks', 'MWK 220,000'],
  [0, 'Web Mapping and Interactive GIS Dashboards', 'Learn how to transform geographic datasets into interactive digital maps and dashboards for monitoring, reporting, planning and decision-making.', 'Intermediate', '4 weeks', 'MWK 230,000'],
  // 2. Remote Sensing and Earth Observation
  [1, 'Google Earth Engine (GEE) for Beginners', 'Learn how to access satellite imagery, filter image collections, define study areas, calculate vegetation indices and perform basic remote sensing analysis using Google Earth Engine.', 'Beginner', '4 weeks', 'MWK 200,000', true],
  [1, 'Advanced Google Earth Engine and Satellite Image Analysis', 'Practical training in satellite image processing, supervised classification, Random Forest classification, image compositing, accuracy assessment and land-cover change detection.', 'Advanced', '6 weeks', 'MWK 250,000'],
  [1, 'Remote Sensing Fundamentals and Applications', 'Understand remote sensing principles, satellite sensors, spatial and spectral resolution, image interpretation and applications in environmental monitoring, agriculture and natural resource management.', 'Beginner', '4 weeks', 'MWK 200,000', true],
  [1, 'Land Use and Land Cover Classification', 'Learn how to classify satellite imagery into different land-cover categories, produce land-use maps and assess changes in land cover across different periods.', 'Intermediate', '4 weeks', 'MWK 230,000'],
  [1, 'Satellite Image Processing Using Landsat and Sentinel-2', 'Learn how to acquire, process and analyse Landsat and Sentinel-2 imagery for environmental monitoring, vegetation assessment and land-use studies.', 'Intermediate', '4 weeks', 'MWK 230,000'],
  [1, 'Vegetation Monitoring and Change Detection', 'Learn to use NDVI and other vegetation indices to monitor vegetation conditions, assess environmental degradation and analyse changes in vegetation cover.', 'Intermediate', '4 weeks', 'MWK 220,000'],
  // 4. Data Analysis and Research Skills
  [2, 'Microsoft Excel for Data Analysis', 'Learn spreadsheet management, formulas, functions, data cleaning, sorting, filtering, PivotTables, charts and basic data analysis.', 'Beginner', '3 weeks', 'MWK 180,000', true],
  [2, 'Advanced Microsoft Excel and Dashboard Development', 'Develop practical skills in advanced Excel functions, data organisation, PivotTables, interactive charts, reporting and dashboard creation.', 'Advanced', '4 weeks', 'MWK 220,000'],
  [2, 'Introduction to Statistical Data Analysis', 'Understand descriptive statistics, data interpretation, statistical concepts, hypothesis testing and the application of statistics in research.', 'Beginner', '3 weeks', 'MWK 180,000'],
  [2, 'Data Analysis Using SPSS', 'Learn how to import and organise datasets, conduct descriptive statistics, perform common statistical tests and interpret statistical outputs for research.', 'Intermediate', '4 weeks', 'MWK 220,000'],
  [2, 'Data Analysis Using Stata', 'Learn the fundamentals of data management, descriptive statistics, statistical analysis and interpretation of research datasets using Stata.', 'Intermediate', '4 weeks', 'MWK 220,000'],
  [2, 'Research Data Management and Analysis', 'Learn how to organise research data, clean datasets, prepare variables, analyse findings and present results using appropriate analytical techniques.', 'Intermediate', '4 weeks', 'MWK 200,000'],
  [2, 'Data Visualisation and Reporting', 'Learn how to transform raw datasets into meaningful charts, graphs, tables, maps and visual reports that communicate information effectively.', 'Intermediate', '3 weeks', 'MWK 200,000'],
  // 5. Disaster Risk Management and Environmental Applications
  [3, 'Introduction to Disaster Risk Management', 'Understand disaster risk concepts, hazards, exposure, vulnerability, capacity, disaster preparedness, response, recovery and disaster risk reduction.', 'Beginner', '3 weeks', 'MWK 180,000'],
  [3, 'GIS Applications in Disaster Risk Management', 'Learn how GIS supports hazard mapping, vulnerability assessment, exposure analysis, disaster preparedness, emergency planning and risk-informed decision-making.', 'Intermediate', '4 weeks', 'MWK 230,000', true],
  [3, 'Flood Hazard and Risk Mapping Using GIS', 'Learn the fundamentals of flood mapping, spatial analysis, flood exposure assessment and the production of flood hazard and risk maps.', 'Advanced', '5 weeks', 'MWK 250,000'],
  [3, 'Environmental Monitoring Using GIS and Remote Sensing', 'Learn how to apply GIS and satellite imagery to monitor land degradation, deforestation, vegetation changes and other environmental processes.', 'Intermediate', '4 weeks', 'MWK 230,000'],
  [3, 'Land Use Planning and Environmental Assessment Using GIS', 'Develop skills in spatial data analysis, land suitability assessment, land-use mapping and the application of GIS in sustainable land-use planning.', 'Intermediate', '4 weeks', 'MWK 230,000'],
  // 6. Graphic Design and Visual Communication
  [4, 'Adobe Illustrator for Graphic Design', 'Learn vector graphics, logo design, illustrations, typography, branding materials, icons and professional graphic design techniques.', 'Beginner to Intermediate', '4 weeks', 'MWK 200,000', true],
  [4, 'Adobe Photoshop for Beginners to Advanced', 'Learn photo editing, image manipulation, background removal, colour correction, digital compositions and professional image preparation.', 'Beginner to Advanced', '5 weeks', 'MWK 220,000', true],
  [4, 'Adobe InDesign for Professional Publication Design', 'Learn to design professional reports, brochures, magazines, books, proposals and other publication materials.', 'Intermediate', '4 weeks', 'MWK 200,000'],
  [4, 'Canva for Digital Design and Content Creation', 'Learn how to create professional social media graphics, presentations, posters, flyers, marketing materials and branded digital content using Canva.', 'Beginner', '2 weeks', 'MWK 180,000'],
  [4, 'Logo Design and Brand Identity Development', 'Learn the principles of logo design, brand positioning, colour selection, typography and the development of consistent visual identities.', 'Intermediate', '4 weeks', 'MWK 220,000'],
  [4, 'Professional Report and Document Design', 'Learn how to design visually appealing reports, proposals, presentations, organisational profiles and professional documents.', 'Beginner', '3 weeks', 'MWK 180,000'],
  [4, 'Data Visualisation and Infographic Design', 'Learn how to communicate complex information through charts, infographics, diagrams, maps and other visual storytelling techniques.', 'Intermediate', '3 weeks', 'MWK 200,000'],
  [4, 'Social Media Graphics and Visual Communication', 'Develop practical skills in creating engaging social media content, campaign graphics, digital posters and communication materials for organisations and businesses.', 'Beginner', '3 weeks', 'MWK 180,000'],
  // 7. Digital Technology, Web Mapping and Dashboards
  [5, 'Introduction to Web Mapping', 'Learn the fundamentals of web-based mapping, interactive geographic visualisation, online maps and the presentation of spatial information.', 'Beginner', '3 weeks', 'MWK 200,000'],
  [5, 'GIS Dashboard Design and Development', 'Learn how to transform GIS and programme data into interactive dashboards for monitoring project performance, tracking indicators and supporting management decisions.', 'Intermediate', '5 weeks', 'MWK 250,000', true],
  [5, 'Introduction to Website Design and Development', 'Learn the fundamentals of website creation, page structure, responsive design, HTML, CSS and introductory JavaScript.', 'Beginner', '5 weeks', 'MWK 220,000'],
  [5, 'Introduction to UI/UX Design Using Figma', 'Learn user interface design, wireframing, prototyping, visual hierarchy and the fundamentals of designing user-friendly digital products.', 'Beginner', '4 weeks', 'MWK 200,000'],
  [5, 'Digital Solutions for NGOs and Development Organisations', 'Learn how digital tools, GIS, dashboards and data visualisation can improve programme monitoring, reporting, planning and organisational decision-making.', 'Intermediate', '3 weeks', 'MWK 200,000'],
  // 8. Professional Development and Mentorship
  [6, 'Digital Skills for University Students and Graduates', 'Practical training to help students develop digital skills, improve their productivity and prepare for professional opportunities.', 'Beginner', '3 weeks', 'MWK 180,000'],
  [6, 'Career Development and Professional Branding', 'Learn how to develop a professional CV, build an online portfolio, communicate your skills and position yourself for employment and professional opportunities.', 'Beginner', '2 weeks', 'MWK 180,000'],
  [6, 'Introduction to Photography and Visual Storytelling', 'Learn photography fundamentals, composition, lighting, framing, storytelling and practical techniques for producing compelling visual content.', 'Beginner', '3 weeks', 'MWK 180,000'],
];

/** stable ids so the fallback list and the seeded table match */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

export const DEFAULT_COURSES: Course[] = SEED.map(([c, title, summary, level, duration, price, featured], i) => ({
  id: slug(title),
  category: COURSE_CATEGORIES[c]!,
  title,
  summary,
  outcomes: [],
  level,
  duration,
  format: ONLINE,
  price,
  featured: Boolean(featured),
  published: true,
  sort_order: i + 1,
}));
