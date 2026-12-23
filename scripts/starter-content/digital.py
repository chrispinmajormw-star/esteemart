# Web, UI/UX & digital solutions family (3 courses)
L = {}
L['Purpose, users, needs, constraints and success measures'] = (
 ['Define the purpose of a digital product', 'Identify users and their needs', 'Set constraints and success measures'],
 "Digital products fail most often because they solve the wrong problem. Start by writing the purpose in one sentence, then identify the users (for example farmers, programme staff, donors) and what each needs to do. Note constraints: budget, timeline, devices and internet access of users (many Malawian users browse on low-cost Android phones with expensive data), languages, skills of the team who will maintain it, and legal requirements. Define success measures you can check, such as 'farmers can register in under 3 minutes' or 'monthly reports are submitted on time by 90% of field officers'.",
 ['One-sentence purpose', 'Users and their tasks', 'Constraints and measurable success'],
 "An NGO wants 'an app'. After interviews, the real need is a simple mobile web form that field officers can fill offline and sync later, measured by on-time report submission.",
 "Write a one-page product brief for a digital solution related to {course}: purpose, users and tasks, constraints and three success measures.",
 ['Why consider users’ devices and data costs?', 'Rewrite as a measurable success measure: "the site should be easy to use".'])
L['Digital product lifecycle and team roles'] = (
 ['Describe the stages of a digital product', 'Understand common team roles', 'Plan for maintenance from the start'],
 "Digital products move through stages: discovery (understanding users and problems), definition (requirements and scope), design (flows, wireframes, prototypes), build, test, launch, and then ongoing maintenance and improvement. Teams include a product owner (decides priorities), designers (UX and UI), developers, testers, content owners and someone responsible for support. In small organisations one person may hold several roles, but every role must be covered. Maintenance, hosting costs, security updates and content updates should be planned and budgeted from the start; many projects stop working after the first year because they are not.",
 ['Discover, define, design, build, test, launch, maintain', 'Every role covered, even by one person', 'Budget for maintenance from day one'],
 "A donor-funded website goes offline when the hosting renewal is missed; nobody had been assigned ownership after launch.",
 "Map the lifecycle of your product idea, assign each role to a person (real or hypothetical), and list three maintenance tasks with who will do them.",
 ['Name the stages of a digital product lifecycle.', 'Why do many projects fail after launch?'])
L['Accessibility, privacy, security and ethical design basics'] = (
 ['Apply basic accessibility principles', 'Protect user privacy', 'Recognise basic security practices'],
 "Accessible products work for people with different abilities and situations: use enough colour contrast, readable text sizes, labels on every form field, keyboard access, alternative text for images and plain language. The Web Content Accessibility Guidelines (WCAG) set the standard. Privacy means collecting only necessary personal data, explaining how it is used, getting consent and storing it securely; Malawi's Data Protection Act 2024 applies. Basic security includes HTTPS, strong passwords and two-factor authentication for admins, keeping software updated, and never putting secret keys in public code. Ethical design avoids manipulating users.",
 ['Contrast, labels, keyboard and alt text', 'Collect only necessary data, with consent', 'HTTPS, updates, strong passwords, no secrets in code'],
 "A registration form asking for ID number, religion and income is cut down to name, phone and district, the only data needed for the service.",
 "Review an existing website or app for five accessibility, privacy or security issues and suggest a fix for each.",
 ['Name three basic accessibility practices.', 'Why should secret keys never be placed in website code?'])
L['Research questions and evidence gathering'] = (
 ['Plan simple user research', 'Use interviews, observation and surveys', 'Turn findings into insights'],
 "Research replaces assumptions with evidence. Write research questions (for example 'How do field officers currently send reports?'). Choose methods: short interviews with five to eight users often reveal most problems; observing people doing tasks shows what they actually do; surveys reach more people but give less depth; analytics and support messages show behaviour of current users. Summarise findings as insights ('Officers lose data when the network drops'), and link each insight to a design decision.",
 ['Research questions first', 'Five to eight interviews reveal most issues', 'Insights lead to design decisions'],
 "Interviews show that most clinic staff share one smartphone, so the design avoids personal logins on the device and uses quick PIN switching instead.",
 "Plan and carry out a mini research activity (at least three interviews or observations) for your product. Write three insights and the design decision each leads to.",
 ['Why are interviews with a few users valuable?', 'What is the difference between a finding and a design decision?'])
