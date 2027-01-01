// ---------------------------------------------------------------------
// Default legal documents.
// You can edit these in the admin dashboard → Site Settings → Legal pages.
// The Terms of Service are in parts: General terms plus one part for each
// division (estemsol, estemsol edu, estemart, EstemGIS).
//
// Simple formatting:
//   ## Heading          → section heading
//   - item              → bullet point
//   blank line          → new paragraph
//   **bold**            → bold text
// Placeholders filled in from Site Settings:
//   {{brand}} {{email}} {{phone}} {{whatsapp}} {{location}}
// ---------------------------------------------------------------------

export type LegalKey = 'terms' | 'privacy' | 'refund';

export const LEGAL_LAST_UPDATED = '31 December 2026';

/** The Terms of Service come in parts: General terms for all of estemsol, plus one part per division. */
export type TermsPart = 'general' | 'web' | 'edu' | 'market' | 'gis';
export const TERMS_PARTS: { key: TermsPart; label: string; short: string; covers: string; division: 'web' | 'edu' | 'market' | 'gis' }[] = [
  { key: 'general', label: 'General terms', short: 'General', covers: 'Accounts, acceptable use, liability and the rules that apply everywhere on estemsol.', division: 'web' },
  { key: 'web', label: 'estemsol: projects and consultancy', short: 'estemsol', covers: 'Websites, apps, systems, dashboards, design, GIS projects and other work we deliver for you.', division: 'web' },
  { key: 'edu', label: 'estemsol edu: courses and training', short: 'estemsol edu', covers: 'Online courses, corporate workshops, mentorship, certificates and instructors.', division: 'edu' },
  { key: 'market', label: 'estemart: the marketplace', short: 'estemart', covers: 'Hiring freelancers, quotes, protected payment, the Joboard, reviews and disputes.', division: 'market' },
  { key: 'gis', label: 'EstemGIS: maps, data and tools', short: 'EstemGIS', covers: 'The map explorer, open data, the AI map maker, analysis tools, My data and community data.', division: 'gis' },
];

const GENERAL_TERMS = `These General Terms apply to everything {{brand}} ("we", "us") provides through this website and directly. {{brand}} has four divisions, each with its own part of these Terms:
- **estemsol**: consultancy and project work (websites and mobile apps, management systems, dashboards, graphics design and GIS projects);
- **estemsol edu**: the training academy (online courses, corporate workshops and mentorship);
- **estemart**: the online marketplace where clients hire freelancers and pay through {{brand}};
- **EstemGIS**: the geospatial division, with the free map explorer, open data catalogue, AI map maker, analysis tools and GIS services.

When you use a division, its part applies together with these General Terms. If they differ, the division's part applies to that service. Our Privacy Policy and Cancellation & Refund Policy are part of these Terms.

By creating an account, requesting a quote, registering for a course, using the marketplace or using EstemGIS, you agree to these Terms.

## 1. Accounts
- One account works across all of {{brand}}. You can be a student, instructor, freelancer, client or EstemGIS user, or several of these.
- Give accurate information and keep it up to date.
- Keep your password private. You are responsible for what happens in your account. Tell us at once if you think someone else has used it.
- One account per person. Accounts may not be sold or shared.
- For security, we keep a record of sign-in times. Only the {{brand}} owner can see it.
- We may suspend or close an account that breaks these Terms, gives false information, or is used to harm others. You can ask us to close your account at any time.

## 2. Prices and payments
- All prices are in **Malawi Kwacha (MWK)** unless stated otherwise.
- We issue a numbered invoice and receipt for every payment. Use the invoice number as your payment reference.
- We do not ask for card numbers or mobile money PINs, and our team will never ask for them.

## 3. WhatsApp and other messages
If you turn on WhatsApp updates, we send messages about your own registrations, projects and requests, for example a new quote, a confirmed payment or approved work. We don't send advertising this way. You can turn WhatsApp updates off at any time in your account.

## 4. Acceptable use
Don't use this website to break the law, harass anyone, send spam, upload harmful files, copy other people's work, collect other users' contact details for marketing, or interfere with the website's security. Don't try to get around limits we set, such as daily limits on tools. We may remove content and suspend accounts that do.

## 5. Ratings and reviews
- Only people who used a service can rate it: students who took a course, and clients who paid through {{brand}} and approved a freelancer's work. Reviews show your first name and last initial.
- Reviews must be honest and about your own experience. No insults, threats, personal information, advertising, or reviews written for payment or in exchange for a favour.
- We don't edit reviews. We may hide a review that breaks these rules, and its stars then stop counting. We don't hide honest criticism.
- Rankings use a fair score that balances the average rating with the number of ratings. Nobody can pay for a higher position.

## 6. Confidentiality
We keep your business information, data and login details confidential and use them only to deliver the service you asked for. Freelancers and instructors must do the same with anything clients and students share with them. We are happy to sign a separate confidentiality agreement (NDA) on request.

## 7. Limitation of liability
We provide our services with reasonable skill and care. To the extent the law allows:
- our total liability for any claim relating to a project, course or paid service is limited to the amount paid to {{brand}} for it;
- for marketplace projects, the freelancer is responsible for their work, and our responsibility is limited to handling the payment we hold (see the estemart terms);
- free tools, such as the EstemGIS explorer, are provided "as is", without any guarantee (see the EstemGIS terms);
- we are not liable for indirect losses such as lost profits, lost data or lost business opportunities.

## 8. Third-party services
Parts of this website rely on other companies, for example hosting, databases, map and satellite data providers, AI providers and WhatsApp. They have their own terms and may sometimes be unavailable. We tell you when a service is not responding instead of hiding it.

## 9. Governing law
These Terms are governed by the laws of the Republic of Malawi. We will always try to resolve disagreements by talking first. If that fails, disputes will be handled by the courts of Malawi.

## 10. Changes to these Terms
We may update these Terms from time to time, and the date at the top of this page shows the latest version. The version on this page when you accept a quote, register for a course or start a marketplace project applies to that project or course.

## 11. Contact
Questions about these Terms? Contact us at {{email}}, {{phone}}, or via the contact page.`;

