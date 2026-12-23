# GIS & geospatial family (15 courses). {course} = course title, {tool} = main software.
L = {}
L['Course workspace, project files and software interface'] = (
 ['Set up a tidy project folder for {course}', 'Find your way around the main parts of {tool}', 'Save, close and reopen a project without losing layers'],
 "Every GIS project is a collection of files: the project file, the data layers it points to, and the outputs you export. Most beginner problems (red exclamation marks, missing layers, maps that open empty on another computer) come from files being scattered or moved. Before touching any tool, create one project folder with sub-folders for raw data, working data, outputs and documents, and keep everything for this course inside it. Then learn the parts of {tool} you will use every day: the map view, the list of layers, the attribute table, the processing or geoprocessing tools, and the layout or export area.",
 ['Keep raw data untouched; work on copies', 'Use short names without spaces, e.g. 2026_roads_blantyre.shp', 'Save the project often and reopen it to check paths still work'],
 "A district officer receives a shapefile of health facilities by email, saves it to Downloads, adds it to a map and saves the project on the desktop. A week later Downloads is cleared and the project opens with a broken layer. Had the file been saved in project/raw_data first, the link would have survived.",
 "Create a folder called {course_short}_project with the sub-folders raw_data, working, outputs and docs. Open {tool}, add any sample layer from raw_data, save the project into the folder, close {tool}, reopen the project and take a screenshot showing the layer loads correctly.",
 ['Why should raw data be kept separate from working data?', 'What happens to a project when a layer file is moved after the project was saved?'])
L['GIS purpose, spatial data models and project workflow'] = (
 ['Explain what a GIS does and where it is used', 'Tell vector and raster data apart', 'Describe the steps of a typical GIS project'],
 "A Geographic Information System stores, analyses and presents information that has a location. GIS uses two main data models. Vector data represents features as points (boreholes, schools), lines (roads, rivers) or polygons (districts, land parcels), each with a row of attributes. Raster data is a grid of cells, each holding a value, such as elevation, rainfall or a satellite image band. Choosing the right model depends on the question: boundaries and assets suit vector; continuous surfaces suit raster. Most projects follow the same workflow: define the question, find and prepare data, analyse, check the results, and communicate them.",
 ['Point, line and polygon are vector geometry types', 'Cell size (resolution) controls raster detail', 'A clear question comes before any data or tool'],
 "To plan new water points in a Traditional Authority, an analyst uses vector points for existing boreholes, polygons for villages and a raster of elevation to avoid flood-prone low ground.",
 "List five features in your own community and decide whether each is best stored as a point, line, polygon or raster. Write one sentence explaining each choice.",
 ['Give one example each of point, line and polygon data.', 'Why might rainfall be stored as a raster instead of as points?'])
L['Coordinate reference systems, units, scale and metadata'] = (
 ['Explain geographic and projected coordinate systems', 'Pick a suitable projection for work in Malawi', 'Read and record metadata'],
 "Coordinates only make sense with a coordinate reference system (CRS). A geographic CRS such as WGS 84 (EPSG:4326) uses latitude and longitude in degrees: good for storing and sharing data, poor for measuring. A projected CRS flattens the earth onto a plane and uses metres, so distances and areas can be measured. For most of Malawi, WGS 84 / UTM zone 36S (EPSG:32736) is a common choice. Layers in different CRSs may still draw together because {tool} reprojects on the fly, but analysis should use layers in the same projected CRS. Metadata records the CRS, source, date, accuracy and licence of a dataset, so that others can trust and reuse it.",
 ['Degrees are not suitable for measuring distance or area', 'Reproject data before measuring or overlaying', 'Always note the source and date of a layer'],
 "A buffer of 5 applied to roads stored in WGS 84 creates a zone 5 degrees wide (hundreds of kilometres). Reprojected to UTM 36S, the same buffer of 5,000 creates the intended 5 km zone.",
 "Open two layers in {tool}, find the CRS of each in its properties, reproject one to WGS 84 / UTM zone 36S and write a short metadata note (source, date, CRS, licence) for both.",
 ['What unit does WGS 84 (EPSG:4326) use?', 'Why should area be calculated in a projected CRS?'])
