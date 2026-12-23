# Remote sensing & earth observation family (6 courses)
L = {}
L['Remote sensing workflow, applications and limitations'] = (
 ['Describe what remote sensing is and how it is used', 'Outline a typical image-analysis workflow', 'Recognise what satellites cannot tell you'],
 "Remote sensing collects information about the earth without touching it, mostly from satellites that measure reflected sunlight or emitted energy. It is used for crop and vegetation monitoring, land-cover mapping, flood and drought assessment, deforestation tracking and urban growth. A typical workflow in {course} is: define the question and area, choose imagery and dates, preprocess (clouds, clipping, compositing), derive indices or features, classify or measure change, validate, and communicate. Limitations matter: clouds hide the ground in the rainy season, pixels may be larger than the features of interest, and the satellite sees the surface, not land ownership or use.",
 ['Satellites measure reflected or emitted energy', 'The workflow runs from question to validated result', 'Clouds, resolution and revisit time limit what you can see'],
 "To map cropland loss around Lake Chilwa, an analyst uses Sentinel-2 dry-season images from 2018 and 2025, because rainy-season scenes are often cloudy.",
 "Write a short description (100 words) of a problem in Malawi that remote sensing could help with. State which imagery and dates you would need and one limitation.",
 ['Why are dry-season images often preferred in Malawi?', 'Name two things remote sensing cannot tell you directly.'])
L['Sensors, bands, spectral signatures and spatial/temporal resolution'] = (
 ['Explain spectral bands and signatures', 'Compare spatial, spectral and temporal resolution', 'Choose a sensor for a task'],
 "Sensors record energy in bands: ranges of wavelength such as blue, green, red, near-infrared (NIR) and shortwave-infrared (SWIR). Different surfaces reflect bands differently, creating a spectral signature: healthy vegetation reflects strongly in NIR and absorbs red; water absorbs NIR; bare soil rises steadily from visible to SWIR. Spatial resolution is pixel size (Sentinel-2: 10 to 20 m; Landsat: 30 m); temporal resolution is how often the satellite revisits (Sentinel-2: about every 5 days; Landsat 8 and 9 together: about 8 days); spectral resolution is the number and width of bands. Pick the sensor whose resolutions match the size and speed of what you are studying.",
 ['Vegetation: high NIR, low red', 'Water absorbs near-infrared', 'Match pixel size and revisit time to the task'],
 "Field plots in Dedza are often 20 to 50 m wide, so Sentinel-2 at 10 m is chosen over 30 m Landsat for crop mapping.",
 "Compare Sentinel-2 and Landsat 8/9 in a small table: spatial resolution, revisit time, key bands and archive length. Recommend one for a task of your choice.",
 ['Which band shows the strongest reflection from healthy vegetation?', 'What is temporal resolution?'])
L['Satellite products, acquisition dates, cloud and data-quality factors'] = (
 ['Understand processing levels of satellite products', 'Choose suitable acquisition dates', 'Identify clouds, shadows and other quality issues'],
 "Satellite data comes at different processing levels. Top-of-atmosphere (TOA) reflectance still includes atmospheric effects; surface reflectance (for example Sentinel-2 Level-2A or Landsat Collection 2 Level-2) has been corrected and is usually best for analysis and comparison over time. Dates matter: compare the same season across years to avoid confusing seasonal change with real change. Each scene has quality information: cloud percentage, cloud and shadow masks (such as the Sentinel-2 SCL band or Landsat QA_PIXEL), and sometimes haze or sensor problems. Always inspect scenes visually as well as by their metadata.",
 ['Use surface reflectance products for most analysis', 'Compare the same season across years', 'Use quality bands to mask clouds and shadows'],
 "Comparing a March 2018 image (green, rainy season) with an August 2024 image (dry) would wrongly suggest massive vegetation loss. Using August for both years gives a fair comparison.",
 "Search for imagery of your study area for two years. List candidate scenes with date, cloud cover and processing level, and justify which two you would compare.",
 ['Why is surface reflectance preferred for change analysis?', 'What can go wrong when comparing images from different seasons?'])
