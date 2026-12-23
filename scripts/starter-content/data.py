# Data analysis & research family (7 courses)
L = {}
L['Data types, variables, units and analytical questions'] = (
 ['Tell apart categorical and numerical variables', 'Record units and coding clearly', 'Write a question that data can answer'],
 "A dataset is made of variables (columns) and observations (rows). Variables are categorical (nominal, such as district or sex; or ordinal, such as satisfaction from 'very poor' to 'very good') or numerical (discrete counts, such as household size; or continuous measurements, such as income or rainfall). The type decides which summaries and tests are valid: you can average income but not district. Units matter: kwacha or US dollars, millimetres or centimetres, per month or per year. Good analysis begins with a question that names the variables, the population and the comparison, for example 'Is maize yield higher for farmers who used improved seed in Dowa in 2025?'.",
 ['Categorical: nominal or ordinal; numerical: discrete or continuous', 'Variable type decides the valid method', 'Always record units'],
 "In a household survey, 'district' is nominal, 'education level' is ordinal, 'number of children' is discrete and 'monthly income (MWK)' is continuous.",
 "Take a dataset you will use in {course}. List each variable, its type, its unit or coding, and write two analytical questions the data could answer.",
 ['Is "satisfaction (1 to 5)" nominal or ordinal?', 'Why can you not calculate an average district?'])
L['Dataset structure, codebooks and data provenance'] = (
 ['Recognise a tidy dataset', 'Use and create a codebook', 'Record where data came from'],
 "A tidy dataset has one row per observation, one column per variable and one value per cell, with no merged cells, totals rows or notes mixed in. A codebook (data dictionary) describes each variable: name, label, type, unit, allowed values and codes (for example 1 = Male, 2 = Female, 99 = No answer). Provenance records where the data came from: who collected it, when, how (survey, administrative records, sensor), the sample and any processing already done. Without a codebook and provenance, results cannot be interpreted or trusted.",
 ['One row per observation, one column per variable', 'Codebooks explain every code', 'Provenance: who, when, how, which sample'],
 "A spreadsheet arrives with merged header cells and totals in the middle. The analyst restructures it into a tidy table and writes a codebook explaining that 99 means 'no answer'.",
 "Write a codebook for at least eight variables of your dataset (name, label, type, unit, codes) and a short provenance note.",
 ['What does "one value per cell" mean in a tidy dataset?', 'What information belongs in a codebook?'])
L['Ethical handling, privacy, consent and secure storage'] = (
 ['Apply ethical principles to data', 'Protect personal data', 'Store data securely'],
 "Research and programme data often describes real people. Collect only what you need, obtain informed consent, and explain how the data will be used. Remove or code direct identifiers (names, phone numbers, exact locations) before analysis and sharing, and be careful with combinations of variables that could identify someone, such as village, age and occupation together. Store files with passwords or encryption, limit who has access, avoid sending raw data through personal email or chat, and keep backups. Malawi's Data Protection Act 2024 sets legal duties for handling personal data, and research may also need ethics approval.",
 ['Collect only what you need, with consent', 'Remove direct identifiers before sharing', 'Encrypt, restrict and back up data'],
 "Before sharing survey data with a partner, the analyst replaces names with ID codes, removes phone numbers, rounds GPS points to village level and sends the file through a password-protected link.",
 "Review your dataset for personal information. List direct and indirect identifiers and describe how you will anonymise, store and share the data safely.",
 ['Give two examples of direct identifiers.', 'Why can a combination of variables identify a person?'])