L['Information architecture, user flows and task scenarios'] = (
 ['Organise content and features', 'Map user flows', 'Write task scenarios'],
 "Information architecture (IA) organises content so users can find it: grouping, labelling and structuring pages or screens, often shown as a site map. A user flow maps the steps a user takes to complete a task, including decisions and errors (for example registering, paying, submitting a report). Task scenarios describe realistic goals ('You want to enrol your child for next term; find the fees and apply') used for design and testing. Use the words users use, not internal jargon.",
 ['Site maps show structure', 'User flows show steps, decisions and errors', 'Label things in users’ words'],
 "The menu item 'Programmatic Interventions' is renamed 'Our projects' after users in testing could not find it.",
 "Create a site map or screen list for your product and a user flow for its most important task, including at least one error path.",
 ['What does a user flow show?', 'Why use users’ words for menu labels?'])
L['Content hierarchy, navigation and page structure'] = (
 ['Prioritise content on each page', 'Design clear navigation', 'Structure pages for scanning'],
 "Users scan rather than read. Put the most important content and action at the top, use clear headings, short paragraphs and lists. Navigation should be simple and predictable: a few top-level items, the current location shown, and a way back home. On mobile, prioritise ruthlessly: what must be visible without scrolling? Each page should have one main purpose and one primary action (for example 'Apply now'). Consistent page structures help users learn the site quickly.",
 ['Most important content and action first', 'Few, predictable navigation items', 'One main purpose per page'],
 "A school website moves fees and admission dates from a PDF buried in 'Downloads' to a clear 'Admissions' page with a single 'Apply' button.",
 "Sketch the content hierarchy for your two most important pages, listing content in priority order and the primary action for each.",
 ['Why do users scan web pages?', 'What is a primary action? Give an example.'])
L['Requirements, acceptance criteria and scope control'] = (
 ['Write clear requirements', 'Define acceptance criteria', 'Control scope'],
 "Requirements describe what the product must do. User stories are a common format: 'As a field officer, I want to save a report offline, so that I do not lose data without network'. Acceptance criteria make each story testable: 'Given no network, when I press Save, the report is stored and sent automatically when the network returns'. Prioritise with MoSCoW (Must, Should, Could, Won't have this time). Scope control means saying no or 'later' to new requests that do not fit the time and budget, and recording changes formally.",
 ['User stories: who, what, why', 'Acceptance criteria make stories testable', 'Prioritise with MoSCoW'],
 "A request for an SMS chatbot is marked 'Won't have this time' for version 1, keeping the launch date while recording it for version 2.",
 "Write five user stories with acceptance criteria for your product and prioritise them using MoSCoW.",
 ['Write a user story for a student checking exam results.', 'What does MoSCoW stand for?'])
L['Low-fidelity sketches, wireframes or content maps'] = (
 ['Sketch screens quickly', 'Create wireframes', 'Test structure before visual design'],
 "Low-fidelity designs focus on structure, not colours. Paper sketches and simple wireframes (boxes for images, lines for text, labelled buttons) let you explore layouts quickly and cheaply. Content maps show what goes where. Test wireframes with users early: can they find the main action? Changing a sketch takes minutes; changing a built product takes days. Mobile-first wireframes help you prioritise content for small screens.",
 ['Structure before style', 'Cheap to change, so test early', 'Start with mobile layouts'],
 "Two wireframe versions of a registration form are shown to five users; four complete the single-column version faster, so it is chosen.",
 "Create low-fidelity wireframes for at least three key screens of your product (mobile first), on paper or in {tool}, and test them with two people.",
 ['What is the main purpose of a wireframe?', 'Why design mobile screens first?'])