L['Data quality, licensing, privacy and safe data handling'] = (
 ['Judge data quality using simple criteria', 'Check what a licence allows', 'Protect personal and sensitive location data'],
 "Good analysis needs fit-for-purpose data. Check positional accuracy (are features where they should be?), attribute accuracy, completeness, currency (how old is it?) and consistency. Every dataset also has a licence: open data such as OpenStreetMap (ODbL) can be reused if you give credit and share alike; other data may forbid redistribution. Location data about people is personal data: household points, names and phone numbers must be protected, shared only when needed and aggregated or anonymised before publishing. In Malawi, the Data Protection Act 2024 sets duties for anyone handling personal data.",
 ['Accuracy, completeness, currency and consistency are quality dimensions', 'Read the licence before sharing or selling outputs', 'Aggregate household data before showing it publicly'],
 "A survey of 300 households with GPS points is mapped for a report. Instead of showing each house, the map shows counts per village, so no household can be identified.",
 "Choose one dataset you plan to use in {course}. Write a short quality and licence note: who made it, when, how accurate it seems, what the licence allows, and any privacy risks.",
 ['Name three dimensions of data quality.', 'How can you publish results from household GPS data without exposing individuals?'])
L['Find suitable vector, raster, tabular and field datasets'] = (
 ['Know where to find free spatial data', 'Choose data that matches your question, area and date', 'Plan field data collection when no data exists'],
 "Before collecting new data, look for existing sources. Useful free sources include OpenStreetMap (roads, buildings, facilities), Humanitarian Data Exchange (administrative boundaries, population), the Copernicus and USGS portals (Sentinel and Landsat imagery, SRTM elevation), WorldPop (population grids) and government and NGO open data portals. Tables such as census results or survey spreadsheets can be joined to boundaries later. Judge each source against your question: Does it cover your area? Is it recent enough? Is its scale or resolution fine enough? When nothing suitable exists, plan field collection with a GPS or a mobile app, with a clear form and naming rules.",
 ['Search existing sources before collecting new data', 'Match coverage, date and resolution to your question', 'Record where and when you downloaded each file'],
 "For a flood exposure study in Nsanje, an analyst downloads district boundaries from HDX, buildings from OpenStreetMap, a 30 m elevation model from USGS and population from WorldPop, recording the download date of each.",
 "Find and download at least three datasets for an area you know (one vector, one raster, one table). Record the source, date, format, CRS and licence of each in a simple data inventory table.",
 ['Name two sources of free satellite imagery or elevation data.', 'Why record the download date of a dataset?'])
L['Inspect attributes, geometry, resolution and completeness'] = (
 ['Explore a dataset before using it', 'Spot geometry and attribute problems', 'Check raster resolution and extent'],
 "Never analyse data you have not looked at. Open the attribute table: check field names, data types (text, integer, decimal, date), empty values and odd values such as negative populations. Look at the geometry on the map: features in the wrong place, overlaps, gaps, slivers between polygons or duplicated points. For rasters, check the cell size, the extent, the number of bands and the value for 'no data'. Summary statistics and simple sorting of a column quickly reveal errors. Write down what you find; these notes become your quality-control record.",
 ['Sort and summarise columns to find odd values', 'Zoom to the extent of a layer to find misplaced features', 'Check raster cell size and no-data value'],
 "Sorting a population column from smallest to largest shows three villages with population 0 and one with 999999, a placeholder used for missing data. These are flagged before analysis.",
 "Take one vector layer and one raster from your inventory. In {tool}, record: number of features, field types, empty values, any odd values, raster cell size, extent and no-data value.",
 ['What does a value like 999999 often mean in a population field?', 'Why check the cell size of a raster before analysis?'])
L['Import, organise, name and document project data'] = (
 ['Bring different formats into {tool}', 'Name and organise files consistently', 'Keep a simple data log'],
 "Spatial data arrives in many formats: shapefiles (several files that must stay together), GeoPackage (one file, many layers), GeoJSON and KML (web and Google Earth), CSV with coordinates, and GeoTIFF for rasters. Where possible, convert working data into one format, such as a GeoPackage, to avoid lost side-files and long-name limits. Use a naming pattern such as theme_area_year (roads_zomba_2026). A data log (a simple table or text file) lists each file, its source, date, CRS and the changes you made. This makes your work understandable to a colleague or to you in six months.",
 ['A shapefile is several files: keep .shp, .shx, .dbf and .prj together', 'GeoPackage stores many layers in one file', 'Log every change you make to data'],
 "A CSV of boreholes with latitude and longitude columns is added as a point layer, set to WGS 84, then saved into the project GeoPackage as boreholes_machinga_2026.",
 "Import a CSV with coordinates and one other format into {tool}, save both into a single GeoPackage (or your tool's equivalent) and start a data log with one row per layer.",
 ['Which files must travel together to make a shapefile work?', 'What is the advantage of keeping layers in one GeoPackage?'])