L['Choose an analysis appropriate to the question and data'] = (
 ['Match the question to a type of analysis', 'Consider variable types and sample size', 'Plan the analysis before starting'],
 "Different questions need different analyses. Describing a group uses descriptive statistics (counts, percentages, means, medians). Comparing groups uses comparisons of means or proportions (t-test, ANOVA, chi-square). Looking at relationships uses correlation or regression. Change over time uses trends. The variable types and sample size narrow the choice: two categorical variables suggest a cross-tabulation and chi-square test; a numerical outcome and a two-group variable suggest a t-test. Write a short analysis plan before opening {tool}: question, variables, method and the result you would expect.",
 ['Describe, compare, relate or track change', 'Variable types guide the method', 'Write an analysis plan first'],
 "Question: 'Do female-headed households have smaller farms?' Farm size is numerical and household head sex has two groups, so the plan is to compare means with a t-test (or medians if the data is very skewed).",
 "Write an analysis plan for one question in your project: question, variables and types, proposed method, and why it suits the data.",
 ['Which method suits two categorical variables?', 'What should an analysis plan contain?'])
L['Import data from common formats and inspect structure'] = (
 ['Import CSV, Excel and other formats into {tool}', 'Check that data imported correctly', 'Inspect structure and types'],
 "Data arrives as CSV, Excel workbooks, exports from survey tools (KoboToolbox, ODK) or other statistical formats. When importing into {tool}, check the delimiter, the header row, text encoding (so names with special characters are not broken), date formats and decimal separators. After import, inspect: number of rows and columns, variable names, types (are numbers stored as text?), and the first and last rows. Compare totals with the source to make sure nothing was lost.",
 ['Check delimiter, header, encoding and date format', 'Confirm row and column counts after import', 'Numbers stored as text cause errors later'],
 "A KoboToolbox export imports with dates read as text. The analyst reimports, setting the date format, and confirms all 1,240 rows arrived.",
 "Import your dataset into {tool}. Record the number of rows and columns, list any variables with the wrong type and fix them.",
 ['Why compare row counts after importing?', 'What problem does storing numbers as text cause?'])
L['Identify missing, duplicated, inconsistent and outlier values'] = (
 ['Find missing values and understand why they are missing', 'Detect duplicates and inconsistencies', 'Investigate outliers'],
 "Data problems hide in every dataset. Missing values may be blank, coded (99, -1, 'N/A') or zero by mistake; count them per variable and ask why they are missing. Duplicates are repeated records, sometimes with small differences. Inconsistencies include different spellings ('Lilongwe', 'LL', 'lilongwe'), impossible combinations (a 5-year-old who is married) and values outside allowed ranges. Outliers are unusual values; they may be errors (income of 50,000,000 typed instead of 50,000) or real but rare cases. Investigate before changing anything.",
 ['Missing codes like 99 must be declared as missing', 'Check ranges and impossible combinations', 'Investigate outliers; do not delete them automatically'],
 "A frequency table of district shows 'Zomba', 'zomba' and 'Zomba ' as three categories; a range check finds 14 respondents aged 120, the code for 'unknown age'.",
 "Run checks on your dataset in {tool}: missing values per variable, duplicates, frequency tables for categories and ranges for numbers. List every problem found.",
 ['Why must a code such as 99 be declared as missing?', 'Should outliers always be deleted? Explain.'])
L['Recode, label, reshape or transform variables appropriately'] = (
 ['Recode and label variables', 'Create new variables', 'Reshape data when needed'],
 "Preparing data often means changing it. Recoding groups values (ages into age bands, five answers into three); labelling attaches meanings to codes so outputs are readable. New variables are calculated from others: total income from several sources, yield per hectare, or an indicator such as 'has improved latrine'. Sometimes data must be reshaped between wide format (one row per household, columns per year) and long format (one row per household-year). Transformations such as logarithms can help with very skewed variables. Always create new variables rather than overwriting originals.",
 ['Create new variables; keep the originals', 'Label codes so outputs are readable', 'Long format suits repeated measures'],
 "The analyst creates age_group from age (15–24, 25–34, 35+), labels the codes, and calculates yield_kg_ha = harvest_kg / plot_ha.",
 "Create at least three new or recoded variables in {tool} for your analysis, label them, and record the rule used for each.",
 ['Why should you not overwrite the original variable when recoding?', 'What is the difference between wide and long format?'])
