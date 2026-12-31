// Portfolio projects now come from the dashboard (Supabase table: projects).
// Pricing & FAQs below are only used as a fallback if Supabase is not reachable.

export interface PricingTier {
  id: string;
  name: string;
  subtitle: string;
  projectPrice: string;
  retainerPrice: string;
  popular?: boolean;
  ctaLabel: string;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'training-advisory',
    name: 'IT, AI Training & Mentorship',
    subtitle: 'Hands-on staff upskilling, AI workflows & 1-on-1 technical mentorship',
    projectPrice: 'MWK 350,000+',
    retainerPrice: 'MWK 280,000',
    ctaLabel: 'Book Session',
    features: [
      'Practical IT & applied AI workshops for teams',
      '1-on-1 technical mentorship & architecture reviews',
      'Custom curriculum, templates & workflow guides',
      'Post-training Q&A and implementation check-ins',
    ],
  },
  {
    id: 'web-gis-dashboard',
    name: 'Websites, GIS & Dashboards',
    subtitle: 'Custom web platforms, interactive GIS maps & live analytics dashboards',
    projectPrice: 'MWK 1,200,000+',
    retainerPrice: 'MWK 960,000',
    popular: true,
    ctaLabel: 'Start Build',
    features: [
      'Responsive website, web portal, or interactive GIS map',
      'Real-time executive & operational KPI dashboards',
      'Spatial layers, database setup & clean deployment',
      'Documentation & team handover walkthrough',
    ],
  },
  {
    id: 'systems-mobile',
    name: 'Management Systems & Mobile Apps',
    subtitle: 'Custom organisation management systems, mobile apps & ongoing support',
    projectPrice: 'MWK 3,500,000+',
    retainerPrice: 'MWK 2,800,000',
    ctaLabel: 'Request Proposal',
    features: [
      'Bespoke organisation management system (HR, ops, records)',
      'Android / cross-platform mobile app with offline sync',
      'Role-based access, reporting & local API integrations',
      'Staff onboarding, training & maintenance SLA',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "What services does estemsol offer?",
    answer:
      "Consultancy and project work across websites and web platforms, mobile apps, map creation and GIS systems, organisation management systems, dashboards and analytics, and graphics design. We also run estemsol edu, a training academy with online courses and corporate workshops; estemart, a freelancer marketplace where you can hire reviewed freelancers with protected payment; and EstemGIS, our geospatial division with a free Malawi map explorer and GIS services.",
  },
  {
    question: "How long does a typical project or training take?",
    answer:
      "Graphics design work and focused workshops usually take 5–7 days. Websites, GIS mapping portals and dashboards typically take 2–4 weeks. Full management systems and mobile apps are planned in clear milestone phases. Online courses run for 3–6 weeks, depending on the course.",
  },
  {
    question: "Do we receive full ownership, source files and documentation?",
    answer:
      "Yes. After full payment and your approval, you own the final deliverables made for you: your website or system code, GIS map layers or editable design files, with clear documentation. Final files are released through your review room.",
  },
  {
    question: "Are fees quoted in Malawi Kwacha (MWK) and payable in milestones?",
    answer:
      "Yes. Our projects are quoted in Malawi Kwacha (MWK). Most follow a 50% deposit to start and 50% on delivery and handover. Courses are paid in full before they start. You receive a numbered invoice and receipt for every payment.",
  },
  {
    question: "How do we book a consultation or a course?",
    answer:
      "For a project, click \"Start a Project\" anywhere on the site and share a short brief. We reply within 24 hours with a scope and fee proposal. For a course, open Training, choose a course and click Register.",
  },
  {
    question: "How does the freelancer marketplace work?",
    answer:
      "Browse reviewed freelancers under Marketplace → Find freelancers, or post a job and let freelancers apply. Send a request with what you need, and the freelancer replies with a quote. When you accept it, you pay estemsol, the freelancer does the work and shares previews in your review room, and you approve the final work.",
  },
  {
    question: "Is my money safe when I hire a freelancer?",
    answer:
      "Yes, as long as you pay through estemsol. We hold your payment and only release it to the freelancer after you approve the final work. If something goes wrong, choose \"Report a problem\" in My marketplace and the payment stays on hold while we sort it out. Payments made directly to a freelancer are not protected.",
  },
  {
    question: "How do I become a freelancer on estemsol?",
    answer:
      "Create a freelancer account, then fill in your profile: your services and prices, a short background, your contacts and a PDF portfolio. We review every profile before it goes public. Once approved, clients can find you, send you requests and hire you, and you are paid through estemsol when the client approves your work.",
  },
  {
    question: "Does estemsol charge a fee on the marketplace?",
    answer:
      "Not at the moment. Clients pay the freelancer's quoted price, and the freelancer receives the full amount. If we ever introduce a fee, we will announce it at least 30 days in advance, and it will never apply to a quote already accepted.",
  },
  {
    question: "How do online courses and certificates work?",
    answer:
      "Register for a course on the Training page. Once your payment is confirmed, your class links, assignments and class chat appear in your student account under My courses. When your instructor confirms you have completed the course, estemsol issues a certificate that can be verified online.",
  },
  {
    question: "Can I cancel a course or get a refund?",
    answer:
      "Yes. Cancel at least 48 hours before the first class for a full refund. Before half of the course has taken place, you can get 50% back or move to a later intake. Our Cancellation & Refund Policy has the details.",
  },
  {
    question: "Who can rate courses and freelancers?",
    answer:
      "Only people who actually took part: students whose course is paid, and clients who paid through estemsol and approved a freelancer's work. Reviews show your first name and last initial. The best-rated courses and freelancers are listed first.",
  },
  {
    question: "Can I get updates on WhatsApp?",
    answer:
      "Yes. In My marketplace, switch on WhatsApp updates and enter your number. We will message you about your own projects, such as a new quote, a confirmed payment or approved work. No advertising, and you can switch it off at any time.",
  },
  {
    question: "What are estemsol's divisions?",
    answer:
      "estemsol has four divisions that share one account: estemsol (consultancy and project work), estemsol edu (the training academy), estemart (the freelancer marketplace and Joboard) and EstemGIS (the geospatial division with the free Malawi map explorer and GIS services). Each division has its own part of our Terms of Service.",
  },
  {
    question: "What is EstemGIS and is it free?",
    answer:
      "EstemGIS is our geospatial division. Its map explorer brings Malawi's districts, Traditional Authorities, towns, land cover, surface water, satellite imagery and open datasets together in one map, with simple analysis tools. The explorer is free and works in your browser and on a phone. A free account lets you save maps and keep your own data. Maps, analysis and field data collection made for you are quoted like our other projects.",
  },
  {
    question: "Where does EstemGIS data come from, and can I use it in my report?",
    answer:
      "Every layer shows its source, date, licence and limitations: for example geoBoundaries, OpenStreetMap, MASDAP, HDX, ESA WorldCover, JRC Global Surface Water and NASA. You can use maps you make, keeping the source credits that exports include. Some layers allow non-commercial use only, so check a layer's licence before using it in paid work.",
  },
  {
    question: "Does EstemGIS forecast floods?",
    answer:
      "No. EstemGIS shows observed surface water since 1984, low-lying land you set the height for, and the facilities nearby, and it labels what was observed, what was modelled and what was worked out in your browser. It does not forecast floods and should not be the only basis for emergency decisions. In an emergency, follow official guidance from DoDMA and the authorities.",
  },
  {
    question: "What happens to what I type into the AI map maker?",
    answer:
      "Only your typed request, with email addresses and phone numbers removed first, and the list of map layers are sent to our AI provider to choose the layers. We do not store or log your request. Please don't type personal or confidential information into it. Each person has a daily number of AI maps.",
  },
  {
    question: "Can I put my organisation's facilities on the map?",
    answer:
      "Yes. Sign in, open My data in the explorer and add your facilities, boreholes, project sites or areas with your own fields, or import a file. Your data is private unless you share it by link or make it public; public data appears in Community data, marked as not checked by EstemGIS.",
  },
  {
    question: "Can I use estemsol in dark mode?",
    answer:
      "Yes. Sign in and open Account settings: the Look section lets you choose Light, Dark or System (follows your device). The choice applies to estemsol, estemsol edu, estemart and EstemGIS on that device.",
  },
  {
    question: "Can our NGO or agency show its project on a map?",
    answer:
      "Yes. Sign in to EstemGIS, open My data in the explorer and make a Project map. Add your sites with their status, progress, dates and beneficiaries, and invite your field team with a link so they can update sites as they work. Share the project page by link, make it public, or put it on your own website. Everything on it is entered by your organisation and is not checked by EstemGIS.",
  },
];