const WEB_TERMS = `These terms apply to consultancy and project work by {{brand}}: websites and mobile apps, management systems, dashboards, graphics design, GIS and map creation, and other work we deliver for you, including GIS services requested through EstemGIS. They add to the General Terms.

## 1. Quotes and agreements
- Every project with {{brand}} starts with a written quote or proposal describing the scope, deliverables, timeline and price.
- Our quotes are valid for **30 days** from the date they are issued, unless the quote says otherwise.
- Work only begins after you accept the quote (in writing, by email, WhatsApp or online) and the deposit is received.
- Anything not listed in the accepted quote is outside the scope and will be quoted separately.

## 2. Payment
- Unless agreed differently, we require a **50% deposit** before work starts and the **remaining 50% on completion**, before final files, source code or system access are handed over.
- Larger projects may be split into milestones, with a payment due at each milestone.
- If a payment is more than **14 days late**, we may pause work until it is settled.

## 3. Third-party costs
Some projects need services from other companies, such as domain names, web hosting, cloud databases, map or satellite data, paid plugins, app store fees, SMS, WhatsApp or email services, stock photos and fonts. Unless the quote says they are included, these costs are paid by the Client. Accounts for these services should be registered in the Client's name wherever possible.

## 4. Your responsibilities as our client
- Provide the content, data, logos, photos and information needed for the project on time.
- Make sure you own, or have permission to use, everything you send us. You are responsible for any claims arising from materials you supply.
- Give feedback and approvals promptly, using the review room where we share previews. Timelines move back by the time we spend waiting for your input.
- Check all work carefully before final approval, including spelling, figures, contact details and data.

If a project is left without a response from the Client for more than **30 days**, we may treat it as on hold. Restarting it may require a new timeline and a restart fee.

## 5. Revisions, previews and approval
- Each package includes the number of revision rounds stated in the quote.
- Previews in the review room are watermarked and for review only. They may not be used, printed or published.
- Approving the work in the review room means you accept it as final. Final files are released through the review room once the work is approved **and** fully paid.
- Extra revisions, or changes requested after approval, are charged separately. A new feature or a change in direction counts as new work and will be quoted separately.

## 6. Timelines and delivery
Timelines in quotes are good-faith estimates based on the agreed scope and on receiving your content and feedback on time. We are not responsible for delays caused by late content, late payment, third-party services, power or internet outages, or events beyond our control.

## 7. Ownership and intellectual property
- After **full payment**, you own the final approved deliverables made specifically for you (for example, your final logo files, designs, maps and the custom code of your system).
- Until full payment is received, all work remains the property of {{brand}}.
- We keep ownership of our own tools, templates, code libraries and know-how used to build your project. You receive a permanent licence to use them as part of your deliverables.
- Open-source software and open data included in a project remain under their own licences.
- Unused concepts, drafts and alternative designs remain our property.
- We may show completed work in our portfolio and on social media, unless you ask us not to in writing or we have signed a confidentiality agreement.

## 8. Websites, apps and systems
- After launch, we fix bugs in the work we delivered for free for **30 days**. A bug is something that does not work as agreed in the quote.
- New features, content updates, and problems caused by changes made by others are not covered, but can be handled through a maintenance plan or a separate quote.
- We are not responsible for downtime or data loss caused by hosting providers or other third-party services. The Client should keep backups or include a backup plan in their maintenance agreement.

## 9. GIS, maps and data projects
Maps, spatial analysis and dashboards depend on the quality of the source data, much of which comes from third parties or from the Client. Unless the quote clearly says otherwise, our maps and analysis are for **planning, research and communication purposes**. They are not survey-grade measurements or legal boundary definitions, and should not be the only basis for legal, safety-critical or emergency decisions. Each dataset keeps its own licence, and maps we deliver show their sources.

## 10. Ending a project
Either party may end a project with written notice. The Client pays for all work completed up to that date, plus any third-party costs already committed. Deposits are handled as described in our Cancellation & Refund Policy. We may end a project immediately if someone asks for anything unlawful or treats others abusively.`;