L['Study area, research question and reference data planning'] = (
 ['Define a study area and a precise question', 'Plan the reference data you need', 'Think about scale and boundaries'],
 "A clear question and study area keep remote sensing projects manageable: for example 'How much forest cover was lost in Mulanje District between 2016 and 2025?'. Define the boundary (district, catchment, buffer around a reserve) and get it as a vector file. Plan reference data early: points or polygons of known land cover for training and testing a classification, from field visits, high-resolution imagery or existing maps. Reference data should cover all classes, be spread across the area and be from the same period as the imagery. Decide the minimum mapping unit, the smallest feature you care about.",
 ['A precise question with dates and place', 'Get the boundary as a vector file', 'Plan reference data for all classes and dates'],
 "For a cropland map of Kasungu, the analyst plans 300 reference points: 150 from a field campaign and 150 from high-resolution imagery, covering cropland, grassland, forest, water and built-up.",
 "Write your project question, define and draw (or download) the study area boundary, and write a reference data plan: classes, number of points per class, source and timing.",
 ['Why should reference data match the date of the imagery?', 'What is a minimum mapping unit?'])
L['Find appropriate Landsat, Sentinel or other imagery collections'] = (
 ['Search image collections in {tool}', 'Identify collection names and their contents', 'Choose a collection for your task'],
 "Image archives are organised as collections. In Google Earth Engine, examples are COPERNICUS/S2_SR_HARMONIZED (Sentinel-2 surface reflectance) and LANDSAT/LC08/C02/T1_L2 (Landsat 8 surface reflectance); in other portals such as Copernicus Browser or USGS EarthExplorer you search by area and date. Read each collection's description: band names, scale factors, resolution, dates covered and quality bands. Landsat offers a long archive since the 1980s, useful for long-term change; Sentinel-2 offers finer detail since 2015. Other datasets, such as CHIRPS rainfall or SRTM elevation, can add context.",
 ['Collections group images from one sensor and product level', 'Read band names, scale factors and dates', 'Landsat for long records, Sentinel-2 for detail'],
 "To study vegetation trends since 2000, an analyst combines Landsat 7, 8 and 9 surface reflectance collections, harmonising band names between them.",
 "In {tool}, find one Sentinel-2 and one Landsat collection covering your study area. Record the collection ID or product name, band names, resolution, scale factor and date range.",
 ['Why might Landsat be preferred for studying change since 1990?', 'What is a scale factor?'])
L['Filter by date, location, cloud conditions and product metadata'] = (
 ['Filter collections by area and date', 'Use cloud metadata to select scenes', 'Check how many images remain'],
 "Collections contain thousands of images, so filter them. Filter by location (images that intersect your boundary), by date (a season or range of years) and by metadata such as cloud cover percentage. In Earth Engine this is done with filterBounds, filterDate and filter on a property like CLOUDY_PIXEL_PERCENTAGE. After filtering, print the number of images and their dates to check you have enough. Too strict a cloud filter in the rainy season may leave none; a looser filter plus pixel-level cloud masking often works better.",
 ['Filter by bounds, date and metadata', 'Always count what remains', 'Combine scene filters with pixel masking'],
 "Filtering Sentinel-2 over Zomba for January to March 2025 with cloud cover below 10% leaves 2 images; raising the limit to 40% and masking clouds per pixel leaves 14 usable images.",
 "Filter a collection for your study area and season in {tool}. Report the number of images with three different cloud limits and choose one, explaining why.",
 ['Why can a very strict cloud filter be a problem in the rainy season?', 'What does filterBounds do?'])
L['Clip, composite, mask and harmonise imagery as appropriate'] = (
 ['Mask clouds and shadows at pixel level', 'Create a composite from many images', 'Clip and harmonise data for analysis'],
 "Preprocessing makes images comparable and clean. Cloud masking removes cloudy and shadowed pixels using a quality band. Compositing combines many masked images into one, for example by taking the median value of each pixel over a season, which removes leftover clouds and noise. Clipping limits the result to your study area. When combining sensors (Landsat 7, 8 and 9) or dates, harmonise band names and apply scale factors so values are in the same units. Keep the preprocessing identical for every date you plan to compare.",
 ['Mask first, then composite', 'Median composites reduce cloud and noise', 'Apply identical preprocessing to every date'],
 "An analyst builds dry-season median composites for 2016 and 2025 using the same cloud mask, scale factor and months, then clips both to the district boundary.",
 "Create a cloud-masked median composite of your study area for one season in {tool}, clip it and display it as true colour. Save a screenshot and your code or steps.",
 ['Why use a median composite instead of a single image?', 'Why must preprocessing be identical for images you compare?'])