L['Clean errors, duplicates, missing values and inconsistent fields'] = (
 ['Fix common attribute and geometry errors', 'Remove or merge duplicates safely', 'Standardise names and codes'],
 "Cleaning turns raw data into data you can trust. Typical tasks: correct spelling and case so that 'Zomba', 'zomba ' and 'ZOMBA' become one value; set missing values to empty rather than 0; remove exact duplicates and investigate near-duplicates (two points a few metres apart with the same name); repair invalid geometries with the fix or check geometry tools; and make sure codes match the reference table you will join to. Always clean a copy, keep the original, and log every change, so that results can be explained and repeated.",
 ['Clean a copy, never the original', 'Missing is not the same as zero', 'Use the geometry check or fix tools before analysis'],
 "Two schools with the same name appear 8 m apart. Checking the source shows one was collected twice, so one point is removed and the change is written in the cleaning log.",
 "Use a provided messy layer (or your own). Standardise one text field, find duplicates, run a geometry check, fix what you can and record each change in a cleaning log.",
 ['Why should missing values not be stored as 0?', 'What should you do before deleting a suspected duplicate?'])
L['Create and edit features or prepare source data'] = (
 ['Digitise points, lines and polygons', 'Use snapping to avoid gaps and overlaps', 'Fill attributes as you edit'],
 "Editing creates new data from imagery, scanned maps or field notes. Start an edit session on the right layer, turn on snapping so that new vertices connect exactly to existing ones, and digitise at a consistent scale (for example 1:2,000 for buildings). Fill the attribute form as you go rather than afterwards. For scanned paper maps, georeference first: match at least four well-spread control points to known coordinates and check the error before tracing. Save edits often and stop the edit session when finished.",
 ['Snapping prevents slivers and gaps', 'Digitise at a consistent scale', 'Georeference scanned maps before tracing them'],
 "A planner traces new plot boundaries from a georeferenced layout plan, snapping each plot to the road edge, and fills the plot number and land use in the form for each polygon.",
 "Create a new layer and digitise at least ten features over a basemap or image in {tool}, using snapping and filling two attributes for each feature. Export a screenshot and the layer.",
 ['What problem does snapping solve?', 'Why should a scanned map be georeferenced before digitising?'])
L['Apply selection, query, joins and table operations'] = (
 ['Select features by attribute and by location', 'Join a table to a layer using a shared field', 'Calculate new fields'],
 "Much GIS work is asking questions of tables. A selection by attribute uses an expression such as \"district\" = 'Zomba' AND \"pop\" > 5000. A selection by location finds features that intersect, are within or are near other features, such as schools within 2 km of a main road. A join links a table (for example census results) to a layer using a common key, such as a district code; keys must match exactly in value and type. The field calculator creates new values, such as area in hectares or population density.",
 ['Joins need a shared key with matching values and type', 'Selection by location answers proximity questions', 'Calculate area in a projected CRS'],
 "Census population per district is joined to district polygons using the district code, then a new field is calculated: density = population / area_km2.",
 "Join a table to a layer in {tool} using a shared code, then calculate one new field and make a selection that answers a simple question. Note the expression you used.",
 ['What must be true of the key fields for a join to work?', 'Write an expression that selects districts with more than 500,000 people.'])
L['Run the course’s key processing tools with documented parameters'] = (
 ['Run the core processing tools used in {course}', 'Choose and record parameters', 'Keep inputs, outputs and settings traceable'],
 "Processing tools turn inputs into new outputs: buffer, clip, intersect, union, dissolve, merge, and for rasters tools such as reclassify, slope and zonal statistics. Each tool asks for parameters (distance, field, cell size, method). The same tool with different parameters gives different answers, so record them: tool name, inputs, parameters, output name and date. Many tools keep a history you can reopen. Building a simple model or script for repeated steps saves time and reduces mistakes.",
 ['Same tool, different parameters, different result', 'Write down tool, inputs, parameters and outputs', 'Automate steps you repeat'],
 "To find areas within 1 km of a river but outside protected areas, an analyst runs Buffer (1,000 m, dissolved), then Erase or Difference with the protected areas layer, and writes both steps in a process log.",
 "Run at least three processing tools from this module on your project data in {tool}. For each, record the tool, inputs, parameters and output in a process log, with a screenshot of the result.",
 ['Why is it important to record tool parameters?', 'What does a dissolve do to polygons that share an attribute value?'])