L['Core tools, components, layout and responsive principles'] = (
 ['Use the core features of {tool}', 'Build with reusable components', 'Apply responsive layout principles'],
 "Modern design and build tools are organised around components: reusable elements such as buttons, form fields, cards and navigation bars. Build them once with variants (normal, hover, disabled) and reuse them, so changes apply everywhere. Layout tools (frames and auto layout in design tools; flexbox and grid in CSS) arrange components consistently. Responsive design adapts layouts to screen widths: stacking columns on phones, using flexible widths and setting breakpoints. Design and test at least at phone and laptop sizes.",
 ['Reusable components with variants', 'Consistent layout systems', 'Test at phone and laptop sizes'],
 "A card component used on 12 screens gets a new corner radius; updating the main component changes all 12 instantly.",
 "In {tool}, build three reusable components (for example button, input field, card) with variants and use them in one responsive screen at phone and laptop widths.",
 ['What is a component?', 'What does responsive design mean?'])
L['Visual hierarchy, typography, colour and consistency'] = (
 ['Apply visual hierarchy to screens', 'Choose readable type and colour', 'Create a simple style guide'],
 "Visual hierarchy guides users to the most important element on each screen through size, weight, colour and spacing. Use a small type scale (for example 14, 16, 20, 28 px) with body text of at least 16 px on mobile, one or two typefaces and clear contrast. Choose a limited palette: a primary colour for actions, neutral colours for text and backgrounds, and colours for success, warning and error. A simple style guide (colours, type, spacing, components) keeps the product consistent as it grows.",
 ['One clear focal point per screen', 'Body text at least 16 px on mobile', 'A small palette with clear meanings'],
 "Using the same green for both 'Submit' buttons and success messages confuses users; actions get the brand blue and green is kept for success only.",
 "Create a one-page style guide for your product in {tool}: colours (with hex codes and roles), type scale, spacing and components.",
 ['Why keep colours for actions separate from status colours?', 'What minimum body text size is recommended on mobile?'])
L['HTML/CSS/JavaScript or design-system fundamentals as relevant'] = (
 ['Understand how web pages are built', 'Use semantic structure', 'Know the role of design systems'],
 "Web pages are built with HTML (structure and meaning: headings, paragraphs, lists, forms, buttons), CSS (presentation: layout, colours, fonts, responsive rules) and JavaScript (behaviour and interaction). Semantic HTML (using a real button element for buttons, label elements for form fields, headings in order) makes pages accessible and easier to maintain. Design systems connect design and code with shared components, tokens (colours, spacing) and rules. Whether you code or design, understanding these basics improves collaboration between designers and developers.",
 ['HTML structure, CSS presentation, JavaScript behaviour', 'Semantic HTML helps accessibility', 'Design systems share components and tokens'],
 "A clickable div styled as a button cannot be reached with the keyboard; replacing it with a real button element fixes it without extra code.",
 "Build or annotate one simple page for your product: semantic HTML structure (headings, form with labels, button) and basic CSS, or a design-system page in {tool} mapping components to their code equivalents.",
 ['What is the role of CSS?', 'Why use a label element for each form field?'])
L['Build or prototype key user journeys'] = (
 ['Build an interactive prototype or working journey', 'Connect screens into flows', 'Prepare for testing'],
 "A prototype simulates the product so users can try it before (or while) it is built. Link screens into the key user journeys from your flows, include realistic content, and show feedback states: loading, success and errors. In code, build the most important journey end to end before adding extra features. Keep the prototype focused on what you want to learn from testing.",
 ['Prototype the key journeys first', 'Include loading, success and error states', 'Use realistic content'],
 "The prototype of a loan application includes the error shown when a phone number is entered with the wrong number of digits, revealing that the message was unclear.",
 "Create an interactive prototype or working build of your product's main journey in {tool}, including at least one error state.",
 ['Why include error states in a prototype?', 'What should be prototyped first?'])
L['Test flows with representative users or peer reviewers'] = (
 ['Plan a usability test', 'Run tests without leading users', 'Record problems clearly'],
 "Usability testing watches real users try real tasks. Recruit people like your users (five is often enough to find major problems), give them task scenarios, ask them to think aloud and avoid helping or explaining. Record where they hesitate, make errors or give up, and how long tasks take. After the test, list problems with their severity (critical, major, minor) and the evidence. Peer reviews by other designers are useful but do not replace real users.",
 ['Five representative users find most major problems', 'Give tasks, do not help', 'Rate problems by severity'],
 "Three of five testers could not find how to reset a password; this is rated critical and fixed before launch.",
 "Run a usability test of your prototype with at least three people using two task scenarios. Record problems, severity and evidence.",
 ['Why should the facilitator not help users during a test?', 'How would you rate a problem that stops users completing a task?'])