L['Create a cleaning log and preserve an untouched source copy'] = (
 ['Keep the original data untouched', 'Record every cleaning step', 'Make cleaning repeatable'],
 "Never edit your only copy of the raw data. Save the original as read-only, and do all work on a copy or through a script ({tool} syntax, do-files, formulas or Power Query steps). A cleaning log records each change: date, variable, problem found, action taken, number of records affected and who made the change. Script-based cleaning is best because it documents itself and can be rerun if new data arrives. The log lets supervisors, reviewers or auditors check that results were not manipulated.",
 ['Raw data stays read-only', 'Log each change with its reason', 'Scripts make cleaning repeatable'],
 "Log entry: '12 Mar 2026 – age – 14 values of 120 (code for unknown) – set to missing – 14 records – CM'.",
 "Start a cleaning log for your dataset with at least five entries from the problems found earlier, and save your cleaning steps as syntax, a script or documented formulas.",
 ['List the columns a cleaning log should have.', 'Why is script-based cleaning better than editing cells by hand?'])
L['Calculate appropriate counts, rates and summary statistics'] = (
 ['Choose suitable summary statistics', 'Calculate percentages and rates correctly', 'Report measures of spread'],
 "Summaries depend on variable type. For categorical variables use counts and percentages (state the denominator). For numerical variables use the mean and standard deviation when the distribution is roughly symmetric, and the median and interquartile range when it is skewed (incomes usually are). Rates compare counts to population or time, for example cases per 1,000 people. Always report the number of observations used (n), especially when some values are missing.",
 ['Percentages need a clear denominator', 'Median and IQR for skewed data', 'Always report n'],
 "Monthly household income has a mean of MWK 185,000 but a median of MWK 95,000, because a few high incomes pull the mean up. The median is reported as the typical value.",
 "Produce summary statistics for at least five variables in {tool}, choosing suitable measures for each type, and write one sentence explaining each choice.",
 ['When is the median better than the mean?', 'What is a rate? Give an example.'])
L['Explore distributions, relationships and patterns'] = (
 ['Explore distributions with histograms and box plots', 'Explore relationships with cross-tabs and scatter plots', 'Notice patterns worth testing'],
 "Exploration shows what the data looks like before formal tests. Histograms and box plots reveal shape (symmetric or skewed), spread and outliers. Cross-tabulations show how two categorical variables relate (for example access to credit by sex). Scatter plots show relationships between two numerical variables (fertiliser use and yield), including non-linear patterns and clusters. Grouped summaries (means by district) reveal differences. Write down patterns you see as questions to test, not yet as conclusions.",
 ['Histograms and box plots show distribution shape', 'Cross-tabs for two categorical variables', 'Patterns are questions, not conclusions'],
 "A scatter plot of fertiliser use against yield shows yield rising until about 100 kg/ha and then levelling off, a pattern a straight-line summary would miss.",
 "Create at least one histogram, one cross-tabulation and one scatter plot in {tool} for your data. Describe what each shows in two sentences.",
 ['Which chart shows the relationship between two numerical variables?', 'What can a box plot reveal?'])
L['Use tables, charts and software output to identify issues'] = (
 ['Read software output carefully', 'Spot data problems in tables and charts', 'Return to cleaning when needed'],
 "Outputs from {tool} often reveal problems missed during cleaning: categories with very few cases, impossible values in a histogram, totals that do not match the number of respondents, or percentages that add up to more than 100% (which may be fine for multiple-response questions but must be explained). Read every table header, footnote and n. When something looks odd, trace it back to the raw data and fix it in your cleaning script, then rerun. Exploration and cleaning go back and forth.",
 ['Check that totals and n match expectations', 'Multiple-response percentages may exceed 100%', 'Fix problems in the cleaning step and rerun'],
 "A table of 'main crop' shows 1,236 responses for 1,240 households; four blanks are traced to records where the interviewer skipped the question, now coded as missing.",
 "Review your outputs from this module and list at least three issues (or confirm checks passed). For each, describe how you traced and fixed it.",
 ['Why might percentages add up to more than 100%?', 'Where should a problem found in the output be fixed?'])