const EDU_TERMS = `These terms apply to **estemsol edu**, the {{brand}} training academy: individual online courses, corporate workshops and mentorship. They add to the General Terms.

## 1. Courses and registration
- **Individual courses** are for one person. **Corporate workshops** are for organisations, usually groups of more than 10, and are quoted separately.
- Courses, workshops and mentorship must be paid in full before the course or session starts, unless agreed otherwise in writing.
- A registration is confirmed once we confirm your payment. Class links are then shared in your student account.

## 2. Classes and materials
- Class links, recordings and materials are for the registered student only. Please don't share them. We may remove access if they are shared.
- Instructors may set assignments, grade work and chat with the class in the online classroom. Be respectful to instructors and other students.
- Training materials remain the property of {{brand}} or the instructor, and are for your own learning. They may not be resold or shared publicly without permission.
- Course dates, times and instructors may change. If we change or cancel a course, you can choose a new date or a refund, as described in our Cancellation & Refund Policy.

## 3. Certificates
**Certificates** are issued only by {{brand}}, after the instructor confirms that you completed the course requirements. Each certificate can be verified online. We may cancel a certificate obtained through false information or by copying someone else's work. An estemsol edu certificate confirms that you completed an estemsol edu course. It is not a university degree, diploma or other university award, and it does not give university credit or student status.

## 4. AI tools
AI tools taught in our courses may produce incorrect results. Participants remain responsible for checking AI-generated work before using it.

## 5. Instructors
- Instructors teach only the courses {{brand}} has approved them for. We may change or remove an approval at any time.
- Instructors must teach the agreed content, treat students fairly and respectfully, and keep students' work and personal details private. Student information may be used only for teaching that course.
- Course content instructors build in the course builder may be published only after {{brand}} approves it.
- Payment terms for instructors are agreed separately in writing.`;