L['Document preprocessing choices and sources'] = (
 ['Record every preprocessing decision', 'Cite data sources correctly', 'Make your workflow repeatable'],
 "Preprocessing choices strongly affect results, so record them: collection IDs, dates, cloud limits, masking method, composite method, scale factors, projection and study area source. In script-based tools, comments and clear variable names do much of this; keep a dated copy or link of the script. Cite data as the providers request, for example 'Contains modified Copernicus Sentinel data [2025]' and 'Landsat data courtesy of the U.S. Geological Survey'. A short methods paragraph and a preprocessing table make your work repeatable and credible.",
 ['A preprocessing table lists every choice', 'Comment code and save versions', 'Use the providers’ required credit lines'],
 "A report includes a table: Sentinel-2 SR harmonized; 1 Jun to 30 Sep 2025; scene cloud < 40%; SCL mask classes 3, 8, 9, 10; median composite; EPSG:32736; Mulanje District boundary (HDX 2023).",
 "Write a preprocessing table and a 100 to 150 word methods paragraph for the composite you made, including the correct data credit lines.",
 ['What credit line is used for Sentinel data?', 'Name four preprocessing choices that should be recorded.'])
L['Band combinations and image interpretation'] = (
 ['Display true- and false-colour composites', 'Interpret common features on an image', 'Use the elements of image interpretation'],
 "Displaying different bands as red, green and blue reveals different features. True colour (red, green, blue) looks natural. False colour near-infrared (NIR, red, green) shows healthy vegetation as bright red, making crops and forests stand out. A SWIR combination (SWIR, NIR, red) helps separate burned areas, bare soil and moisture. Interpreters use tone and colour, texture, shape, size, pattern, shadow and association (for example, straight lines suggest roads or field boundaries). Learn to interpret before you classify; it helps you catch errors later.",
 ['NIR false colour shows vegetation as red', 'SWIR combinations help with burns and moisture', 'Use shape, texture and pattern, not colour alone'],
 "In a NIR false-colour composite of the Shire valley, irrigated sugarcane appears as bright red rectangles while dry grassland looks pale brown.",
 "Display your composite in true colour, NIR false colour and one SWIR combination in {tool}. Identify and label five features, explaining which combination helped most.",
 ['How does healthy vegetation appear in a NIR false-colour composite?', 'Name three elements of image interpretation besides colour.'])
L['Calculate and interpret NDVI and relevant indices'] = (
 ['Calculate NDVI from red and NIR bands', 'Interpret NDVI values', 'Know other common indices'],
 "The Normalised Difference Vegetation Index is NDVI = (NIR − Red) / (NIR + Red). Values range from −1 to +1: water is usually negative, bare soil and built-up areas are near 0 to 0.2, sparse vegetation about 0.2 to 0.5, and dense healthy vegetation above about 0.6. For Sentinel-2, NIR is band B8 and red is B4; for Landsat 8/9, NIR is B5 and red is B4. Other indices answer other questions: NDWI for water, NBR for burned areas, NDBI for built-up land, and EVI where vegetation is very dense. Index values guide interpretation but thresholds vary by place and season.",
 ['NDVI = (NIR − Red) / (NIR + Red)', 'Higher NDVI means more green vegetation', 'Choose the index that matches the question'],
 "Mean NDVI of a forest reserve falls from 0.71 in 2016 to 0.58 in 2025 in the same season, prompting a closer look at clearing along its edge.",
 "Calculate NDVI for your composite in {tool}, display it with a suitable colour ramp and report the mean NDVI for two contrasting areas (for example forest and farmland).",
 ['Write the NDVI formula.', 'Roughly what NDVI value would you expect over open water?'])
L['Prepare predictor features, training samples or time-series inputs'] = (
 ['Choose input features for classification', 'Collect good training samples', 'Prepare time series for monitoring'],
 "Classification algorithms learn from features (predictors) and labelled samples. Features can include original bands, indices such as NDVI, elevation and slope, and statistics from several dates in a season. Training samples should be representative: spread across the whole area, covering every class and its variations (for example both young and mature maize), and not clustered in one corner. Keep a separate set for testing accuracy. For monitoring tasks, prepare a time series: one value per date or month, with clouds masked, so trends and seasonal patterns can be analysed.",
 ['Combine bands, indices and terrain as predictors', 'Training samples: representative and well spread', 'Keep testing samples separate'],
 "For a land-cover map, an analyst uses 10 bands, NDVI, NDWI and elevation, with 80 training polygons per class collected across all five TAs of the district.",
 "Choose the predictor features for your classification or monitoring task and collect training samples (at least 20 per class) in {tool}. Record the classes and sample counts.",
 ['Why should training samples be spread across the whole area?', 'Why are testing samples kept separate from training samples?'])
