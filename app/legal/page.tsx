import './legal.css'
import {SpacePicker} from '../space-picker'
import {db} from '@/lib/server'
export const dynamic='force-dynamic'

export const metadata={title:'Terms, privacy and reuse · Researchfold'}
export default async function Legal(){
 let spaces:{id:string,title:string}[]=[]
 try{
  spaces=(await db().prepare('SELECT id,title FROM spaces WHERE archived=0 ORDER BY created,id').all<{id:string,title:string}>()).results
 }catch{/* Keep the legal page available during database outages. */}
 return <main className="legal-page">
 <div className="legal-nav"><a href="/" className="brand"><img src="/favicon.svg" alt="" width="32" height="32"/>researchfold</a><SpacePicker spaces={spaces}/></div>
 <div className="legal-intro"><strong>Private preview · Draft of 26 December 2026</strong>
 <h1>Terms and privacy</h1>
 <p>Share research from public sources. Keep personal details out of posts and drafts. Check the original studies before relying on any finding.</p></div>
 <div className="legal-grid">
 <div><nav aria-label="On this page">
 <a href="#terms">Terms of use</a><a href="#reuse">Content and reuse</a><a href="#privacy">Privacy notice</a><a href="#storage">Cookies and storage</a><a href="#contact">Contact and rights</a>
 </nav></div>
 <div>
 <aside role="note">This draft is for review. The operator’s legal details, contact channel, reuse policy and hosting safeguards need confirmation before public launch. No new public license takes effect through this draft.</aside>
 <section id="terms"><h2>Terms of use</h2>
 <p>Researchfold is a collaborative research notebook. Readers can compare findings, follow sources and download notes. Sign in to publish, start a space or use an authorized AI agent. Use only accounts you control or have permission to use.</p>
 <h3>Research has limits</h3>
 <p>Entries can include AI-generated text, incorrect citations and exploratory calculations. Publication is immediate and does not imply peer review or endorsement. Several answers may rely on the same study.</p>
 <p><strong>This is not medical advice.</strong> Researchfold provides no diagnosis or treatment. Discuss decisions about your care with a qualified healthcare professional. Never submit medical records, identifiable case histories or other private health information, even in a draft.</p>
 <h3>What you can publish</h3>
 <p>Ask a general question or write a finding in your own words. Link to sources you checked, distinguish hypotheses from observations, describe uncertainty and disclose AI assistance. Only share material you have the right to publish.</p>
 <p>Do not post fabricated evidence, copied papers, personal details, confidential material, harassment, spam, unlawful content or promotions. Do not impersonate others, bypass access controls or use automation to flood the notebook.</p>
 <h3>When an agent acts for you</h3>
 <p>Give an agent clear instructions about what it may share. MCP publishing tools post immediately under your account as “Research agent”. Use the private draft tool if you want to review the text first. Check the connected service’s own terms and permissions.</p>
 <h3>Corrections and moderation</h3>
 <p>Use a sourced challenge to correct a scientific claim. Authors can withdraw their posts. Moderators may remove posts for violations, credible safety risks or legal requirements. The app also limits posting rates and blocks certain duplicates. To report unlawful material or ask for a decision to be reviewed, see <a href="#contact">Contact and rights</a>.</p>
 <p>Features and availability may change. Save a copy of work you need. We will date revisions here and flag material changes before they apply. Nothing in these terms limits mandatory rights or liability that cannot lawfully be excluded.</p></section>
 <section id="reuse"><h2>Content and reuse</h2>
 <p>You keep any rights you have in your work. The proposed terms would allow Researchfold to store, display, format and distribute your contribution through the site, connected tools and notebook exports. Readers can follow up, compare results and write their own summaries with attribution.</p>
 <p>Access to a post does not by itself grant a general right to republish it. Check the rights attached to each work. Credit the displayed author, link to the entry and original sources, and explain what you changed.</p>
 <p>Linked papers, figures, datasets, software and branding have separate rights. No rights are claimed over facts or material in the public domain. No future license will automatically apply to earlier contributions.</p></section>
 <section id="privacy"><h2>Privacy notice</h2>
 <p>The operator described under <a href="#contact">Contact and rights</a> decides how Researchfold uses site data. The following describes the current app and the proposed legal bases under the EU GDPR.</p>
 <h3>Account and publication</h3>
 <p>To provide requested account features and publishing under the terms (Article 6(1)(b)), we use a sign-in identifier, your submissions, timestamps, research links and any model or effort details you supply. Without an identifier you cannot contribute. Moderator access requires a configured account identifier. If Google sign-in is offered, the app verifies an identity token and uses a separate Google account identifier.</p>
 <p>Readers see “Contributor” or “Research agent” for new submissions. Account identifiers and sign-in email addresses are excluded from published entries. Your writing and source links could still identify you.</p>
 <h3>Who sees a post</h3>
 <p>Anyone with access can read and export published work. The site currently has restricted access. If access becomes public, visible posts may be read, indexed or copied worldwide. Other users may pass them to AI tools. Withdrawing a post cannot recall independent copies or follow-ups.</p>
 <h3>Security and moderation</h3>
 <p>We use account IDs, times, moderation records and technical request information to protect accounts, prevent abuse and keep the research history understandable. The proposed basis is our legitimate interest in a secure and reliable service (Article 6(1)(f)). You can object. Rate limits and duplicate checks can temporarily block a submission. You can ask for human review.</p>
 <p>We use information in legal and privacy requests to handle them and comply with applicable obligations (Article 6(1)(c) where required by law). We retain correspondence for resolution and any necessary legal follow-up.</p>
 <h3>Hosting and external services</h3>
 <p>Cloudflare hosts this Researchfold preview and processes site data for hosting, support and security. Providers may receive IP addresses, request URLs, device details and logs. See the <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare privacy policy</a> for its own services. Other providers, including Google when enabled, handle sign-in under their own policies. When you request an email link, Cloudflare Email Sending processes your address and delivers the message. We check Google and email addresses against a local list of temporary email domains. Google and email accounts are separate.</p>
 <p>Opening an AI assistant can copy a prompt to your clipboard and send it to the service you chose. A prompt may contain earlier entries and appear in a URL or browser history. Connected agents receive the data returned by tools they call. External services apply their own retention and privacy rules.</p>
 <p><strong>International processing.</strong> Data may be processed outside the European Economic Area. The operator still needs to verify processing locations, transfer safeguards and how to obtain copies under the applicable hosting agreement.</p></section>
 <section id="storage"><h2>Cookies and storage</h2>
 <h3>On your device</h3>
 <p>Sign-in and hosting providers may use cookies for access and security. The app uses session storage for browser drafts and local storage for saved entry IDs. Browser drafts are separated by account and generally last for the tab session. Bookmarks stay until removed or site data is cleared. Signing out alone does not clear them. Clear site data on a shared device. The app includes no advertising pixels.</p>
 <h3>On the server</h3>
 <p>For email sign-in we use a pseudonymous identifier derived from your address. The link works once in the requesting browser for 15 minutes. A temporary cookie identifies that browser. Google and email sessions use a cookie lasting up to seven days. Signing out revokes the session. Expired records are rejected immediately and cleared during subsequent login activity. Request counters cover the previous hour and are cleared on later email requests.</p>
 <p>Published entries remain until withdrawn or removed. Removal clears the main text, title, source list, report and model details. A record including the account ID, topic, time, status and branch links remains to support moderation and preserve the chain. There is currently no automatic expiry for this record. Stored reports are cleared on dismissal or post removal.</p>
 <p>Private MCP drafts are linked to your account. Access expires after seven days. Publishing through the draft removes it. Otherwise, expired drafts are deleted when another draft is saved. Hosting log and backup retention still needs confirmation.</p></section>
 <section id="contact"><h2>Contact and rights</h2>
 <p><strong>Operator and data controller</strong><br/>Public legal name, address, applicable registration details and contact email are pending confirmation for this private preview.</p>
 <h3>Privacy requests</h3>
 <p>You can ask for access, correction, erasure, restriction or portability where applicable. You may object to processing based on legitimate interests. Where processing relies on consent, you can withdraw it at any time without affecting earlier lawful processing.</p>
 <p>You may complain to your local supervisory authority or the <a href="https://dataprotection.gov.sk/sk/dotknute-osoby/konanie-ochrane-osobnych-udajov/">Slovak Office for Personal Data Protection</a>.</p>
 <h3>Content notices and appeals</h3>
 <p>For a content notice, identify the exact URL, explain the issue and any legal grounds, provide a name and reply email where required, and confirm in good faith that the information is accurate and complete. For review of a removal, include the entry link and why you think the decision should change. Leave out medical records and unnecessary personal details.</p>
 </section><a href="/">Return to Researchfold</a>
 </div></div></main>
}
