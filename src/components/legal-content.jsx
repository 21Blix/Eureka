import React from 'react';
import { LEGAL_META } from './legal-meta';

export function PrivacyPolicyContent({ onJumpToAccount }) {
  return (
    <article className="legal-doc">
      <div className="legal-doc-meta">
        <span>Effective Date: {LEGAL_META.effectiveDate}</span>
        <span>Operator: {LEGAL_META.operator} (Independent Developer)</span>
      </div>

      <p className="legal-lead">
        {LEGAL_META.appName} (<strong>{LEGAL_META.host}</strong>) is a free, independent student study
        manager created and operated by {LEGAL_META.operator}. This Privacy Policy explains what data
        we collect, how it is used and stored, and the choices you have.
      </p>

      <section className="legal-section">
        <h3>1. Information We Collect</h3>
        <ul>
          <li>
            <strong>Account Information:</strong> Your email address and a securely hashed password
            managed by Google Firebase Authentication when you create an account.
          </li>
          <li>
            <strong>Study Data You Create:</strong> Courses, semester metadata, weekly timetables,
            weekly tasks and notes, and logged study timer sessions that you enter into Eureka.
          </li>
          <li>
            <strong>Shared Presets:</strong> If you generate or import a shared course preset link,
            the preset data (course names, colors, schedules) is encoded directly in the share link
            or saved locally in your browser.
          </li>
          <li>
            <strong>Basic Technical Logs:</strong> Our web hosting infrastructure (Cloudflare Pages)
            and Firebase may automatically process standard connection metadata (such as IP address,
            browser type, and request timestamps) for security, reliability, and abuse prevention.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h3>2. How We Use Your Information</h3>
        <p>We use your information strictly to provide and maintain Eureka:</p>
        <ul>
          <li>Authenticate your account and keep your session signed in.</li>
          <li>Sync your courses, timetable, tasks, and study analytics across your devices.</li>
          <li>Protect the security and integrity of the service and prevent abuse.</li>
          <li>Respond to support, privacy, or account-deletion requests you send us.</li>
        </ul>
        <p>
          <strong>We do not sell your personal data</strong>, run third-party advertising, or share
          your study data with data brokers.
        </p>
      </section>

      <section className="legal-section">
        <h3>3. Third-Party Services &amp; Processors</h3>
        <p>Eureka relies on a small set of trusted infrastructure providers:</p>
        <ul>
          <li>
            <strong>Google Firebase (Authentication &amp; Cloud Firestore):</strong> Stores your
            account credentials and synced study data. Firestore security rules restrict access so
            only your authenticated account can read or modify your records.
          </li>
          <li>
            <strong>Cloudflare Pages:</strong> Hosts and delivers the Eureka web application over
            HTTPS.
          </li>
          <li>
            <strong>Google Fonts:</strong> Delivers the typography (Outfit and Inter) used in the
            interface.
          </li>
        </ul>
        <p>
          Because these providers operate global cloud infrastructure, your data may be processed on
          servers located outside your country of residence.
        </p>
      </section>

      <section id="cookies" className="legal-section legal-highlight-section">
        <h3>4. Cookies &amp; Browser Local Storage</h3>
        <p>
          Eureka does <strong>not</strong> use third-party advertising cookies, social media pixels,
          or behavioral tracking analytics. We only use strictly necessary browser storage
          (<code>localStorage</code> and IndexedDB) to make the app work properly:
        </p>
        <div className="legal-table-wrap">
          <table className="legal-table">
            <thead>
              <tr>
                <th>Storage Item</th>
                <th>Type</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Firebase Auth Session</td>
                <td>IndexedDB / Local Storage</td>
                <td>Keeps you securely signed in between page reloads.</td>
              </tr>
              <tr>
                <td><code>eureka-theme</code></td>
                <td>Local Storage</td>
                <td>Remembers your Light or Dark mode preference.</td>
              </tr>
              <tr>
                <td>Study Timer Draft</td>
                <td>Local Storage</td>
                <td>Preserves an active or paused study timer so you do not lose progress on refresh.</td>
              </tr>
              <tr>
                <td>Saved Preset Library</td>
                <td>Local Storage</td>
                <td>Stores course presets you choose to save locally for your account.</td>
              </tr>
              <tr>
                <td><code>eureka-cookie-notice-dismissed</code></td>
                <td>Local Storage</td>
                <td>Remembers that you dismissed the storage notice banner.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          You can clear these items at any time through your browser settings (note that clearing
          storage will sign you out and reset local theme/timer drafts).
        </p>
      </section>

      <section className="legal-section">
        <h3>5. Data Retention &amp; Deletion</h3>
        <p>
          We keep your account and study data for as long as your account remains active. You can
          permanently delete your account and all associated cloud data at any time:
        </p>
        <ul>
          <li>
            <strong>In-App:</strong>{' '}
            {onJumpToAccount ? (
              <>
                Go to the{' '}
                <button type="button" className="legal-inline-btn" onClick={onJumpToAccount}>
                  Account &amp; Data
                </button>{' '}
                tab on this page and use <strong>Delete Account</strong>.
              </>
            ) : (
              <>Sign in, open the <strong>Info</strong> tab in the navigation bar, and select <strong>Delete Account</strong>.</>
            )}
          </li>
          <li>
            <strong>By Email:</strong> Email{' '}
            <a href={`mailto:${LEGAL_META.contactEmail}`} className="legal-link">
              {LEGAL_META.contactEmail}
            </a>{' '}
            from your registered email address, and we will process your deletion request within 30
            days.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h3>6. Children&apos;s Privacy</h3>
        <p>
          Eureka is not directed to children under <strong>13 years of age</strong>, and we do not
          knowingly collect personal information from children under 13. If you are under the legal
          age of digital consent or majority in your country (for example, under 18 in India or
          under 16 in parts of the EU), you may only use Eureka with the permission of a parent or
          legal guardian. If you believe a child under 13 has created an account, please contact{' '}
          <a href={`mailto:${LEGAL_META.contactEmail}`} className="legal-link">
            {LEGAL_META.contactEmail}
          </a>{' '}
          and we will promptly delete the account and its data.
        </p>
      </section>

      <section className="legal-section">
        <h3>7. Your Rights</h3>
        <p>
          Depending on your location (including under India&apos;s DPDP Act, GDPR, or similar privacy
          laws), you may have the right to access, correct, export, or delete your personal data, or
          withdraw consent by deleting your account. To exercise any of these rights, contact{' '}
          <a href={`mailto:${LEGAL_META.contactEmail}`} className="legal-link">
            {LEGAL_META.contactEmail}
          </a>
          .
        </p>
      </section>

      <section className="legal-section">
        <h3>8. Changes &amp; Contact</h3>
        <p>
          We may update this Privacy Policy as Eureka evolves. When we make material changes, we
          will update the Effective Date above. Questions or privacy/grievance inquiries can be sent
          to {LEGAL_META.operator} at{' '}
          <a href={`mailto:${LEGAL_META.contactEmail}`} className="legal-link">
            {LEGAL_META.contactEmail}
          </a>
          .
        </p>
      </section>
    </article>
  );
}