L['Understand index limitations and seasonal effects'] = (
 ['Recognise the limits of spectral indices', 'Account for seasonal and weather effects', 'Avoid over-interpreting change'],
 "Indices simplify reality. NDVI saturates over dense vegetation, is affected by soil brightness where vegetation is sparse, and cannot tell maize from grassland on its own. Values change with the season, with rainfall in the weeks before the image, with the sensor and with atmospheric correction. A drop in NDVI may mean harvest, drought, fire or deforestation. Compare like with like (same season and sensor), look at the image itself, use rainfall data such as CHIRPS for context, and confirm important changes with higher-resolution imagery or field checks.",
 ['NDVI saturates over dense vegetation', 'Season and rainfall change index values', 'Confirm important changes with other evidence'],
 "An NDVI drop between June 2023 and June 2024 matches a drought year in CHIRPS rainfall data, so it is reported as drought stress rather than land-cover loss.",
 "Plot or list NDVI for one location across at least six dates in a year in {tool}. Describe the seasonal pattern and explain how it would affect a change study.",
 ['Give three possible causes of a drop in NDVI.', 'What does it mean that NDVI saturates?'])
L['Choose a suitable classification or monitoring method'] = (
 ['Compare supervised and unsupervised classification', 'Know when to use Random Forest and other classifiers', 'Choose methods for change and trend monitoring'],
 "Unsupervised classification (such as k-means) groups pixels by similarity without training data; you then label the groups. Supervised classification learns from labelled samples; Random Forest is popular because it handles many predictors, is fairly robust and reports variable importance. Other options include support vector machines and simple thresholds on an index. For monitoring, methods include comparing classified maps from two dates (post-classification comparison), differencing an index between dates, or analysing trends in a time series. Choose by your question, the reference data available and the accuracy needed.",
 ['Supervised needs labelled samples; unsupervised does not', 'Random Forest handles many predictors well', 'Change can be mapped by comparing maps, differencing indices or trends'],
 "With 400 field points available, an analyst chooses Random Forest with 100 trees for land-cover mapping, then uses post-classification comparison for 2016 to 2025 change.",
 "Choose a method for your project question and write a short justification (100 words) comparing it with one alternative.",
 ['What is the main difference between supervised and unsupervised classification?', 'Name two approaches to mapping change between dates.'])
L['Build training data and run a defensible analysis'] = (
 ['Run a classification or monitoring analysis', 'Tune key settings sensibly', 'Keep the analysis defensible and documented'],
 "Run the analysis with the features and samples prepared earlier. For Random Forest, start with about 100 trees and the default settings, train on the training set only, and classify the image. Check the result visually against the imagery before computing accuracy. If classes are confused (for example built-up and bare soil), add better samples or features rather than adjusting settings at random. A defensible analysis is one where every choice can be explained: why these classes, features, samples and settings. Save the script or model and the outputs with dates.",
 ['Train only on training samples', 'Fix confusion with better data, not random tuning', 'Be able to explain every choice'],
 "Built-up and bare soil are confused in the first map. Adding an NDBI feature and 30 more built-up samples from town centres reduces the confusion visibly.",
 "Run your classification or monitoring analysis in {tool}. Export the map, describe two problems you see, and record one improvement you made.",
 ['What makes an analysis defensible?', 'How should you respond when two classes are confused?'])
L['Compare dates or classes using consistent methods'] = (
 ['Compare results between dates fairly', 'Build a change matrix', 'Calculate areas of change'],
 "Fair comparison needs consistency: the same sensor type, season, preprocessing, classes, features and method for each date. For classified maps, a change (transition) matrix shows how many hectares moved from each class to every other class, for example forest to cropland. Calculate areas in a projected CRS with known pixel size (a 10 m Sentinel-2 pixel is 0.01 ha). For index-based change, difference the index between dates and choose thresholds carefully, ideally with reference data. Small apparent changes may be noise; report them with caution.",
 ['Same season, sensor, method and classes for every date', 'A change matrix shows from-to transitions', 'A 10 m pixel equals 0.01 ha'],
 "The change matrix shows 2,340 ha moved from forest to cropland and 410 ha from cropland to built-up between 2016 and 2025.",
 "Produce maps for two dates (or an index difference) with consistent methods in {tool}. Calculate areas per class for each date and a simple change table.",
 ['What is the area of one 30 m Landsat pixel in hectares?', 'What does a change matrix show?'])