L['Check outputs, compare alternatives and troubleshoot common errors'] = (
 ['Check that outputs make sense', 'Compare results from different methods', 'Fix common error messages'],
 "A tool finishing without an error does not mean the result is right. Check outputs: Does the number of features make sense? Are areas and distances realistic? Does the result line up with the inputs on the map? Compare alternatives, for example two buffer distances or two classification methods, and note what changes. Common problems include different CRSs between layers, invalid geometries, empty selections being used as input by accident, file names with spaces or special characters, and locked files that are open elsewhere. Read the error message, check these causes one by one, and keep notes of fixes.",
 ['A finished tool is not a checked result', 'Mismatched CRSs and invalid geometries cause many errors', 'Watch for active selections limiting tool inputs'],
 "A clip returns only 3 features instead of hundreds. The analyst notices that 3 features were still selected in the input layer; clearing the selection and rerunning gives the full result.",
 "Take one output from the previous lesson and check it three ways (count, measurement, visual overlay). Then run one alternative version and write three sentences comparing them.",
 ['Name two common causes of geoprocessing errors.', 'How can an active selection change a tool result?'])
L['Choose methods that answer a defined question'] = (
 ['Turn a broad aim into an answerable question', 'Match analysis methods to the question', 'State the data each method needs'],
 "Good analysis starts with a precise question: not 'look at flooding' but 'which health facilities in Chikwawa lie within 500 m of the Shire River and below 60 m elevation?'. From the question you can choose methods: proximity (buffer, near distance), overlay (intersect, union), suitability (weighted overlay of reclassified criteria), density or hot-spot analysis, network distance, or summarising values by zone. Each method needs particular data and assumptions; write these down before running anything, and keep the method as simple as the question allows.",
 ['A precise question points to the method', 'Simple methods are easier to check and explain', 'List the data and assumptions for each method'],
 "For 'Where should a new clinic go?', the analyst chooses a suitability analysis using distance to existing clinics, population density and distance to roads, each reclassified and weighted.",
 "Write one precise analysis question for your project. Propose a method, list the layers it needs, and state two assumptions the method makes.",
 ['Rewrite this aim as a precise question: "study access to schools".', 'Which method suits the question "which households are within 2 km of a borehole?"'])
L['Run relevant spatial analysis / mapping / dashboard operations'] = (
 ['Carry out the planned analysis step by step', 'Keep intermediate results organised', 'Produce a first result map or table'],
 "With the question and method agreed, run the analysis in a clear order and save intermediate outputs with meaningful names (01_buffer_roads, 02_clip_villages...). Check each step before moving on. Typical operations in {course} include buffers and overlays, reclassifying and combining rasters, summarising values within zones, calculating distances, or preparing layers for a web map or dashboard. Keep your process log up to date. At the end, create a first draft output, a map or summary table, that directly answers the question.",
 ['Number intermediate outputs in order', 'Check each step before the next', 'Finish with an output that answers the question'],
 "For a school access study, the analyst buffers schools by 3 km, intersects the buffer with population grid cells, sums the population inside and outside, and presents the result as a short table and map.",
 "Carry out the method you planned in the previous lesson in {tool}. Save numbered intermediate outputs, update your process log and produce a draft map or table answering your question.",
 ['Why number intermediate outputs?', 'What should the final output of an analysis do?'])
L['Validate outputs using checks, reference data or field knowledge'] = (
 ['Validate results against independent evidence', 'Use spot checks and reference data', 'Record what was checked and what was found'],
 "Validation tests whether results match reality. Compare a sample of results with independent sources: high-resolution imagery, official statistics, field visits, or the knowledge of people who live in the area. Spot-check a random sample of features rather than only the ones that look right. For classifications, an accuracy assessment compares mapped classes with reference points. Record what you checked, how many cases agreed and what you changed, because readers will trust a result more when they can see how it was tested.",
 ['Check a random sample, not just easy cases', 'Use sources independent of your inputs', 'Report what agreed and what did not'],
 "A mapped flood-prone area is shared with the district civil protection committee, whose members point out two villages that flooded in 2023 but were missed. The analyst reviews the elevation data and adjusts the threshold.",
 "Choose ten random features or locations from your result and check each against imagery or another source. Record agree / disagree and a short note for each, and summarise the agreement rate.",
 ['Why should validation use a random sample?', 'Give two sources you could use to validate a land-use map.'])