L['Check mobile, keyboard, contrast, readability and errors'] = (
 ['Check designs on real mobile devices', 'Test keyboard access and contrast', 'Write helpful error messages'],
 "Test on a real low-cost phone, not only on a large monitor: tap targets should be at least about 44 by 44 pixels, text readable without zooming and pages fast on slow connections. Use only the keyboard (Tab, Enter, Space) to complete key tasks and make sure the focus is visible. Check text contrast with a contrast checker. Read content aloud for clarity. Error messages should say what went wrong and how to fix it ('Enter a phone number with 10 digits, for example 0991234567'), next to the field.",
 ['Test on a real low-cost phone', 'Complete tasks with the keyboard only', 'Errors explain what happened and how to fix it'],
 "'Invalid input' is replaced with 'Enter your date of birth as DD/MM/YYYY' placed directly under the field.",
 "Check your prototype or build on a phone, with the keyboard only and with a contrast checker. List the issues found and fix at least three.",
 ['Rewrite this error message: "Error 422".', 'What is the minimum recommended size of tap targets?'])
L['Gather feedback and prioritise improvements'] = (
 ['Collect feedback from several sources', 'Prioritise fixes by impact and effort', 'Plan the next iteration'],
 "Feedback comes from usability tests, stakeholders, support messages and analytics. Combine it into one list, merge duplicates and link each item to evidence. Prioritise by impact on users and goals versus effort to fix: high-impact, low-effort items first; critical problems before launch; nice-to-have ideas into a backlog. Share the plan so stakeholders see their feedback was considered.",
 ['One list, with evidence for each item', 'Prioritise by impact and effort', 'Keep a backlog for later ideas'],
 "An impact–effort chart shows that clarifying button labels is high impact and low effort, while adding a chatbot is high effort and uncertain impact.",
 "Combine all feedback on your product into one list, prioritise it on an impact–effort grid and decide what goes into the next iteration.",
 ['Which items should usually be fixed first?', 'What is a backlog?'])
L['Apply basic performance, privacy and security checks'] = (
 ['Check page speed and size', 'Review data collection and storage', 'Apply basic security checks'],
 "Performance matters where data is expensive: compress images, avoid huge libraries, load only what is needed and test on a slow connection. Review privacy: is every personal field necessary, is there a privacy notice, who can access the data, and how long is it kept? Basic security: HTTPS everywhere, strong admin passwords with two-factor authentication, software and plugins updated, form inputs validated on the server, access rules checked so users only see their own data, and backups in place.",
 ['Small images, fast pages on slow networks', 'Every personal field justified', 'HTTPS, 2FA, updates, server-side checks, backups'],
 "Compressing 12 homepage photos from 4 MB to 150 KB each makes the page load in seconds on 3G instead of a minute.",
 "Run a performance check (page size or load test), a privacy review of data collected, and a basic security checklist on your product. Record results and actions.",
 ['Why does page size matter for users in Malawi?', 'Name three basic security measures for a website.'])
L['Prepare files, prototype or publishable build'] = (
 ['Prepare a final prototype or build for release', 'Organise files for handover', 'Check readiness for launch'],
 "Before release, freeze the version, fix critical issues, and check it on target devices. For designs, clean up files: name screens and layers, organise components, and mark what is ready for development. For builds, make sure the production version works, the domain and HTTPS are set, forms send to the right place, and analytics and backups are configured. Use a launch checklist and keep a record of the released version.",
 ['Freeze, fix critical issues, recheck', 'Clean, named files for developers', 'Use a launch checklist'],
 "A launch checklist catches that the contact form still sends to the developer's test email address.",
 "Prepare your final prototype or build in {tool} and complete a launch-readiness checklist.",
 ['Name three items on a website launch checklist.', 'Why freeze a version before release?'])
