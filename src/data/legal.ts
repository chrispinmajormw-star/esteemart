// ---------------------------------------------------------------------
// Default legal documents.
// You can edit these in Dashboard → Site Settings → Legal pages.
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

export const LEGAL_LAST_UPDATED = '15 December 2026';

export const DEFAULT_TERMS = `These Terms of Service ("Terms") apply to every service provided by {{brand}} ("we", "us"), including website and mobile app development, GIS and map creation, management systems, dashboards, graphics design, and IT & AI training. By requesting a quote, booking a session or paying a deposit, you ("the Client") agree to these Terms.

## 1. Quotes and agreements
- Every project starts with a written quote or proposal describing the scope, deliverables, timeline and price.
- Quotes are valid for **30 days** from the date they are issued.
- Work only begins after you accept the quote (in writing, by email or WhatsApp) and the deposit is received.
- Anything not listed in the accepted quote is outside the scope and will be quoted separately.

## 2. Prices and payment
- All prices are in **Malawi Kwacha (MWK)** unless stated otherwise.
- Unless agreed differently, we require a **50% deposit** before work starts and the **remaining 50% on completion**, before final files, source code or system access are handed over.
- Larger projects may be split into milestones, with a payment due at each milestone.
- Training and mentorship sessions must be paid in full before the session date unless agreed otherwise.
- If a payment is more than **14 days late**, we may pause work until it is settled.

## 3. Third-party costs
Some projects need services from other companies, such as domain names, web hosting, cloud databases, map or satellite data, paid plugins, app store fees, SMS or email services, stock photos and fonts. Unless the quote says they are included, these costs are paid by the Client. Accounts for these services should be registered in the Client's name wherever possible.

## 4. Your responsibilities
- Provide the content, data, logos, photos and information needed for the project on time.
- Make sure you own, or have permission to use, everything you send us. You are responsible for any claims arising from materials you supply.
- Give feedback and approvals promptly. Timelines move back by the time we spend waiting for your input.
- Check all work carefully before final approval, including spelling, figures, contact details and data.

If a project is left without a response from the Client for more than **30 days**, we may treat it as on hold. Restarting it may require a new timeline and a restart fee.

## 5. Revisions and changes
- Each package includes the number of revision rounds stated in the quote.
- Extra revisions, or changes requested after approval, are charged separately.
- A new feature or a change in direction counts as new work and will be quoted separately.

## 6. Timelines and delivery
Timelines in quotes are good-faith estimates based on the agreed scope and on receiving your content and feedback on time. We are not responsible for delays caused by late content, late payment, third-party services, power or internet outages, or events beyond our control.

## 7. Ownership and intellectual property
- After **full payment**, you own the final approved deliverables made specifically for you (for example, your final logo files, designs, maps and the custom code of your system).
- Until full payment is received, all work remains the property of {{brand}}.
- We keep ownership of our own tools, templates, code libraries and know-how used to build your project. You receive a permanent licence to use them as part of your deliverables.
- Open-source software included in a project remains under its own licence.
- Unused concepts, drafts and alternative designs remain our property.
- We may show completed work in our portfolio and on social media, unless you ask us not to in writing or we have signed a confidentiality agreement.

## 8. Websites, apps and systems
- After launch, we fix bugs in the work we delivered for free for **30 days**. A bug is something that does not work as agreed in the quote.
- New features, content updates, and problems caused by changes made by others are not covered, but can be handled through a maintenance plan or a separate quote.
- We are not responsible for downtime or data loss caused by hosting providers or other third-party services. The Client should keep backups or include a backup plan in their maintenance agreement.

## 9. GIS, maps and data
Maps, spatial analysis and dashboards depend on the quality of the source data, much of which comes from third parties or from the Client. Unless the quote clearly says otherwise, our maps and analysis are for **planning, research and communication purposes**. They are not survey-grade measurements or legal boundary definitions, and should not be the only basis for legal, safety-critical or emergency decisions.

## 10. Training and mentorship
- A booking is confirmed only after we confirm the date and time and receive payment.
- Training materials remain the property of {{brand}} and are for the participants' own learning. They may not be resold or shared publicly without permission.
- Cancellations and rescheduling follow our Cancellation & Refund Policy.
- AI tools taught in our sessions may produce incorrect results. Participants remain responsible for checking AI-generated work before using it.

## 11. Confidentiality
We keep your business information, data and login details confidential and use them only to deliver your project. We are happy to sign a separate confidentiality agreement (NDA) on request.

## 12. Limitation of liability
We provide our services with reasonable skill and care. To the extent the law allows, our total liability for any claim relating to a project is limited to the amount the Client paid for that project. We are not liable for indirect losses such as lost profits, lost data or lost business opportunities.

## 13. Ending a project
Either party may end a project with written notice. The Client pays for all work completed up to that date, plus any third-party costs already committed. Deposits are handled as described in our Cancellation & Refund Policy. We may end a project immediately if the Client asks for anything unlawful or treats our team abusively.

## 14. Governing law
These Terms are governed by the laws of the Republic of Malawi. We will always try to resolve disagreements by talking first. If that fails, disputes will be handled by the courts of Malawi.

## 15. Changes to these Terms
We may update these Terms from time to time. The version on this page at the time you accept a quote applies to that project.

## 16. Contact
Questions about these Terms? Contact us at {{email}}, {{phone}}, or via the contact page.`;