const MARKET_TERMS = `These terms apply to **estemart**, the {{brand}} online marketplace and Joboard. They add to the General Terms.

## 1. How estemart works
- estemart lets clients find freelancers, post jobs on the Joboard, request quotes and pay safely. Each freelancer is an **independent professional**, not an employee or agent of {{brand}}.
- The agreement for the work (scope, price, delivery time) is between the client and the freelancer, as set out in the quote the client accepts on this website.
- We review every freelancer profile before it is published. Reviewing a profile is not a guarantee of the freelancer's work. Clients should read the profile, portfolio and reviews before hiring.
- **Protected payment:** when a client accepts a quote, we issue an invoice. The client pays {{brand}}, not the freelancer. We collect the payment on the freelancer's behalf, and paying us counts as paying the freelancer. We hold it until the client approves the final work, then pay the freelancer.
- The freelancer starts work only after we confirm the payment. Previews are shared in the project's review room, and final files unlock for the client once the work is approved and paid.
- **Fees:** we currently charge no marketplace fee to clients or freelancers. If we introduce a fee, we will give at least **30 days' notice** on this page, and it will never apply to a quote already accepted.

## 2. Rules for freelancers
- Your profile, portfolio, skills and contact details must be true and your own. Only upload work you made or have permission to show.
- Quote clearly, including everything the client will receive and the delivery time. Deliver what you quoted, on time, and keep the client informed through the project messages.
- Start work only after {{brand}} confirms the payment. Share previews and final files through the review room, not outside it.
- Don't ask clients to pay you directly for work found through this website. Payments made outside {{brand}} are not protected.
- Once the client has paid in full and approved the work, ownership of the final deliverables passes to the client, unless the accepted quote says otherwise. Until then, the work remains yours.
- You are responsible for your own taxes and business registration.
- We pay you the amount the client paid for your project, usually within **7 working days** of the client's approval, by mobile money or bank transfer to the details on your profile. Payment may be held while a reported problem is resolved (section 4).

## 3. Rules for clients
- Describe what you need clearly, and pay the invoice through {{brand}} using the invoice number as the reference. Tell us the payment reference in My marketplace so we can confirm it quickly.
- Review previews and reply within a reasonable time. Use "Request changes" for revisions included in the quote, and "Approve" only when you are happy. Approval releases the payment to the freelancer.
- If you don't respond for **14 days** after the freelancer has delivered the final work, and we have reminded you, {{brand}} may review the work against the accepted quote and approve it on your behalf, so the freelancer is paid for finished work.
- Don't use the freelancer's work before it is approved and paid, and don't ask the freelancer to work outside the accepted quote without a new quote.

## 4. Problems and disputes
- If something goes wrong, either side can choose **Report a problem** in My marketplace. This puts the freelancer's payment on hold.
- We look at the accepted quote, the project messages, the previews and the files, and may ask both sides for more information.
- We then decide fairly. We may ask for revisions, release the payment, refund the client in part or in full (see our Cancellation & Refund Policy), or split the payment according to the work done.
- Our decision settles the payment held by {{brand}}. It does not remove any legal rights either side may have against the other.

## 5. Payments outside {{brand}}
Payments made directly between a client and a freelancer are not protected, and we cannot help recover them. Accounts that repeatedly try to move paid work outside {{brand}} may be suspended.

## 6. The Joboard
Job posts must describe real work, with an honest budget and no request for payment from freelancers to apply. We may remove posts that break these rules.`;