L['Explain uncertainty, assumptions, limitations and ethical implications'] = (
 ['Identify sources of uncertainty in your work', 'State assumptions and limitations honestly', 'Consider how results could affect people'],
 "All maps simplify reality. Uncertainty comes from data accuracy, resolution, age, classification choices and the method itself. Assumptions (for example 'people walk in straight lines to facilities') should be stated so readers can judge them. Limitations tell users what the result should not be used for. Ethics matters too: maps can label communities as 'high risk', expose vulnerable people or influence where money is spent. Explain uncertainty in plain language, avoid false precision (do not report areas to the square metre from 30 m data), and think about who could be harmed by misuse.",
 ['State assumptions so others can judge them', 'Avoid false precision', 'Consider who could be affected by the map'],
 "A report states: 'Flood extent is based on 30 m elevation data and a single 2019 event; small channels and recent embankments are not captured. Use for planning, not for individual property decisions.'",
 "Write a limitations paragraph (100 to 150 words) for your project result, covering data, method, assumptions and one ethical consideration.",
 ['What is false precision? Give an example.', 'Name one way a map could cause harm to a community.'])
L['Design a clear map, dashboard, chart or spatial output'] = (
 ['Plan an output for a specific audience', 'Choose the right map or chart type', 'Keep the design simple and focused'],
 "Start with the audience and the one message the output must deliver. A district council may need one clear map with a short headline; technical staff may need detailed tables. Choose the type: choropleth maps for rates by area (use rates, not raw counts), graduated symbols for counts at points, a reference map for locations, or a dashboard when users need to filter and explore. Remove anything that does not support the message: extra layers, heavy basemaps, decorative effects. Sketch the layout on paper before building it in {tool}.",
 ['One output, one main message', 'Map rates, not raw counts, on choropleths', 'Sketch the layout before building it'],
 "Instead of mapping the number of malaria cases per district, which mostly shows where people live, the analyst maps cases per 1,000 people, which shows where risk is highest.",
 "Write the audience and one-sentence message for your project output. Sketch the layout (title, map, legend, notes) and choose the map or chart type, explaining your choice.",
 ['Why should choropleth maps usually show rates rather than counts?', 'When is a dashboard more suitable than a printed map?'])
L['Apply hierarchy, legends, labels, colour and accessibility principles'] = (
 ['Build a clear visual hierarchy', 'Write useful legends and labels', 'Choose accessible colours'],
 "Visual hierarchy guides the eye: the most important layer should stand out through stronger colour, size or contrast, while background layers are lighter. Legends should use plain words ('Households per km²') rather than field names (pop_den2). Label only what helps the reader, avoid overlapping labels and keep type sizes readable. Use sequential colours (light to dark) for ordered data, diverging colours for values above and below a midpoint, and distinct hues for categories. About 1 in 12 men has a colour vision deficiency, so avoid relying on red against green and check contrast.",
 ['Important layers strong, background layers light', 'Plain-language legend titles', 'Avoid red–green-only colour schemes'],
 "A risk map using red and green is redesigned with a light yellow to dark purple scheme, the legend renamed from 'RISK_CL' to 'Flood risk (low to very high)', and village labels limited to the ten most affected.",
 "Improve the draft map from the previous lesson: set a clear hierarchy, rename legend entries, reduce labels to what matters and apply a colour-blind-safe scheme. Save before and after images.",
 ['Which colour scheme suits values that go from low to high?', 'Why should legend titles avoid field names?'])
L['Prepare layouts, export formats and concise technical explanations'] = (
 ['Complete a professional layout', 'Choose export settings for print and screen', 'Write a short technical note'],
 "A finished map needs a title that states the message, a legend, a scale bar, a north arrow where orientation matters, the data sources, the CRS, the author and the date. Export for the medium: PDF or high-resolution PNG (300 dpi) for print, PNG or JPG at screen resolution for slides and web, and vector PDF when editors need to adjust it. Add a short technical note (purpose, data, method, limitations) of 150 to 250 words, so a reader understands how the map was made.",
 ['Title, legend, scale, sources, CRS, author, date', '300 dpi for print', 'A short technical note travels with the map'],
 "An A4 map for a council meeting is exported as a 300 dpi PDF; a 1600-pixel PNG of the same layout goes into the presentation; both have the source line 'Data: OSM 2026, WorldPop 2020'.",
 "Finish your layout in {tool} with all required elements, export it as a print PDF and a screen PNG, and write a 150 to 250 word technical note.",
 ['List five elements every professional map layout should have.', 'What resolution is usually used for printed maps?'])