L['Document decisions, components and maintenance needs'] = (
 ['Document design and technical decisions', 'Describe components and content rules', 'Write a maintenance guide'],
 "Documentation lets others maintain and grow the product. Record key decisions and why (for example 'single-column forms because tests showed faster completion'). Document components and styles, content rules (tone, image sizes) and technical setup (hosting, domains, accounts, how to deploy). A maintenance guide lists routine tasks (updates, backups, renewals), who does them and how often. Store passwords in a password manager, never in documents.",
 ['Decisions with reasons', 'Components, content rules and setup', 'A routine maintenance schedule'],
 "A one-page maintenance guide lists: monthly plugin updates, weekly backups checked, domain renewal every March, and who to call for hosting problems.",
 "Write documentation for your product: five key decisions, a component and content guide, and a maintenance schedule with responsibilities.",
 ['Where should passwords be stored?', 'What should a maintenance guide include?'])
L['Define analytics or monitoring indicators responsibly'] = (
 ['Choose indicators linked to success measures', 'Collect analytics responsibly', 'Review data regularly'],
 "Measure what matters for your goals, not everything. Link indicators to your success measures: task completion, sign-ups, reports submitted on time, page load time, errors. Use privacy-respecting analytics, collect the minimum, avoid tracking personal details, and tell users in a privacy notice. Combine numbers with user feedback. Set a review rhythm (for example monthly) and a person responsible for acting on what the data shows.",
 ['Indicators linked to success measures', 'Minimum, privacy-respecting tracking', 'Regular review with an owner'],
 "Instead of only counting visits, the NGO tracks how many applications are completed and where users drop off in the form.",
 "Define four indicators for your product, how each will be measured, who reviews it and how often.",
 ['Why is counting visits alone often not enough?', 'Name one way to make analytics more privacy-respecting.'])
L['Plan content updates, support and future improvements'] = (
 ['Plan ongoing content updates', 'Set up user support', 'Plan future versions'],
 "Products need care after launch. Plan who updates content and how often, with a simple calendar. Set up support: how users report problems (WhatsApp, email, form), who responds and how quickly. Keep a backlog of improvements based on feedback and data, and plan regular small releases rather than rare big ones. Include costs for hosting, domains and staff time in the budget.",
 ['A content calendar with owners', 'Clear support channel and response time', 'Small regular improvements'],
 "A cooperative's website shows produce prices; the plan assigns the secretary to update prices every Monday and the IT volunteer to review the backlog monthly.",
 "Write a post-launch plan for your product: content calendar, support process and a backlog with three future improvements.",
 ['Why are small regular releases often better than rare big ones?', 'What should a support process define?'])
L['Create a prototype or working product for a defined problem'] = (
 ['Define a capstone problem', 'Design and build a solution', 'Apply the full process'],
 "The capstone applies the whole course to a real problem for a defined user group: research, requirements, flows, wireframes, design, prototype or build, testing and iteration. Choose a problem you can access users for and solve within the time, such as a booking page for a clinic, a registration form for a training programme or a dashboard page for a cooperative. Keep scope tight and focus on one or two key journeys done well.",
 ['A real problem with accessible users', 'One or two key journeys done well', 'Apply the full process'],
 "A learner builds a mobile-first booking prototype for a hair salon in Blantyre, tested with six customers, with SMS-style confirmation messages.",
 "Write your capstone brief and produce the prototype or working product in {tool}, covering at least one complete user journey.",
 ['Why keep capstone scope tight?', 'What makes a good capstone problem?'])
L['Submit user flows, design/build artefacts and test evidence'] = (
 ['Assemble design and build artefacts', 'Provide evidence of testing', 'Show how testing changed the product'],
 "Submit the artefacts that show your process: research insights, user flows, wireframes, final designs or code repository, the prototype link or live URL, and test evidence (tasks, participants, problems found, changes made). Before-and-after screenshots showing improvements are powerful evidence of good practice.",
 ['Process artefacts, not just the final screen', 'Test evidence with changes made', 'Before-and-after comparisons'],
 "A submission shows a confusing first checkout screen, the test notes, and the improved version that all five testers completed.",
 "Submit your capstone artefacts: flows, wireframes, final design or build, prototype link and test evidence with before-and-after changes.",
 ['Why include before-and-after screenshots?', 'List four artefacts that show a design process.'])