L['Avoid misleading summaries and distinguish sample from population'] = (
 ['Recognise common misleading summaries', 'Explain sample versus population', 'Understand sampling error'],
 "Summaries can mislead: averages hide variation, percentages from tiny groups look dramatic ('50% of respondents' when n = 4), and comparisons ignore different group sizes. A sample is the group you collected data from; the population is the larger group you want to say something about. Results from a sample estimate population values with sampling error, which is larger for small samples. If the sample was not random (for example only farmers who attended a meeting), results may be biased and should not be generalised.",
 ['Report n with every percentage', 'Samples estimate populations with error', 'Non-random samples can be biased'],
 "A survey of 60 farmers who attended a training finds 80% adopted new practices; the report states this applies to attendees, not to all farmers in the district.",
 "Find one summary in your own results that could be misleading and rewrite it accurately. Describe the population and the sample in your study and one possible source of bias.",
 ['What is the difference between a sample and a population?', 'Why is "50% of respondents" misleading when n = 4?'])
L['Apply course-relevant statistical tests, functions or models'] = (
 ['Run the main tests or functions taught in {course}', 'Set up a test correctly in {tool}', 'Read the key numbers in the output'],
 "Common methods include: chi-square tests for two categorical variables, t-tests for comparing two group means, ANOVA for three or more groups, correlation for the strength of a linear relationship, and linear or logistic regression for predicting an outcome from several variables. In spreadsheet courses, equivalent tasks use functions such as COUNTIFS, AVERAGEIFS, PivotTables and the Analysis ToolPak. Each test has a null hypothesis (for example 'no difference between groups'), produces a statistic and a p-value, and usually an effect size or estimate. Record exactly which test you ran and on which variables.",
 ['Match the test to the variable types', 'Each test has a null hypothesis', 'Record test, variables and options'],
 "To compare mean yield between three seed varieties, the analyst runs a one-way ANOVA: F = 6.2, p = 0.003, and the mean of variety C is 420 kg/ha higher than variety A.",
 "Run at least two appropriate tests or functions from {course} on your data in {tool}. For each, state the question, null hypothesis, test used and main result.",
 ['Which test compares the means of two groups?', 'What is a null hypothesis?'])
L['Check assumptions and select methods with justification'] = (
 ['Know the assumptions of common tests', 'Check assumptions with simple tools', 'Choose alternatives when assumptions fail'],
 "Statistical tests rely on assumptions. t-tests and ANOVA assume independent observations, roughly normal distributions within groups (less important with large samples) and similar variances. Chi-square tests need adequate expected counts (usually at least 5 in most cells). Linear regression assumes a linear relationship, independent and roughly normal residuals with constant spread. Check with histograms, Q-Q plots, residual plots and group summaries. When assumptions fail, use alternatives: Mann-Whitney or Kruskal-Wallis tests, Fisher's exact test, transformations or robust methods, and say why.",
 ['Independence is the most important assumption', 'Chi-square needs enough expected counts', 'Non-parametric tests are alternatives'],
 "Income is very skewed and the sample per group is small, so the analyst uses a Mann-Whitney test instead of a t-test and explains the choice in the methods section.",
 "For one test you ran, list its assumptions, check each with a plot or summary in {tool}, and justify either keeping the test or switching to an alternative.",
 ['Name a non-parametric alternative to the t-test.', 'What does a chi-square test need in terms of expected counts?'])
L['Interpret estimates, uncertainty, significance and practical meaning'] = (
 ['Interpret p-values correctly', 'Use confidence intervals to show uncertainty', 'Judge practical importance'],
 "A p-value is the probability of seeing results at least as extreme as yours if the null hypothesis were true; it is not the probability that the hypothesis is true. A p-value below 0.05 is commonly called statistically significant, but significance does not mean importance. Confidence intervals show the range of plausible values for an estimate (for example 'yield difference 420 kg/ha, 95% CI 150 to 690'). Practical significance asks whether the size of the effect matters in real life: a difference of 5 kg/ha may be significant in a huge sample but irrelevant to farmers.",
 ['A p-value is not the probability the hypothesis is true', 'Confidence intervals show uncertainty', 'Ask whether the effect size matters'],
 "With 10,000 respondents, a difference of 0.2 children per household is significant (p < 0.001) but too small to change any programme decision.",
 "Interpret the results of your tests in plain language, including the estimate, a confidence interval if available, the p-value and whether the effect is practically important.",
 ['What does a 95% confidence interval show?', 'Can a result be statistically significant but unimportant? Explain.'])