L['Package data, project files, methods and metadata for handover'] = (
 ['Prepare a complete handover package', 'Make the project work on another computer', 'Document methods and metadata'],
 "Projects outlive the person who made them. A handover package lets someone else open, understand and repeat your work: the project file with relative paths, all data layers (raw and final), outputs, the data inventory, the cleaning and process logs, metadata for final layers, and a short README explaining folders and steps. Many tools can package or consolidate a project automatically. Test the package by opening it on another computer or user account. Remove personal data that the receiver does not need.",
 ['Use relative paths so the project opens anywhere', 'Include a README and logs', 'Test the package on another computer'],
 "An NGO consultant hands over a zipped folder; the M&E officer opens it on her laptop, every layer loads, and the README explains how to update the map with next year's data.",
 "Package your project: organise folders, write a README, add metadata for final layers, zip it, then test it by unzipping in a new location and opening the project.",
 ['What are relative paths and why do they matter?', 'List four items a handover package should contain.'])
L['Define a realistic case study, audience and success criteria'] = (
 ['Choose a realistic capstone case', 'Define the audience and decision it supports', 'Set measurable success criteria'],
 "The capstone brings the whole course together in one realistic project. Choose a case that matters to a real user, such as a district office, NGO, company, research group or community, and is achievable with available data in the time given. Write a short brief: the problem, the audience, the decision your output will support, the study area, data sources and the deliverables. Define success criteria you can check, for example 'map shows all health facilities within 5 km of the planned road, with population served, validated against 20 points'.",
 ['Real user, real decision, achievable scope', 'Write a one-page brief', 'Success criteria must be checkable'],
 "A learner chooses: 'Identify schools in Zomba District exposed to flooding, for the District Education Office, to prioritise relocation of exam centres.'",
 "Write a one-page capstone brief for {course}: problem, audience, decision supported, study area, data, methods, deliverables, three success criteria and a short timeline.",
 ['What makes a success criterion checkable?', 'Why should a capstone have a defined audience?'])
L['Build an end-to-end workflow and maintain a reproducible project'] = (
 ['Run the full workflow from raw data to result', 'Keep the project reproducible', 'Manage time and versions'],
 "Now carry out your capstone from start to finish: gather data, clean it, analyse it, validate it and produce outputs. Reproducibility means that another person (or you later) could repeat the work and get the same result. Keep the folder structure, logs and naming from earlier modules; save versions at key stages (v1_analysis, v2_validated); where possible, use a model, script or saved tool history. Check progress against your success criteria weekly and cut scope early rather than rushing at the end.",
 ['Reuse the structure and logs from earlier modules', 'Save versions at milestones', 'Check progress against success criteria'],
 "Halfway through, a learner realises the population data is from 2008. She records the issue, switches to a 2020 population grid, reruns the saved model in minutes and notes the change in her log.",
 "Complete the main workflow of your capstone in {tool}. Submit a progress note with your folder structure, process log so far and a screenshot of an interim result.",
 ['What does it mean for a project to be reproducible?', 'Why save versions at milestones?'])
L['Present results, recommendations, limitations and evidence'] = (
 ['Structure a clear presentation of results', 'Make recommendations the audience can act on', 'Support claims with evidence'],
 "Present for the decision-maker, not for other GIS experts. A simple structure works: the question, the key finding (one sentence), the map or chart that shows it, what it means, what you recommend and who should act, and the limitations. Each recommendation should be specific and feasible ('Relocate exam centres at the 6 schools within the 1-in-20-year flood zone before the 2027 rainy season'). Show evidence for claims: validation results, data sources, and numbers rather than vague words. Practise answering likely questions.",
 ['Lead with the key finding', 'Specific, feasible recommendations with an owner', 'Back claims with numbers and sources'],
 "Instead of 'many schools are at risk', a learner says '14 of 92 schools (15%) lie in the mapped flood zone; 6 hosted exam centres in 2025.'",
 "Prepare 5 to 8 slides or a 5-minute narrated walkthrough presenting your capstone: question, finding, map, recommendations, limitations and evidence.",
 ['Rewrite as a specific recommendation: "improve road access".', 'Why lead with the key finding rather than the method?'])