L['Explain accessibility, privacy, technical choices and limitations'] = (
 ['Explain accessibility measures taken', 'Explain privacy and security choices', 'State technical choices and limitations'],
 "Write a short technical and ethical explanation of your solution: accessibility measures (contrast, labels, keyboard, text size), privacy choices (what data is collected, why, how it is protected), security basics, technical choices (tools, hosting, why they suit the users and budget) and limitations (what is not done yet, known issues, risks). Honest limitations build trust and guide future work.",
 ['Accessibility measures listed', 'Privacy and security choices explained', 'Honest limitations and risks'],
 "'The prototype meets contrast and label requirements; offline use is not yet supported, which may limit use in areas with weak network.'",
 "Write a 400 to 600 word explanation of accessibility, privacy, technical choices and limitations for your capstone.",
 ['Why state limitations openly?', 'Name two privacy choices you could explain.'])
L['Present solution, feedback and iteration plan'] = (
 ['Present the solution to stakeholders', 'Share feedback and results', 'Propose an iteration plan'],
 "Present your solution as a story: the problem and users, insights from research, the solution (demo the key journey), what testing showed and what you changed, and what should happen next. End with a concrete iteration plan: the top three improvements, who would do them, and how success will be measured. Reflect on what you learned about yourself as a designer or developer.",
 ['Problem, insight, solution, evidence, next steps', 'Demo the key journey', 'A concrete iteration plan'],
 "A learner demonstrates booking an appointment in 40 seconds, shares that test completion rose from 3 of 5 to 5 of 5 after changes, and proposes SMS reminders next.",
 "Prepare a 5 to 8 slide presentation or 5-minute walkthrough of your capstone and a 200 to 300 word reflection.",
 ['What should an iteration plan contain?', 'Why demo the key journey rather than every screen?'])