L['Report limitations and avoid causal claims unsupported by design'] = (
 ['Distinguish association from causation', 'Identify confounding', 'Write honest limitations'],
 "Most survey and administrative data shows associations, not causes. Farmers who received training may have higher yields because they were already better resourced (confounding), not because of the training. Causal claims need designs such as randomised trials, or careful methods that account for confounders, and even then with caution. Use careful language: 'is associated with', 'was higher among'. Report limitations: sample size and selection, missing data, measurement errors, self-reported answers, and the time and place the results apply to.",
 ['Association is not causation', 'Confounders can explain associations', 'Use careful language and list limitations'],
 "Instead of 'training increased yields by 30%', the report says 'trained farmers reported 30% higher yields; they also had larger farms and better market access, so the effect of training alone cannot be isolated.'",
 "Rewrite any causal claims in your draft findings as associations where needed, and write a limitations paragraph of 100 to 150 words.",
 ['What is a confounding variable? Give an example.', 'Rewrite as an association: "Mobile money use makes households richer."'])
L['Select charts and tables suited to audience and question'] = (
 ['Choose the right chart for the message', 'Design clear tables', 'Adapt detail to the audience'],
 "Match the chart to the message: bar charts compare categories, line charts show change over time, scatter plots show relationships, histograms show distributions, and stacked bars show parts of a whole (pie charts only for a few parts). Tables are better when readers need exact values. Remove clutter: 3D effects, heavy gridlines, unnecessary colours. Title charts with the finding ('Yields rose 25% after 2023'), label axes and units, and give sources and n. Senior managers need one clear chart; technical readers may need full tables.",
 ['Bar for categories, line for time, scatter for relationships', 'Title states the finding', 'Label axes, units, source and n'],
 "A cluttered 3D pie chart of 12 crops is replaced by a sorted horizontal bar chart titled 'Maize is grown by 9 in 10 households'.",
 "Choose two key findings from your analysis and create one chart and one table for them in {tool}, with finding-based titles, labels, sources and n.",
 ['Which chart type best shows change over time?', 'Why should chart titles state the finding?'])
L['Build clear reports, dashboards or research outputs'] = (
 ['Structure a short analytical report', 'Build a simple dashboard or summary page', 'Write for the reader'],
 "A clear report follows a predictable structure: summary of key findings, background and question, data and methods, results (with charts and tables), discussion and limitations, recommendations. Keep paragraphs short and put the most important finding first. A dashboard presents a few key indicators with simple charts and filters (for example by district), updated as data changes; it should answer specific questions, not show everything. Use consistent colours, number formats and terminology throughout.",
 ['Key findings first', 'Dashboards answer specific questions', 'Consistent formats and terms'],
 "An M&E dashboard in Excel shows four indicators for a project (households reached, % women, average yield, training completion) with a district filter, updated monthly.",
 "Draft the structure and key-findings summary of your report, or build a one-page dashboard in {tool} showing three to five indicators.",
 ['What should come first in an analytical report?', 'What is the main purpose of a dashboard?'])