L['Submit portfolio-ready deliverables and reflect on improvement'] = (
 ['Prepare final files to a professional standard', 'Present the work as a portfolio piece', 'Reflect on your learning'],
 "Before submitting, check everything against the brief and the rubric: required files, file names, export quality, spelling, sources and limitations. A portfolio version presents the project to future employers or clients in one page or slide: the problem, your role, the methods and tools ({tool}), one strong visual and the result. Remove confidential data. Finally, reflect: what worked, what you would do differently, and what you will learn next. Reflection turns a project into lasting skill.",
 ['Check against the brief and rubric before submitting', 'A one-page portfolio case study', 'Remove confidential data'],
 "A learner's portfolio page shows one clear map, three bullet points on methods, one line on impact ('used by the DEO to plan 2027 exam centres') and a link to the full report.",
 "Submit your capstone files, a one-page portfolio case study and a 200 to 300 word reflection on what you learned and what you will improve.",
 ['What should a one-page portfolio case study include?', 'Why remove confidential data before adding work to a portfolio?'])

Q = {}
Q[1] = [
 ('single', 'Which data model is best for continuous surfaces such as elevation or rainfall?', ['Raster', 'Point vector', 'Line vector', 'Attribute table'], 0, 'Rasters store a value for every cell, which suits continuous surfaces.'),
 ('single', 'Which coordinate reference system uses metres and is commonly used for analysis in most of Malawi?', ['WGS 84 / UTM zone 36S (EPSG:32736)', 'WGS 84 geographic (EPSG:4326)', 'Web Mercator for all measurements', 'Any CRS, units do not matter'], 0, 'UTM 36S is a projected CRS in metres covering most of Malawi.'),
 ('tf', 'Buffering a layer stored in latitude and longitude by 5 will create a 5 km zone.', False, 'In a geographic CRS the unit is degrees, so 5 means 5 degrees. Reproject to a metric CRS first.'),
 ('multi', 'Which of these are dimensions of data quality? (choose all that apply)', ['Positional accuracy', 'Completeness', 'Currency (how up to date)', 'File size'], [0, 1, 2], 'Accuracy, completeness and currency describe quality; file size does not.'),
 ('single', 'A survey contains household GPS points with names. What is the safest way to publish the results?', ['Aggregate to village counts and remove names', 'Publish all points with names', 'Publish points without a legend', 'Email the full file to everyone'], 0, 'Aggregating and removing identifiers protects personal data.'),
]
Q[2] = [
 ('single', 'Which files must stay together for a shapefile to work?', ['.shp, .shx and .dbf (and .prj for the CRS)', 'Only the .shp file', '.shp and .pdf', '.csv and .txt'], 0, 'A shapefile is a set of files; .shp, .shx and .dbf are required and .prj stores the CRS.'),
 ('tf', 'A value of 0 is the best way to record a missing population figure.', False, 'Zero is a real value. Missing data should be left empty (null) so it is not counted as 0.'),
 ('single', 'Which source provides free, community-mapped roads and buildings?', ['OpenStreetMap', 'A paid satellite tasking service', 'A personal phone gallery', 'The project log'], 0, 'OpenStreetMap is an open, community-mapped database under the ODbL licence.'),
 ('multi', 'Which checks are useful when first inspecting a raster? (choose all that apply)', ['Cell size', 'Extent', 'No-data value', 'Font size of labels'], [0, 1, 2], 'Cell size, extent and no-data value describe a raster; label fonts do not.'),
 ('single', 'What is the main purpose of a data log?', ['To record each file, its source, date, CRS and changes made', 'To store passwords', 'To make the map look better', 'To replace metadata with nothing'], 0, 'A data log makes work traceable and repeatable.'),
]
Q[3] = [
 ('single', 'What does snapping do while digitising?', ['Connects new vertices exactly to existing ones, avoiding gaps and overlaps', 'Takes a screenshot', 'Changes the CRS', 'Deletes features'], 0, 'Snapping makes edges meet exactly, preventing slivers and gaps.'),
 ('tf', 'For a table join to work, the key fields must contain matching values of a compatible type.', True, 'Joins match records using identical keys, so values and types must match.'),
 ('single', 'A clip returns only 3 features when hundreds were expected. What is a likely cause?', ['Some features were still selected in the input layer', 'The map was zoomed in', 'The legend was too long', 'The layout had no title'], 0, 'Many tools only use selected features when a selection is active.'),
 ('single', 'Which tool merges neighbouring polygons that share the same attribute value?', ['Dissolve', 'Buffer', 'Georeference', 'Export'], 0, 'Dissolve combines features based on a shared attribute.'),
 ('multi', 'What should be recorded in a process log for each tool run? (choose all that apply)', ['Tool name', 'Inputs and parameters', 'Output name', 'The colour of the toolbar'], [0, 1, 2], 'Tool, inputs, parameters and outputs make results reproducible.'),
]
Q[4] = [
 ('single', 'Which is the most precise analysis question?', ['Which health facilities in Chikwawa are within 500 m of the Shire River?', 'Look at flooding in the south', 'Study health', 'Make a nice map'], 0, 'A precise question names the features, place and criterion.'),
 ('tf', 'If a tool runs without an error, its result can be considered correct.', False, 'A tool can run successfully with wrong inputs or parameters; outputs must still be checked.'),
 ('single', 'Why should validation use a random sample of results?', ['To avoid only checking the cases that look right', 'Because random samples are always smaller', 'To make the map more colourful', 'It is not necessary'], 0, 'Random sampling gives an unbiased picture of accuracy.'),
 ('single', 'Reporting a flood area as 12,345.67 m² from 30 m elevation data is an example of:', ['False precision', 'Good practice', 'Metadata', 'Georeferencing'], 0, 'The data cannot support that level of detail.'),
 ('multi', 'Which are good sources for validating a land-use map? (choose all that apply)', ['High-resolution imagery', 'Field visits', 'Local knowledge from residents', 'The same input data used to make the map'], [0, 1, 2], 'Validation needs evidence independent of the inputs.'),
]
Q[5] = [
 ('single', 'A choropleth map of disease by district should usually show:', ['Rates, e.g. cases per 1,000 people', 'Raw case counts', 'Random colours', 'Only district names'], 0, 'Raw counts mostly reflect population size; rates show risk.'),
 ('single', 'Which colour scheme suits data ordered from low to high?', ['Sequential (light to dark)', 'Random categorical hues', 'Red and green only', 'Black only'], 0, 'Sequential schemes show order.'),
 ('tf', 'About 1 in 12 men has a colour vision deficiency, so red–green-only schemes should be avoided.', True, 'Colour-blind-safe palettes keep maps readable for everyone.'),
 ('multi', 'Which elements should a professional map layout include? (choose all that apply)', ['Title stating the message', 'Legend', 'Data sources and date', 'Scale bar'], [0, 1, 2, 3], 'All four help readers understand and trust the map.'),
 ('single', 'Why use relative paths in a project file you hand over?', ['So the project opens correctly on another computer or folder', 'To reduce map colours', 'To hide the data', 'To change the CRS'], 0, 'Relative paths keep links working when the folder moves.'),
]
Q[6] = [
 ('single', 'Which is a checkable success criterion for a capstone?', ['All schools within the flood zone are mapped and validated against 20 field points', 'The map looks good', 'The project is interesting', 'I learn a lot'], 0, 'A checkable criterion can be tested as met or not met.'),
 ('tf', 'A reproducible project is one that another person could repeat and get the same results.', True, 'Logs, structure and saved models make this possible.'),
 ('single', 'What should a presentation to decision-makers lead with?', ['The key finding', 'Every tool you used', 'The software version', 'Your folder structure'], 0, 'Decision-makers need the finding and its meaning first.'),
 ('single', 'Which recommendation is most actionable?', ['Relocate exam centres at the 6 schools in the flood zone before the 2027 rainy season', 'Improve things', 'Do more research someday', 'Be careful about floods'], 0, 'Specific, timed and assigned recommendations can be acted on.'),
 ('multi', 'What belongs in a one-page portfolio case study? (choose all that apply)', ['The problem', 'Your methods and tools', 'One strong visual and the result', 'Confidential client data'], [0, 1, 2], 'Never include confidential data in a portfolio.'),
]
EXAM = Q[1][:3] + Q[2][:2] + Q[3][:3] + Q[4][:2] + Q[5][:3] + Q[6][:2] + [
 ('essay', 'Scenario: The District Council asks you to identify villages that would lose road access during floods, using available open data and {tool}. Describe your workflow from data to recommendation: the question, data sources, CRS, main processing steps, how you would validate the result, the output you would produce, and two limitations.', 'Marked by the instructor. Look for: a precise question; suitable data sources; a projected CRS; logical steps (e.g. flood extent, road network, intersect, villages cut off); validation with independent evidence; a clear output for the council; honest limitations.'),
]
