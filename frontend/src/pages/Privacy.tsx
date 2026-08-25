import { Link } from 'react-router-dom';
import { Bullets, LegalPage, Section, SupportBlock } from '@/components/ui/LegalPage';
import { SITE } from '@/data/siteConfig';

/**
 * Privacy Policy.
 *
 * Written against what the code actually stores: an email, a password hash, a
 * driver name, game progress and leaderboard rows on the server, plus settings
 * and a session token in the browser. No analytics, no ad SDK, no third-party
 * trackers — do not add one without changing this page in the same commit.
 */
export function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      footer={<SupportBlock subject="Privacy question" />}
    >
      <Section title="The short version">
        <p>
          We collect the least we can get away with: an email address so you can sign in, a password
          we never store in readable form, a driver name, and your game progress. We do not sell your
          data, we do not run adverts, and there are no third-party analytics or tracking SDKs in the
          Game.
        </p>
      </Section>

      <Section title="Who we are">
        <p>
          {SITE.companyName} operates {SITE.appName} and is the data controller for the information
          described here. You can reach us at {SITE.supportEmail}.
        </p>
      </Section>

      <Section title="What we collect">
        <p>
          <strong className="text-white/85">Account details you give us:</strong>
        </p>
        <Bullets
          items={[
            'Email address — used to identify your account, and to contact you about it.',
            'Password — stored only as a salted cryptographic hash. We cannot read it, and we could not tell you what it is if you asked.',
            'Driver name — shown to other players on the leaderboard.',
          ]}
        />
        <p>
          <strong className="text-white/85">Game data created as you play:</strong>
        </p>
        <Bullets
          items={[
            'Level completions, best lap times, stars, coins collected and crashes.',
            'Trucks owned, equipped truck and upgrade levels.',
            'Your leaderboard entries: driver name, level, time, stars and truck.',
            'Your settings — audio, graphics, control mode.',
          ]}
        />
        <p>
          <strong className="text-white/85">Technical data:</strong> our server keeps short-lived
          session tokens so you stay signed in, and applies a basic per-IP rate limit to stop abuse.
          We do not build advertising profiles and we do not track you across other sites or apps.
        </p>
      </Section>

      <Section title="What is stored on your device">
        <p>
          The Game keeps your progress, settings and session token in your browser’s local storage —
          not in cookies, and not for tracking. It stays on your device, and clearing your browser
          data removes it. If local storage is unavailable, the Game falls back to memory for the
          session and warns you that progress will not persist.
        </p>
      </Section>

      <Section title="Why we use it">
        <Bullets
          items={[
            'To create your account, sign you in and keep you signed in.',
            'To save your progress and sync it to any device you sign in on.',
            'To run the leaderboard — this is the one place your driver name is visible to others.',
            'To keep the Game working and fair: detecting abuse, applying rate limits, fixing faults.',
            'To reply to you when you contact support.',
          ]}
        />
        <p>
          Our legal basis is performing our contract with you (running the Game you signed up for)
          and our legitimate interest in keeping it secure and fair.
        </p>
      </Section>

      <Section title="Who we share it with">
        <p>
          <strong className="text-white/85">We do not sell your personal data, ever.</strong> We
          share it only:
        </p>
        <Bullets
          items={[
            'with the hosting provider that runs our server, so the Game can work at all;',
            'when the law requires it, or to establish or defend a legal claim;',
            'with a buyer, if the Game is ever sold — you would be told before that happened.',
          ]}
        />
        <p>
          Your driver name and lap times are shown publicly on the leaderboard. Your email address
          never is.
        </p>
      </Section>

      <Section title="How long we keep it">
        <Bullets
          items={[
            'Account details and progress: while your account exists.',
            'Session tokens: until they expire or you sign out.',
            `Deleted accounts: removed within ${SITE.deletionWindowDays} days of your request, including leaderboard entries. Backups age out shortly after.`,
            'Support emails: kept only as long as needed to resolve the issue.',
          ]}
        />
      </Section>

      <Section title="Your rights">
        <p>You can ask us to:</p>
        <Bullets
          items={[
            'give you a copy of the data we hold about you;',
            'correct anything that is wrong — your driver name is editable in the Game;',
            'delete your account and everything attached to it;',
            'stop processing your data, or object to how we process it.',
          ]}
        />
        <p>
          The fastest way to delete is the{' '}
          <Link to="/delete-account" className="text-amber-200 underline underline-offset-2">
            Delete Account
          </Link>{' '}
          page. For anything else, email {SITE.supportEmail} and we will respond within 30 days. If
          you are unhappy with our answer, you can complain to your local data-protection authority.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Passwords are salted and hashed, never stored in plain text. Sessions expire. We limit
          request rates to blunt automated attacks. No system is perfectly secure, so please use a
          password you do not reuse anywhere else — and tell us at once if something looks wrong with
          your account.
        </p>
      </Section>

      <Section title="Children">
        <p>
          The Game is not directed at children under 13, and we do not knowingly collect their
          personal data. If you believe a child has created an account, contact us and we will remove
          it.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          If we change what we collect or why, we will update this page and the “Last updated” date,
          and make significant changes obvious in the Game. See also our{' '}
          <Link to="/terms" className="text-amber-200 underline underline-offset-2">
            Terms &amp; Conditions
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  );
}