L['Document formulas, syntax, decisions and versioned files'] = (
 ['Document analysis steps so they can be repeated', 'Organise and version files', 'Record key decisions'],
 "Reproducible analysis means another person can get the same results from the same data. Save syntax, scripts or do-files with comments; in spreadsheets, keep formulas visible, name ranges, and avoid typing over calculated cells. Use versioned file names (analysis_v1_2026-03-12) or a version-control system, and keep raw, cleaned and output files in separate folders. A decision log records choices such as excluding outliers or merging categories, with the reason. Good documentation protects you when results are questioned.",
 ['Comment scripts; keep spreadsheet formulas visible', 'Separate raw, clean and output files', 'Log decisions with reasons'],
 "A reviewer asks why 23 households were excluded. The analyst points to the decision log: 'excluded – plot area not recorded – cannot calculate yield'.",
 "Organise your project folders, add comments to your syntax or formulas, and write a decision log with at least three entries.",
 ['Why should spreadsheet formulas not be overwritten with typed values?', 'What is a decision log?'])
L['Communicate results without overstating evidence'] = (
 ['Use language that matches the strength of evidence', 'Present uncertainty clearly', 'Write useful recommendations'],
 "Match words to evidence. Strong design and large samples support firmer statements; small or non-random samples call for cautious language ('suggests', 'in this sample'). Present uncertainty with ranges or confidence intervals, and do not hide null or unexpected results. Recommendations should follow from findings and be specific: who should do what. Avoid sensational headlines that your data does not support; credibility is hard to rebuild once lost.",
 ['Strength of language should match strength of evidence', 'Show ranges, not just single numbers', 'Report null results too'],
 "'This survey of 60 attendees suggests high adoption (80%, 95% CI 68% to 89%); a district-wide survey is needed before scaling up.'",
 "Review your draft findings. Rewrite any overstated sentences, add uncertainty where possible, and write three specific recommendations.",
 ['Rewrite more cautiously: "Our study proves the programme works."', 'Why should null results be reported?'])
L['Develop a question and analysis plan using a suitable dataset'] = (
 ['Choose a capstone question and dataset', 'Write a full analysis plan', 'Check feasibility'],
 "The capstone shows you can carry out a complete analysis independently. Choose a question that matters to a real user (a programme, research team, business or government office) and a dataset you can legally use, such as your own survey, an open dataset (for example from the National Statistical Office or Humanitarian Data Exchange) or anonymised organisational data. Write an analysis plan: question and audience, dataset and provenance, variables, cleaning steps, methods, expected outputs, ethical considerations and a timeline.",
 ['A real question for a real user', 'Use data you are allowed to use', 'Plan before analysing'],
 "A learner plans: 'Using the 2025 project baseline survey (n = 1,240), compare food security between female- and male-headed households in two districts, for the project M&E team.'",
 "Write a one-page capstone analysis plan for {course} covering question, audience, data, variables, methods, outputs, ethics and timeline.",
 ['Name two sources of open data in Malawi.', 'List five parts of an analysis plan.'])
L['Produce cleaned data, analysis and evidence of checks'] = (
 ['Carry out the full analysis', 'Keep evidence of cleaning and checks', 'Stay within the plan'],
 "Carry out your plan: import, clean with a log, explore, analyse, check assumptions and produce outputs. Keep evidence: cleaning log, syntax or formulas, outputs of checks (missing values, ranges, assumption plots). If you change the plan, record why. Check progress weekly against the plan and simplify if needed; a well-documented simpler analysis is better than a complex one you cannot explain.",
 ['Follow the plan; record changes', 'Keep evidence of checks', 'Simple and explained beats complex and unexplained'],
 "A learner finds too few cases for a regression with eight predictors, records the issue and uses a simpler comparison of means instead.",
 "Complete the main analysis of your capstone in {tool} and submit your cleaned dataset (anonymised), cleaning log and evidence of checks.",
 ['Why keep evidence of checks?', 'What should you do if the plan must change?'])
L['Submit report, visualisations and reproducible workbook/syntax'] = (
 ['Assemble the final submission', 'Make outputs reproducible', 'Check quality before submitting'],
 "Submit a report of 1,000 to 1,500 words with key findings, methods, results, limitations and recommendations; final charts and tables; and the workbook, syntax or script that produces them from the cleaned data. Check that everything runs from start to finish, that numbers in the report match the outputs, and that personal data has been removed. Name files clearly and include a short README describing the files.",
 ['Report, visuals and syntax together', 'Numbers in the report must match outputs', 'Remove personal data'],
 "Before submitting, a learner reruns her whole do-file on a fresh copy and finds one table that no longer matches the report; she corrects the report.",
 "Submit your capstone report, final visualisations and reproducible workbook or syntax with a README.",
 ['What should a README describe?', 'Why rerun the whole analysis before submitting?'])