L['Assess error, accuracy, uncertainty and change detection limitations'] = (
 ['Understand sources of error', 'Know accuracy measures', 'Report limitations of change detection'],
 "Every map contains errors from mixed pixels, poor samples, cloud remnants, misregistration and class definitions. Accuracy measures quantify them: overall accuracy (share of test samples correctly classified), producer's accuracy (how much of a real class was mapped correctly, related to omission error), user's accuracy (how reliable a mapped class is, related to commission error), and sometimes the kappa coefficient or F1 score. In change detection, errors of each date combine, so change maps are usually less accurate than single-date maps. Report area estimates with their uncertainty where possible.",
 ["Producer's accuracy relates to omission errors", "User's accuracy relates to commission errors", 'Change maps combine the errors of both dates'],
 "Two maps that are each 85% accurate can produce a change map with much lower accuracy, so the analyst reports 'about 2,300 ha of forest loss, with considerable uncertainty' rather than an exact figure.",
 "List the possible error sources in your analysis and explain how each could affect your result. Plan how you will assess accuracy in the next module.",
 ["What does user's accuracy tell a map user?", 'Why are change maps often less accurate than single-date maps?'])
L['Use reference samples, confusion matrix or appropriate validation'] = (
 ['Validate a map with independent test samples', 'Build and read a confusion matrix', 'Calculate overall, producer’s and user’s accuracy'],
 "Use the test samples kept aside earlier, never the training samples. Classify them and compare to their true labels in a confusion (error) matrix: rows usually show mapped classes and columns reference classes (state which convention you use). The diagonal holds correct cases. Overall accuracy = correct / total. User's accuracy for a class = correct / row total; producer's accuracy = correct / column total. Look at the off-diagonal cells to see which classes are confused, and use this to improve the map or to explain its limits.",
 ['Validate with independent test samples', 'Diagonal cells are correct classifications', 'Off-diagonal cells reveal confused classes'],
 "Of 200 test points, 172 are correct, giving 86% overall accuracy. Cropland has 92% producer's accuracy but grassland only 70%, because grassland is often mapped as cropland.",
 "Build a confusion matrix for your map in {tool} with your test samples. Calculate overall, producer's and user's accuracy and comment on the main confusion.",
 ['Overall accuracy is 172 correct out of 200. What is it as a percentage?', 'Why must training samples not be used for validation?'])
L['Interpret results in environmental or land-management context'] = (
 ['Explain what results mean on the ground', 'Link findings to drivers and impacts', 'Involve local knowledge'],
 "Numbers become useful when linked to the real context. Ask what drives the patterns you see: population growth, charcoal production, farming expansion, drought, policy or infrastructure. Consider impacts: soil erosion, water supply, biodiversity, livelihoods and disaster risk. Compare with other evidence such as reports, rainfall records and conversations with extension officers or community members. Distinguish what the data shows (land cover changed) from what you infer (why it changed), and be careful with blame: communities may have few alternatives.",
 ['Link patterns to drivers and impacts', 'Separate observation from inference', 'Cross-check with local and published evidence'],
 "Forest loss is concentrated within 3 km of the main road and near charcoal routes; forestry officers confirm increased charcoal production, so the report links the pattern to access rather than to farming alone.",
 "Write a 200 to 300 word interpretation of your results, linking them to likely drivers and impacts and citing at least one other source of evidence.",
 ['What is the difference between an observation and an inference?', 'Name two possible drivers of forest loss in Malawi.'])