const GIS_TERMS = `These terms apply to **EstemGIS**, the {{brand}} geospatial division: the map explorer, data catalogue, AI map maker, analysis tools, My data, community data, saved maps and map exports. They add to the General Terms. Paid GIS work (maps, analysis, field data collection, web maps and dashboards made for you) follows the estemsol projects terms.

## 1. What EstemGIS is for
EstemGIS brings open boundaries, national and global datasets and simple analysis tools together in one map, so you can explore, study and communicate about places in Malawi and the region. Most of it is free to use without an account; saving maps and keeping your own data need a free account.

## 2. Not for emergencies or forecasts
- EstemGIS does **not** forecast floods, droughts or other hazards. Layers are labelled as observed, modelled, community-mapped or worked out in your browser, so you can tell what each one is.
- Maps and results are for **planning, research, learning and communication**. They are not survey-grade measurements or legal boundary definitions.
- Do not rely on EstemGIS as the only basis for legal, safety-critical or emergency decisions. In an emergency, follow official guidance from the Department of Disaster Management Affairs (DoDMA) and other authorities.

## 3. Open data, sources and licences
- Each layer shows its source, date, licence and limitations. The data belongs to its publishers, and their licence applies, not ours.
- When you share, print or publish a map, keep the source credits shown on it. Our map exports include them for you.
- Some sources allow **non-commercial use only** (for example the Sentinel-2 cloudless basemap). Check a layer's licence before using it in paid or commercial work.
- Open data, including OpenStreetMap, is not complete or error-free. An empty area may simply be unmapped.
- Third-party services may be slow or unavailable. EstemGIS reports this instead of showing old or made-up results.

## 4. Analysis tools
Analyses run in your browser on the layers loaded on the map. Distances are straight lines unless stated, catchments assume people use the nearest facility, and results depend on how complete the data is. Every result says how it was worked out. Check results before using them in reports or decisions.

## 5. The AI map maker
- The AI map maker turns a short description into a map from EstemGIS layers. Only your typed request, with email addresses and phone numbers removed, and the list of available layers are sent to our AI provider. Your request text is not stored by us.
- **Do not type personal or confidential information** into it.
- AI can misunderstand a request. Check the map it makes; you can undo it.
- There is a daily limit on AI maps for each person.

## 6. My data and community data
- You can add your own facilities, points, lines and areas, or import files. You are responsible for what you add: it must be yours or used with permission, lawful, and accurate to the best of your knowledge.
- Do not add other people's personal information (for example names, phone numbers or home locations of private individuals) without their consent.
- Your data is **private** unless you choose to share it by link or make it **public**. Public data appears in Community data and can be seen and used by anyone, and is marked as not checked by EstemGIS.
- By sharing data by link or publicly, you allow {{brand}} to store it and show it to the people you shared it with. You keep ownership. You can change the sharing or delete your data at any time.
- We may hide shared data that breaks these terms or the law.

## 7. Saved maps and exports
Maps and exports you make are yours to use, subject to the licences of the data in them and keeping their source credits.

## 8. Fair use
Use EstemGIS through its normal tools. Do not use it to bulk-download or scrape the services it connects to, and respect the usage policies of providers such as OpenStreetMap and Nominatim. We may limit use that puts these services at risk.

## 9. No guarantee
The free EstemGIS tools are provided "as is". We work to keep them accurate and available, but we cannot guarantee that every layer, result or service is complete, correct or available at all times.`;

export const DEFAULT_TERMS_PARTS: Record<TermsPart, string> = {
  general: GENERAL_TERMS,
  web: WEB_TERMS,
  edu: EDU_TERMS,
  market: MARKET_TERMS,
  gis: GIS_TERMS,
};