export const DEFAULT_PRIVACY = `This Privacy Policy explains what personal information {{brand}} ("we", "us") collects through this website and our services, why we collect it, and how we protect it.

## 1. Information we collect
- **Information you give us:** your name, email address, phone or WhatsApp number, organisation, and the details you write in our project inquiry or training booking forms.
- **Project information:** content, files, data and account details you share with us so we can deliver your project.
- **Technical information:** like any website, the servers that host this site may record basic technical data such as your browser type and IP address.

## 2. How we use your information
- To reply to your inquiry and prepare quotes.
- To schedule and deliver training sessions and projects.
- To send invoices and keep business records.
- To contact you about your project or booking.

We do **not** sell or rent your personal information, and we do not send marketing messages unless you ask us to.

## 3. Where your information is stored
Form submissions are stored securely in our database provider (Supabase), which may keep data on servers outside Malawi. Only authorised members of our team can access them. This website is hosted on GitHub Pages.

## 4. Cookies and browser storage
This website does not use advertising or tracking cookies. It saves a copy of the page content in your browser so that pages load faster on your next visit. Fonts are loaded from Google Fonts. Links to Facebook, WhatsApp and other platforms take you to those services, which have their own privacy policies.

## 5. Sharing your information
We share your information only:
- with service providers we use to run our business (for example hosting, database and email providers), and only as much as they need;
- when the law requires it.

## 6. Client project data
Data you give us for a project (for example customer lists, survey data or GIS datasets) is used only for that project. We do not use it for any other purpose. On request at the end of a project, we will return it and delete our copies, except where we must keep records by law.

## 7. How long we keep information
We keep inquiries and booking requests for up to **24 months**, and invoices and business records for as long as the law requires. After that, we delete them.

## 8. Your rights
You can ask us to:
- tell you what personal information we hold about you;
- correct information that is wrong;
- delete your information, where we are not required to keep it.

To make a request, contact us at {{email}}.

## 9. Security
We use secure (HTTPS) connections, access controls, and trusted providers to protect your information. No system is completely secure, but we take reasonable steps to protect your data and will let you know if a breach affects you.

## 10. Children
Our services are intended for adults and organisations. Training participants under 18 must be registered by a parent, guardian or school.

## 11. Changes to this policy
We may update this policy from time to time. The latest version will always be on this page.

## 12. Contact
{{brand}}, {{location}}. Email: {{email}}. Phone: {{phone}}.`;

export const DEFAULT_REFUND = `This policy explains what happens if you need to cancel or change a project or training booking with {{brand}}. It is part of our Terms of Service.

## 1. Projects (websites, apps, systems, GIS, dashboards, design)
- **Before work starts:** if you cancel within **48 hours** of paying the deposit and before any work has begun, we refund the deposit in full.
- **After work starts:** the deposit is non-refundable, because it covers time already set aside and work already done.
- **Cancelling part-way through:** you pay for the work completed up to the cancellation date. If that is more than the deposit, the difference is due. If it is less, we refund the difference.
- **Third-party costs** already paid on your behalf (domains, hosting, data, licences) cannot be refunded by us.
- Once final files, source code or a system have been delivered and approved, the project is complete and is not refundable.

## 2. Training and mentorship sessions
- **Cancel or reschedule 48 hours or more before the session:** free reschedule, or a full refund.
- **Less than 48 hours before:** one free reschedule to another available date. No refund.
- **No-show without notice:** the session fee is not refundable.
- **Group or organisation bookings:** you may send a different participant at no extra cost, if you tell us before the session.
- **If we cancel** (for example due to illness or a power outage): you choose a full refund or a new date at no extra cost.

## 3. If you are not satisfied
Tell us as soon as possible. We will always try to fix the problem first, through revisions or extra support within the agreed scope.

## 4. How refunds are paid
Approved refunds are paid within **14 days**, using the original payment method (mobile money or bank transfer) wherever possible. Bank or mobile money transfer charges may be deducted.

## 5. How to cancel
Send your cancellation in writing to {{email}} or via WhatsApp at {{whatsapp}}. The date we receive your message is the cancellation date.`;

export const LEGAL_PAGES: { key: LegalKey; label: string; href: string }[] = [
  { key: 'terms', label: 'Terms of Service', href: 'terms.html' },
  { key: 'privacy', label: 'Privacy Policy', href: 'privacy.html' },
  { key: 'refund', label: 'Cancellation & Refund Policy', href: 'refund.html' },
];