L['Create clear maps, charts and reproducible outputs'] = (
 ['Present remote sensing results clearly', 'Use charts for trends and areas', 'Export reproducible outputs'],
 "Good outputs combine a map, a chart and a short explanation. Maps of classified land cover use intuitive colours (green for forest, yellow for cropland, blue for water, red or grey for built-up) and a clear legend; change maps highlight only the changes of interest. Charts show area by class over time or NDVI trends; label axes and units. Include imagery dates, sensor, accuracy and data credits on the output. Export maps at suitable resolution and save the script, parameters and output files together so the result can be reproduced.",
 ['Intuitive land-cover colours and clear legends', 'Charts for trends, with labelled axes and units', 'State dates, sensor and accuracy on outputs'],
 "A one-page output shows the 2016 and 2025 maps side by side, a bar chart of hectares per class, overall accuracy (86%) and the credit 'Contains modified Copernicus Sentinel data'.",
 "Produce a final map and one chart from your analysis in {tool}, with dates, sensor, accuracy and credits. Export them and save the script or steps with the outputs.",
 ['Which details about the data should appear on a remote sensing map?', 'What type of chart suits area per class over time?'])
L['Describe assumptions, limitations, data gaps and responsible use'] = (
 ['State assumptions behind your analysis', 'Report limitations and gaps honestly', 'Guide responsible use of results'],
 "Remote sensing results rest on assumptions: that the reference data is correct, that classes are separable spectrally, that the chosen season represents the year, that clouds have been removed. Limitations include pixel size versus feature size, remaining errors, and missing dates. Data gaps (for example no cloud-free images in some years) should be stated, not hidden. Responsible use means telling users what the results can and cannot support. A map that is fine for district planning may not be suitable for deciding individual land disputes or enforcement against particular people.",
 ['List assumptions explicitly', 'State gaps instead of hiding them', 'Say what the results should not be used for'],
 "The report notes: 'Suitable for district-level trend reporting; not for parcel-level enforcement. Accuracy 86%; small plots under 0.1 ha are not reliably detected.'",
 "Write an assumptions and limitations section (150 to 200 words) for your analysis, including a statement of appropriate and inappropriate uses.",
 ['Give one example of an assumption in a land-cover classification.', 'Why might a district-level map be unsuitable for individual land disputes?'])
L['Frame a practical earth-observation question'] = (
 ['Frame a realistic capstone question', 'Identify the user and decision', 'Check feasibility with available imagery'],
 "Your capstone should answer a practical question someone needs answered, for example for a district council, a conservation project, a research group or an agricultural programme. Frame it precisely, with place, time period and measurable outcome: 'How much cropland in Balaka District was affected by the 2024 drought, compared with 2022?'. Check feasibility: Are there cloud-free images for the dates? Is the resolution suitable? Is there reference data? Can it be done in the time? Write a short brief with question, user, data, method, outputs and success criteria.",
 ['Place, period and measurable outcome', 'Name the user and the decision', 'Confirm imagery and reference data exist'],
 "A learner proposes: 'Map and quantify burned area in Kasungu National Park for the 2024 fire season using Sentinel-2 NBR, for the park management team.'",
 "Write a one-page capstone brief for {course}: question, user, study area, period, data, method, outputs, success criteria and timeline.",
 ['Rewrite as a precise question: "study drought".', 'Name two feasibility checks for an earth-observation project.'])
L['Complete data-to-result workflow and maintain script/project'] = (
 ['Run the full capstone workflow', 'Keep the script or project organised', 'Track versions and decisions'],
 "Carry out your workflow end to end: data selection, preprocessing, features, analysis, validation and outputs. Keep the script or project tidy: sections with comments, clear variable names, parameters gathered at the top (dates, cloud limit, study area), and saved versions at milestones. Record decisions and their reasons in a log. Check your progress against the success criteria and simplify if time runs short; a smaller, well-validated result is better than a large, untested one.",
 ['Parameters at the top, comments throughout', 'Save versions at milestones', 'A smaller validated result beats a large untested one'],
 "A learner moves dates and cloud limits to the top of her Earth Engine script, so she can rerun the whole workflow for a second year by changing two lines.",
 "Complete the main workflow of your capstone in {tool} and submit a progress note with your script or project structure and an interim result.",
 ['Why gather parameters at the top of a script?', 'What should you do if time is running short?'])