export const DEFAULT_PRIVACY = `This Privacy Policy explains what personal information {{brand}} ("we", "us") collects through this website and our services, why we collect it, who can see it, and how we protect it. It covers all four divisions: estemsol, estemsol edu, estemart and EstemGIS.

## 1. Information we collect
- **Inquiries and registrations:** your name, email address, phone or WhatsApp number, organisation, and the details you write in our project, course or workshop forms.
- **Accounts:** your name, email address, phone number, account type (student, instructor, freelancer or client), and the times you sign in.
- **Freelancer profiles:** your display name, photo, headline, skills, services, prices, background, location, contact details and portfolio PDF.
- **Courses:** your registrations, payment status, assignments, submissions, grades, class chat messages and certificates.
- **Marketplace projects:** job posts, requests, quotes, project messages, previews, final files, ratings and reviews.
- **EstemGIS:** maps you save, data you add in My data (with the sharing you choose), and requests to the GIS team. If you use the AI map maker, we keep only a count of how many maps you made each day, not what you typed.
- **Payments:** amounts, payment methods and the transaction references you give us, plus the invoices and receipts we issue. We do not collect card numbers or mobile money PINs.
- **Technical information:** like any website, the servers that host this site may record basic technical data such as your browser type and IP address.

## 2. How we use your information
- To reply to inquiries, prepare quotes, and deliver projects, courses and certificates.
- To run your account and the online classroom.
- To run the marketplace: show freelancer profiles, pass requests and quotes between clients and freelancers, confirm payments, pay freelancers and handle reported problems.
- To run EstemGIS: keep your saved maps and My data, show data you chose to share, and apply the daily limit on AI maps.
- To send invoices and receipts, and keep business records.
- To contact you about your registration, project or account, including by WhatsApp if you turn WhatsApp updates on.
- To keep the website safe, for example by spotting unusual sign-ins and preventing fake reviews.

We do **not** sell or rent your personal information, and we do not send marketing messages unless you ask us to.

## 3. What other people can see
- **Everyone:** approved freelancer profiles (name, photo, headline, skills, services, background, location and portfolio PDF), open job posts (title, description, budget and the client's name), course ratings, and reviews. Reviews show only your first name and last initial.
- **Signed-in users:** a freelancer's phone number, email, WhatsApp and website.
- **The other side of a project:** clients and freelancers see each other's requests, quotes and project messages. Instructors see the names, assignments and messages of students in their own course.
- **EstemGIS data you share:** people with the link can see data you share by link; anyone can see data you make public, with your display name. Private data is seen only by you.
- **The {{brand}} team:** authorised admins can see what is needed to run the website and the marketplace. Only the owner can see sign-in records and the list of all accounts.

## 4. WhatsApp messages
If you turn on WhatsApp updates, we send messages about your own registrations and projects through the **WhatsApp Business Platform (Meta)**. Meta receives your WhatsApp number and the message text to deliver it, under Meta's own privacy policy. You can turn WhatsApp updates off at any time in My marketplace. We keep a record of the messages sent so we can check they were delivered.

## 5. The AI map maker
When you describe a map, only your typed request, with email addresses and phone numbers removed first, and the list of available map layers are sent to our AI provider (currently Google Gemini, through our own server) to choose the layers. We do not store or log your request text. Please don't type personal or confidential information into it.

## 6. Maps and location
Map tiles, place search and map data are loaded from open services such as OpenStreetMap, Esri, NASA and the Copernicus programme, which receive the usual technical details of a web request (such as your IP address). Place searches are sent to OpenStreetMap's search service. If you use "Show my location", your browser shares your position with the map on your device only; we do not store it unless you save a map centred there.

## 7. Where your information is stored
Your information is stored securely with our database and file storage provider (**Supabase**), which may keep data on servers outside Malawi. Previews in review rooms are watermarked, and final project files are kept private until the work is approved and paid. This website is hosted on **GitHub Pages**. Messages to WhatsApp go through Meta.

## 8. Cookies and browser storage
This website does not use advertising or tracking cookies. It uses your browser's storage to keep you signed in, to remember your choices (such as the light or dark look and map export settings), and to save a copy of the page content so that pages load faster on your next visit. Fonts are loaded from Google Fonts. Links to Facebook, WhatsApp and other platforms take you to those services, which have their own privacy policies.

## 9. Sharing your information
We share your information only:
- with the people described in section 3, as needed for your course or project;
- with service providers we use to run our business (for example hosting, database, storage, AI and WhatsApp messaging providers), and only as much as they need;
- when the law requires it, or to deal with fraud or abuse.

## 10. Client project data
Data you give us or a freelancer for a project (for example customer lists, survey data or GIS datasets) is used only for that project. We do not use it for any other purpose. On request at the end of a project, we will return it and delete our copies, except where we must keep records by law.

## 11. How long we keep information
- Inquiries and unpaid registrations: up to **24 months**.
- Accounts: for as long as your account is open. When an account is closed, we delete or anonymise its personal details within **90 days**, except what we must keep.
- Invoices, receipts, payouts and certificate records: as long as the law requires, and certificate records for as long as certificates need to be verified.
- Sign-in records: for a limited period, for security.
- EstemGIS saved maps and My data: until you delete them or close your account.

## 12. Your rights
You can ask us to:
- tell you what personal information we hold about you;
- correct information that is wrong (you can also edit your profile yourself);
- delete your information or close your account, where we are not required to keep it;
- stop sending you WhatsApp updates.

To make a request, contact us at {{email}}.

## 13. Security
We use secure (HTTPS) connections, access controls, private storage for final files, and trusted providers to protect your information. No system is completely secure, but we take reasonable steps to protect your data and will let you know if a breach affects you.

## 14. Children
Our services are intended for adults and organisations. Course participants under 18 must be registered by a parent, guardian or school. Marketplace accounts are for people aged 18 or over.

## 15. Changes to this policy
We may update this policy from time to time. The latest version, and the date it changed, will always be on this page.

## 16. Contact
{{brand}}, {{location}}. Email: {{email}}. Phone: {{phone}}.`;