L['Explain findings, limitations and ethical considerations'] = (
 ['Present findings clearly to the audience', 'Discuss limitations', 'Reflect on ethics and your learning'],
 "Finish by explaining your work to its audience in a short presentation or narrated walkthrough: the question, key findings with evidence, what they mean, recommendations, limitations and ethical considerations (privacy, consent, risk of misuse or stigma). Then reflect on what you learned, what you would do differently and what you will learn next. Being able to explain both results and their limits is a core professional skill.",
 ['Findings, meaning, recommendations, limits', 'Address ethics explicitly', 'Reflect on your learning'],
 "A learner presents that food insecurity is higher among female-headed households, recommends targeted support, notes the sample covers only two districts and explains how data was anonymised.",
 "Prepare a 5 to 8 slide presentation or a 5-minute walkthrough of your capstone and a 200 to 300 word reflection.",
 ['Name two ethical issues to consider when presenting data about vulnerable groups.', 'Why include limitations in a presentation?'])

Q = {}
Q[1] = [
 ('single', 'Satisfaction measured from "very poor" to "very good" is which type of variable?', ['Ordinal', 'Nominal', 'Continuous', 'Discrete count'], 0, 'The categories have a natural order.'),
 ('single', 'Monthly income in MWK is:', ['Continuous numerical', 'Nominal', 'Ordinal', 'A codebook'], 0, 'Income is a measured quantity.'),
 ('tf', 'A tidy dataset has one row per observation and one column per variable.', True, 'This structure makes analysis straightforward.'),
 ('multi', 'Which are direct identifiers that should be removed before sharing? (choose all that apply)', ['Full name', 'Phone number', 'Exact home GPS location', 'District'], [0, 1, 2], 'District alone rarely identifies a person; the others do.'),
 ('single', 'Which method suits the question "Is access to credit related to sex of household head?"', ['Cross-tabulation with a chi-square test', 'Mean of district', 'Line chart', 'Linear regression on names'], 0, 'Both variables are categorical.'),
]
Q[2] = [
 ('tf', 'A code such as 99 meaning "no answer" should be declared as missing before analysis.', True, 'Otherwise it is treated as a real value.'),
 ('single', 'Which is the best response to a suspected outlier?', ['Investigate it before deciding', 'Delete it immediately', 'Double it', 'Ignore all numbers'], 0, 'Outliers may be errors or genuine cases.'),
 ('single', 'Why keep the raw data untouched?', ['So cleaning can be checked and repeated from the original', 'Because it is smaller', 'To hide errors', 'It does not matter'], 0, 'The original is the reference for every step.'),
 ('multi', 'A cleaning log should record: (choose all that apply)', ['The problem found', 'The action taken', 'Records affected', 'Your favourite colour'], [0, 1, 2], 'These make cleaning transparent.'),
 ('single', 'Ages grouped into 15–24, 25–34 and 35+ is an example of:', ['Recoding', 'Importing', 'Sampling', 'Validation'], 0, 'Recoding groups values into new categories.'),
]
Q[3] = [
 ('single', 'Which summary is best for a very skewed variable such as income?', ['Median and interquartile range', 'Mean only', 'Mode of names', 'Sum only'], 0, 'The median is not pulled by extreme values.'),
 ('single', 'Which chart shows the relationship between two numerical variables?', ['Scatter plot', 'Pie chart', 'Frequency table', 'Map legend'], 0, 'Scatter plots show paired values.'),
 ('tf', '"50% of respondents" is a reliable finding even if only 4 people answered.', False, 'Very small n makes percentages unstable; always report n.'),
 ('single', 'Results from a non-random sample of meeting attendees can be applied to:', ['The attendees, with caution about generalising', 'The whole country', 'All future years', 'Any population'], 0, 'Non-random samples may be biased.'),
 ('single', 'A rate such as "cases per 1,000 people" is used to:', ['Compare counts between groups of different size', 'Hide data', 'Replace the sample', 'Make charts 3D'], 0, 'Rates adjust for population size.'),
]
Q[4] = [
 ('single', 'Which test compares the means of two independent groups?', ['t-test', 'Chi-square test', 'Correlation', 'Frequency table'], 0, 'The t-test compares two means.'),
 ('single', 'Which is a non-parametric alternative to the independent t-test?', ['Mann-Whitney test', 'ANOVA', 'Pearson correlation', 'Linear regression'], 0, 'Mann-Whitney compares distributions without assuming normality.'),
 ('tf', 'A p-value is the probability that the null hypothesis is true.', False, 'It is the probability of data this extreme if the null were true.'),
 ('tf', 'A statistically significant result is always practically important.', False, 'Tiny effects can be significant in large samples.'),
 ('single', 'Trained farmers had higher yields but also larger farms. Farm size here is a possible:', ['Confounder', 'Codebook', 'Outcome', 'Chart type'], 0, 'It may explain part of the difference.'),
]
Q[5] = [
 ('single', 'Which chart best shows change over time?', ['Line chart', 'Pie chart', 'Scatter of names', '3D cone'], 0, 'Line charts show trends.'),
 ('single', 'A good chart title:', ['States the finding', 'Is the file name', 'Is left blank', 'Lists every variable'], 0, 'Finding-based titles tell readers what to see.'),
 ('multi', 'Good reproducibility practice includes: (choose all that apply)', ['Commented syntax or visible formulas', 'Separate raw, clean and output folders', 'A decision log', 'Typing over calculated cells'], [0, 1, 2], 'Overwriting formulas destroys traceability.'),
 ('single', 'Which wording best matches a small non-random sample?', ['The results suggest, in this sample, that...', 'This proves for everyone that...', 'It is certain that...', 'All people...'], 0, 'Cautious language matches weaker evidence.'),
 ('tf', 'Null or unexpected results should be left out of reports.', False, 'Reporting them avoids bias and is honest.'),
]
Q[6] = [
 ('single', 'Which is the best capstone question?', ['Is food security lower among female-headed households in the 2025 baseline survey (n = 1,240)?', 'Analyse data', 'Look at Malawi', 'Make charts'], 0, 'It names the comparison, data and population.'),
 ('tf', 'Before submitting, you should rerun the full analysis to check the report numbers match the outputs.', True, 'This catches mismatches.'),
 ('multi', 'A capstone submission should include: (choose all that apply)', ['A report with findings and limitations', 'Final charts and tables', 'Reproducible workbook or syntax', 'Raw personal identifiers of respondents'], [0, 1, 2], 'Personal identifiers must be removed.'),
 ('single', 'If too few cases exist for a planned complex model, you should:', ['Record the issue and use a simpler suitable method', 'Invent extra cases', 'Hide the problem', 'Skip analysis'], 0, 'Honest simplification is good practice.'),
 ('single', 'Which is an ethical consideration when presenting results about vulnerable groups?', ['Avoiding stigma and protecting identities', 'Using bright colours', 'Using longer titles', 'Rounding numbers'], 0, 'Results can harm groups if presented carelessly.'),
]
EXAM = Q[1][:3] + Q[2][:3] + Q[3][:3] + Q[4][:3] + Q[5][:3] + [
 ('essay', 'Scenario: An NGO gives you a household survey (n = 900) and asks whether access to irrigation is associated with higher maize yields. Describe your process in {tool}: checking and cleaning the data, variables you would create, the method you would use and its assumptions, how you would present the result, and how you would word the conclusion.', 'Marked by the instructor. Look for: import and checks; cleaning log; yield per hectare variable; suitable comparison (t-test or Mann-Whitney, or regression with controls); assumption checks; a clear chart and table; association-not-causation wording with limitations.'),
]