Q = {}
Q[1] = [
 ('single', 'Which is a measurable success measure?', ['80% of field officers submit reports on time each month', 'The app is nice', 'Users love it', 'It is modern'], 0, 'It can be counted and checked.'),
 ('tf', 'Maintenance and hosting costs should be planned from the start of a project.', True, 'Many products fail after launch without this.'),
 ('multi', 'Which are basic accessibility practices? (choose all that apply)', ['Sufficient colour contrast', 'Labels on form fields', 'Keyboard access', 'Very small text to fit more'], [0, 1, 2], 'Small text reduces accessibility.'),
 ('single', 'How many users are often enough to uncover most major usability problems in a round of interviews or tests?', ['About five', 'At least 500', 'One', 'None'], 0, 'Small rounds reveal most big issues; repeat after changes.'),
 ('single', 'Secret keys should be stored:', ['In secure server-side settings, never in public website code', 'In the HTML', 'In a public document', 'In the page title'], 0, 'Public code can be read by anyone.'),
]
Q[2] = [
 ('single', 'A user flow shows:', ['The steps a user takes to complete a task', 'The colour palette', 'Server costs', 'The logo'], 0, 'Flows include steps, decisions and errors.'),
 ('single', 'Which is a well-formed user story?', ['As a field officer, I want to save reports offline, so that I do not lose data', 'Make it fast', 'Database', 'Blue buttons'], 0, 'It names the user, need and reason.'),
 ('single', 'In MoSCoW prioritisation, "W" means:', ["Won't have this time", 'Will have', 'Website', 'Wireframe'], 0, "It marks items out of scope for now."),
 ('tf', 'Wireframes should focus on final colours and photos.', False, 'Wireframes focus on structure.'),
 ('single', 'Why design mobile screens first?', ['It forces prioritising essential content for small screens', 'Phones are never used', 'It is required by law', 'It removes testing'], 0, 'Mobile-first clarifies priorities.'),
]
Q[3] = [
 ('single', 'Which language controls the structure and meaning of a web page?', ['HTML', 'CSS', 'JPEG', 'SQL only'], 0, 'HTML defines structure.'),
 ('single', 'A component in a design system is:', ['A reusable element such as a button or card', 'A server', 'A password', 'A user'], 0, 'Components are reused across screens.'),
 ('tf', 'Using a real button element instead of a styled div improves keyboard accessibility.', True, 'Native elements are focusable and keyboard operable.'),
 ('single', 'Responsive design means:', ['Layouts adapt to different screen sizes', 'Pages respond to emails', 'The site is always fast', 'Only desktop is supported'], 0, 'Layouts change with screen width.'),
 ('single', 'What minimum body text size is generally recommended on mobile?', ['About 16 px', '8 px', '4 px', '60 px'], 0, 'Smaller text is hard to read on phones.'),
]
Q[4] = [
 ('single', 'During a usability test, the facilitator should:', ['Give tasks and observe without helping', 'Explain every screen first', 'Complete the task for the user', 'Argue with the user'], 0, 'Helping hides real problems.'),
 ('single', 'Which error message is best?', ['Enter a phone number with 10 digits, for example 0991234567', 'Error 422', 'Invalid input', 'Something happened'], 0, 'It explains what is wrong and how to fix it.'),
 ('tf', 'Testing only on a large desktop monitor is enough for mobile users.', False, 'Test on real, low-cost phones.'),
 ('single', 'Which items should usually be fixed first?', ['High impact and low effort', 'Low impact and high effort', 'Only the designer’s favourites', 'None'], 0, 'They give most value quickly.'),
 ('multi', 'Basic website security measures include: (choose all that apply)', ['HTTPS', 'Two-factor authentication for admins', 'Keeping software updated', 'Sharing the admin password widely'], [0, 1, 2], 'Passwords must stay private.'),
]
Q[5] = [
 ('single', 'Where should passwords for a project be stored?', ['In a password manager', 'In the documentation file', 'In the website footer', 'In a group chat'], 0, 'Password managers keep them secure.'),
 ('single', 'Which indicator best reflects success for an application form?', ['Number of completed applications and drop-off points', 'Number of colours used', 'Page title length', 'Server name'], 0, 'It links directly to the goal.'),
 ('tf', 'A launch checklist helps catch issues such as forms sending to a test email address.', True, 'Checklists prevent common mistakes.'),
 ('single', 'A maintenance guide should list:', ['Routine tasks, who does them and how often', 'Only the logo files', 'User passwords', 'Nothing after launch'], 0, 'This keeps the product working.'),
 ('single', 'Responsible analytics means:', ['Collecting the minimum and explaining it in a privacy notice', 'Tracking everything about every user', 'Selling user data', 'Hiding tracking'], 0, 'Respect for users and the law.'),
]
Q[6] = [
 ('single', 'A good capstone scope is:', ['One or two key journeys done well', 'Every feature imaginable', 'Only a logo', 'No user testing'], 0, 'Focus allows quality and testing.'),
 ('single', 'Before-and-after screenshots in a submission show:', ['How testing led to improvements', 'The designer’s holiday', 'Server costs', 'Nothing useful'], 0, 'They provide evidence of iteration.'),
 ('tf', 'Stating limitations openly reduces trust in your work.', False, 'Honest limitations build trust.'),
 ('multi', 'An iteration plan should include: (choose all that apply)', ['Top improvements', 'Who will do them', 'How success will be measured', 'A promise of no further changes'], [0, 1, 2], 'Plans guide next steps.'),
 ('single', 'When presenting the solution, you should mainly:', ['Demo the key user journey', 'Show every screen in detail', 'Read the code aloud', 'Skip the problem'], 0, 'The key journey shows value quickly.'),
]
EXAM = Q[1][:3] + Q[2][:3] + Q[3][:3] + Q[4][:3] + Q[5][:3] + [
 ('essay', 'Scenario: A district youth office wants young people to register for skills programmes online. Most use low-cost Android phones with limited data. Describe how you would approach this in {tool}: research, key requirements, user flow, design decisions for mobile and accessibility, testing, privacy and security, and what you would measure after launch.', 'Marked by the instructor. Look for: user research; clear requirements with priorities; a simple flow; mobile-first and low-data design; accessibility (labels, contrast, text size); usability testing; minimal data collection with consent and security basics; meaningful indicators.'),
]