export const DEFAULT_REFUND = `This policy explains what happens if you need to cancel or change a project, course or marketplace project with {{brand}}, in any of our divisions. It is part of our Terms of Service. The free EstemGIS tools involve no payment, so nothing here applies to them.

## 1. estemsol and EstemGIS projects (websites, apps, systems, GIS, maps, dashboards, design)
- **Before work starts:** if you cancel within **48 hours** of paying the deposit and before any work has begun, we refund the deposit in full.
- **After work starts:** the deposit is non-refundable, because it covers time already set aside and work already done.
- **Cancelling part-way through:** you pay for the work completed up to the cancellation date. If that is more than the deposit, the difference is due. If it is less, we refund the difference.
- **Third-party costs** already paid on your behalf (domains, hosting, data, licences) cannot be refunded by us.
- Once final files, source code or a system have been delivered and approved, the project is complete and is not refundable.

## 2. estemsol edu: individual online courses
- **Cancel 48 hours or more before the first class:** full refund, or a free move to a later intake.
- **After the first class, before half of the course has taken place:** a **50% refund**, or a free move to a later intake.
- **After half of the course has taken place:** no refund. You may move once to a later intake if there is space.
- **If we cancel or move a course:** you choose a full refund or a place on the new dates at no extra cost.
- Certificates are issued only after the course requirements are completed. An unfinished course is not a reason for a refund, but you can ask to join a later intake to finish it.
- Class access is personal. If class links are shared, access may be removed without a refund.

## 3. estemsol edu: corporate workshops and mentorship sessions
- **Cancel or reschedule 48 hours or more before the session:** free reschedule, or a full refund.
- **Less than 48 hours before:** one free reschedule to another available date. No refund.
- **No-show without notice:** the session fee is not refundable.
- **Group or organisation bookings:** you may send different participants at no extra cost, if you tell us before the session.
- **If we cancel** (for example due to illness or a power outage): you choose a full refund or a new date at no extra cost.

## 4. estemart marketplace projects
The client's payment is held by {{brand}} until the client approves the work, so refunds come from the payment we hold.
- **Before a quote is accepted:** the client can cancel the request and the freelancer can decline it in My marketplace.
- **Quote accepted, payment not yet confirmed:** tell us through **Report a problem** and we will cancel the project. Nothing has been paid, so nothing is refunded.
- **Paid, but the freelancer has not shared any work:** if the client cancels, or the freelancer withdraws, the client gets a **full refund**.
- **The freelancer doesn't deliver:** if no previews have been shared **7 days** after the delivery time in the accepted quote, the client can ask for a **full refund**.
- **Work shared, but not as agreed:** before approving, the client should use "Request changes" or **Report a problem**. We review the quote, messages and previews, and may ask for revisions, refund part of the payment for work not done, or refund it in full.
- **After the client approves the work:** the payment is released to the freelancer and is **not refundable** through {{brand}}.
- Payments made directly to a freelancer, outside {{brand}}, are not covered by this policy.

## 5. If you are not satisfied
Tell us as soon as possible. We will always try to fix the problem first, through revisions or extra support within the agreed scope.

## 6. How refunds are paid
Approved refunds are paid within **14 days**, using the original payment method (mobile money or bank transfer) wherever possible. Bank or mobile money transfer charges may be deducted. We confirm every refund in writing.

## 7. How to cancel
- **Our projects and courses:** send your cancellation in writing to {{email}} or via WhatsApp at {{whatsapp}}. The date we receive your message is the cancellation date.
- **Marketplace projects:** before a quote is accepted, cancel or decline the request in My marketplace. After that, use **Report a problem** on the project, or contact us, and we will handle the cancellation and any refund.`;

export const LEGAL_PAGES: { key: LegalKey; label: string; href: string }[] = [
  { key: 'terms', label: 'Terms of Service', href: 'terms.html' },
  { key: 'privacy', label: 'Privacy Policy', href: 'privacy.html' },
  { key: 'refund', label: 'Cancellation & Refund Policy', href: 'refund.html' },
];