export function TermsOfServiceContent() {
  return (
    <article className="legal-doc">
      <div className="legal-doc-meta">
        <span>Effective Date: {LEGAL_META.effectiveDate}</span>
        <span>Governing Law: {LEGAL_META.jurisdiction}</span>
      </div>

      <p className="legal-lead">
        These Terms of Service govern your use of {LEGAL_META.appName} (
        <strong>{LEGAL_META.host}</strong>), an independent web application operated by{' '}
        {LEGAL_META.operator}. By creating an account or using Eureka, you agree to these Terms.
      </p>

      <section className="legal-section">
        <h3>1. Eligibility &amp; Age Requirement</h3>
        <p>
          You must be at least <strong>13 years old</strong> to use Eureka. If you are under the
          legal age of majority or digital consent in your country (for example, under 18 in India),
          you confirm that you have permission from a parent or legal guardian to use the app and
          accept these Terms on your behalf.
        </p>
      </section>

      <section className="legal-section">
        <h3>2. Your Account &amp; Data</h3>
        <ul>
          <li>
            You are responsible for maintaining the confidentiality of your password and for all
            activity under your account.
          </li>
          <li>
            You retain ownership of the courses, timetables, notes, and study logs you enter into
            Eureka. You grant us only the limited permission needed to store, sync, and display that
            data back to you.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h3>3. Acceptable Use</h3>
        <p>You agree not to:</p>
        <ul>
          <li>Attempt to access, modify, or disrupt another user&apos;s account or data.</li>
          <li>Use automated scraping, spam, or abusive traffic against the service or its APIs.</li>
          <li>
            Use shared preset links to distribute unlawful, harmful, or infringing content.
          </li>
          <li>Reverse engineer, interfere with, or bypass security controls.</li>
        </ul>
      </section>

      <section className="legal-section">
        <h3>4. Free Service, Changes &amp; Availability</h3>
        <p>
          Eureka is currently offered free of charge as an independent project. We may update,
          modify, suspend, or discontinue features or the entire service at any time, and we may
          suspend or terminate accounts that violate these Terms.
        </p>
      </section>

      <section className="legal-section">
        <h3>5. Disclaimer (&ldquo;As-Is&rdquo;) &amp; Limitation of Liability</h3>
        <p>
          Eureka is provided on an <strong>&ldquo;as-is&rdquo;</strong> and{' '}
          <strong>&ldquo;as-available&rdquo;</strong> basis without warranties of any kind, whether
          express or implied, including merchantability, fitness for a particular purpose, or
          uninterrupted availability.
        </p>
        <p>
          To the maximum extent permitted by applicable law, {LEGAL_META.operator} shall not be
          liable for any indirect, incidental, special, or consequential damages — including lost
          study notes, missed classes, missed deadlines, or service downtime — arising out of your
          use of or inability to use Eureka. You are responsible for keeping independent backups of
          critical academic schedules or notes.
        </p>
      </section>

      <section className="legal-section">
        <h3>6. Governing Law</h3>
        <p>
          These Terms are governed by and construed in accordance with the laws of{' '}
          <strong>{LEGAL_META.jurisdiction}</strong>, without regard to conflict-of-law principles.
          Users accessing Eureka from outside {LEGAL_META.jurisdiction} do so on their own
          initiative and are responsible for complying with applicable local laws.
        </p>
      </section>

      <section className="legal-section">
        <h3>7. Contact</h3>
        <p>
          If you have questions about these Terms, please contact {LEGAL_META.operator} at{' '}
          <a href={`mailto:${LEGAL_META.contactEmail}`} className="legal-link">
            {LEGAL_META.contactEmail}
          </a>
          .
        </p>
      </section>
    </article>
  );
}