L['Present findings with map, methods, evidence and recommendations'] = (
 ['Structure a short presentation of findings', 'Show evidence and accuracy', 'Make practical recommendations'],
 "Present to your user, not to remote sensing experts. Start with the key finding in one sentence, then show the map and one chart, explain briefly how it was made (data, method, accuracy), and finish with recommendations and limitations. Recommendations should be specific: who should do what, where and by when. Back each claim with numbers and evidence. Anticipate questions: 'How accurate is this?', 'Why these dates?', 'Can we use it for X?'.",
 ['Key finding first', 'Short methods with accuracy', 'Specific recommendations with an owner'],
 "'Burned area in Kasungu National Park doubled from 2022 to 2024 (about 18,000 ha to 37,000 ha; accuracy 88%). We recommend early-season controlled burning along the eastern boundary, led by park staff.'",
 "Prepare 5 to 8 slides or a 5-minute narrated walkthrough presenting your capstone findings, methods, accuracy, recommendations and limitations.",
 ['Why should a presentation start with the key finding?', 'What makes a recommendation specific?'])
L['Submit reproducible files, report and learning reflection'] = (
 ['Prepare a reproducible submission', 'Write a clear report', 'Reflect on your learning'],
 "Submit everything someone would need to understand and repeat your work: the script or project, input sources and dates, outputs (maps, rasters, tables), the accuracy assessment, and a report of 1,000 to 1,500 words (question, data, methods, results, validation, interpretation, limitations, recommendations). Check file names, credits and that links work. Finish with a reflection: what you learned, what was difficult, what you would do differently, and what you want to learn next.",
 ['Script, sources, outputs and accuracy together', 'A structured 1,000 to 1,500 word report', 'Reflect honestly on your learning'],
 "A learner shares the Earth Engine script link, exported GeoTIFFs, the confusion matrix spreadsheet and a PDF report, all named with a consistent pattern.",
 "Submit your capstone files, report and a 200 to 300 word learning reflection.",
 ['List four items a reproducible submission should include.', 'Why include an accuracy assessment in the final report?'])

Q = {}
Q[1] = [
 ('single', 'Healthy green vegetation reflects most strongly in which band?', ['Near-infrared', 'Blue', 'Red', 'Thermal'], 0, 'Leaf structure reflects near-infrared strongly; chlorophyll absorbs red.'),
 ('single', 'What is the spatial resolution of Sentinel-2 visible and NIR bands?', ['10 m', '30 m', '250 m', '1 km'], 0, 'Sentinel-2 bands 2, 3, 4 and 8 are 10 m.'),
 ('tf', 'Temporal resolution describes how often a satellite images the same place.', True, 'Temporal resolution is the revisit time.'),
 ('single', 'Which product level is usually best for comparing images over time?', ['Surface reflectance', 'Raw digital numbers', 'Top-of-atmosphere radiance only', 'JPEG previews'], 0, 'Surface reflectance corrects for atmospheric effects.'),
 ('single', 'Why compare images from the same season across years?', ['To avoid confusing seasonal change with real change', 'Because satellites only work in one season', 'To reduce file size', 'It does not matter'], 0, 'Vegetation changes strongly between seasons.'),
]
Q[2] = [
 ('single', 'Which Earth Engine method keeps only images that intersect your study area?', ['filterBounds', 'filterDate', 'median', 'clip'], 0, 'filterBounds filters by location.'),
 ('tf', 'Cloud masking should be done before creating a median composite.', True, 'Masking first removes cloudy pixels from the composite.'),
 ('single', 'What is the main benefit of a median composite?', ['It reduces remaining clouds and noise', 'It increases spatial resolution', 'It adds new bands', 'It removes the need for dates'], 0, 'The median of many observations is robust to outliers such as clouds.'),
 ('multi', 'Which details should be recorded about preprocessing? (choose all that apply)', ['Collection and dates', 'Cloud limit and masking method', 'Composite method', 'Your screen brightness'], [0, 1, 2], 'These choices affect results and must be repeatable.'),
 ('single', 'Which credit line is used for Sentinel data?', ['Contains modified Copernicus Sentinel data', 'Courtesy of Google Maps', 'No credit needed', 'Copyright the analyst'], 0, 'Copernicus requires this attribution.'),
]
Q[3] = [
 ('single', 'What is the NDVI formula?', ['(NIR − Red) / (NIR + Red)', '(Red − NIR) / (Red + Blue)', 'NIR × Red', '(Green − Blue) / 2'], 0, 'NDVI compares near-infrared and red reflectance.'),
 ('single', 'Roughly what NDVI value is typical of open water?', ['Below 0', 'About 0.8', 'About 0.5', 'Exactly 1'], 0, 'Water absorbs NIR, so NDVI is usually negative.'),
 ('single', 'In a NIR false-colour composite (NIR, Red, Green), healthy vegetation appears:', ['Bright red', 'Bright blue', 'Black', 'Yellow'], 0, 'NIR is shown in red, and vegetation reflects NIR strongly.'),
 ('tf', 'A drop in NDVI always means deforestation.', False, 'It may be harvest, drought, fire or season.'),
 ('multi', 'Good training samples should be: (choose all that apply)', ['Spread across the study area', 'Cover all classes and their variations', 'Separate from the test samples', 'All taken from one small corner'], [0, 1, 2], 'Representative, well-spread samples produce better classifiers.'),
]
Q[4] = [
 ('single', 'Which classification needs labelled training samples?', ['Supervised (e.g. Random Forest)', 'Unsupervised (e.g. k-means)', 'Neither', 'Only true-colour display'], 0, 'Supervised methods learn from labelled samples.'),
 ('single', 'What is the area of one 10 m × 10 m pixel?', ['0.01 ha', '1 ha', '0.1 ha', '10 ha'], 0, '100 m² = 0.01 ha.'),
 ('tf', 'A change map made from two 85%-accurate maps is usually at least 85% accurate.', False, 'Errors from both dates combine, so change maps are usually less accurate.'),
 ('single', "User's accuracy is mainly related to:", ['Commission errors', 'Omission errors', 'Cloud cover', 'Projection'], 0, "User's accuracy shows how reliable a mapped class is."),
 ('single', 'What is the best way to reduce confusion between two classes?', ['Add better samples or features', 'Change settings at random', 'Delete one class from the legend', 'Increase the map title size'], 0, 'Better data usually helps more than random tuning.'),
]
Q[5] = [
 ('single', '172 of 200 test samples are correct. What is the overall accuracy?', ['86%', '72%', '91%', '17.2%'], 0, '172 / 200 = 0.86.'),
 ('tf', 'Training samples can be reused to validate the map.', False, 'Validation needs independent test samples.'),
 ('single', 'In a confusion matrix, correct classifications are found:', ['On the diagonal', 'In the first row only', 'In the totals', 'Outside the table'], 0, 'Diagonal cells are where mapped and reference classes agree.'),
 ('multi', 'What should appear on a remote sensing result map? (choose all that apply)', ['Imagery dates', 'Sensor and accuracy', 'Data credits', 'The analyst’s password'], [0, 1, 2], 'Dates, sensor, accuracy and credits make the map trustworthy.'),
 ('single', 'Which statement separates observation from inference correctly?', ['"Forest cover fell by 12%" is observed; "charcoal demand caused it" is inferred', 'Both are observations', 'Both are inferences', 'Neither can be stated'], 0, 'The map shows change; its cause is an interpretation.'),
]
Q[6] = [
 ('single', 'Which is the most precise capstone question?', ['How much cropland in Balaka was affected by the 2024 drought compared with 2022?', 'Study drought', 'Look at satellites', 'Make a land map'], 0, 'It names place, period and a measurable outcome.'),
 ('tf', 'Putting key parameters (dates, cloud limit, area) at the top of a script makes it easier to rerun.', True, 'Changing a few lines reruns the whole workflow.'),
 ('single', 'Which recommendation is the most actionable?', ['Park staff run early-season controlled burns along the eastern boundary from May 2027', 'Fires are bad', 'Monitor things', 'Use more satellites'], 0, 'It states who, what, where and when.'),
 ('multi', 'A reproducible submission includes: (choose all that apply)', ['The script or project', 'Input sources and dates', 'Accuracy assessment', 'Only a screenshot'], [0, 1, 2], 'Others need all of these to repeat the work.'),
 ('single', 'If time runs short in a capstone, it is better to:', ['Deliver a smaller, well-validated result', 'Skip validation', 'Invent accuracy figures', 'Submit nothing'], 0, 'A smaller validated result is more useful and honest.'),
]
EXAM = Q[1][:3] + Q[2][:3] + Q[3][:3] + Q[4][:3] + Q[5][:3] + [
 ('essay', 'Scenario: A district environmental officer asks how much forest was lost in a forest reserve between 2016 and 2025. Describe your workflow in {tool}: imagery and dates, preprocessing, features, classification or change method, validation, outputs, and two limitations you would report.', 'Marked by the instructor. Look for: same-season imagery; cloud masking and composites; suitable features (bands, NDVI); a justified method; independent validation with a confusion matrix; area calculation; clear outputs; honest limitations.'),
]
