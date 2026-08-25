import { Link } from 'react-router-dom';
import { Bullets, LegalPage, Section, SupportBlock } from '@/components/ui/LegalPage';
import { SITE } from '@/data/siteConfig';

/**
 * Terms & Conditions.
 *
 * The copy describes what this build actually does — an account, local and
 * server-side saves, a leaderboard, in-game coins with no real-money purchases.
 * Keep it that way: terms that describe features you do not have are worse than
 * no terms at all.
 */
export function Terms() {
  return (
    <LegalPage
      title="Terms & Conditions"
      footer={<SupportBlock subject="Question about the Terms" />}
    >
      <Section title="1. Agreement">
        <p>
          These terms are a contract between you and {SITE.companyName} (“we”, “us”) covering your
          use of {SITE.appName} (the “Game”). By creating an account or playing, you accept them. If
          you do not accept them, do not use the Game.
        </p>
        <p>
          You must be old enough to enter a contract where you live. If you are a minor, a parent or
          guardian must agree to these terms on your behalf.
        </p>
      </Section>

      <Section title="2. Your account">
        <p>
          An account is required to play. You give us an email address, a password and a driver name.
          You are responsible for keeping your password to yourself and for everything done through
          your account.
        </p>
        <Bullets
          items={[
            'Give a real email address — it is the only way we can reach you about your account.',
            'One person, one account. Do not share it or sell it.',
            'Pick a driver name that is not offensive, misleading, or somebody else’s name or brand — it is visible to other players on the leaderboard.',
            'Tell us straight away if you think somebody else is using your account.',
          ]}
        />
      </Section>

      <Section title="3. Fair play">
        <p>We want the leaderboard to mean something. You agree not to:</p>
        <Bullets
          items={[
            'modify, decompile or tamper with the Game, or use cheats, bots, scripts or modified clients;',
            'edit saved data or network traffic to award yourself coins, trucks, stars or times you did not earn;',
            'submit lap times that were not driven honestly, or otherwise game the leaderboard;',
            'attack, overload, scrape or probe our servers, or try to reach another player’s account or data;',
            'use the Game for anything illegal, or in a way that harms other players.',
          ]}
        />
        <p>
          If you break these rules we may reset your progress, remove your leaderboard entries, or
          suspend or close your account.
        </p>
      </Section>

      <Section title="4. Coins, trucks and upgrades">
        <p>
          Coins, trucks, upgrades and stars are part of the Game, not property. They have no
          real-world value, cannot be exchanged for money, and cannot be transferred between
          accounts.
        </p>
        <p>
          The Game sells nothing for real money — there are no in-app purchases and no adverts.
          Everything is earned by playing. If that ever changes, we will update these terms first and
          tell you before you can spend anything.
        </p>
        <p>
          We may rebalance prices, rewards and difficulty as the Game is tuned. That is normal
          development, not a taking of anything you own.
        </p>
      </Section>

      <Section title="5. Your progress and our service">
        <p>
          We try hard to keep your save safe, but we do not promise the Game will always be
          available, bug-free, or that progress can never be lost. Saves can be affected by browser
          settings, device storage limits, or faults on our side.
        </p>
        <p>
          We may change, suspend or discontinue the Game or any part of it. If we shut it down for
          good, we will give reasonable notice at the address on your account where we can.
        </p>
      </Section>

      <Section title="6. Ownership">
        <p>
          The Game — its code, artwork, tracks, trucks, sounds, name and logo — belongs to{' '}
          {SITE.companyName} and its licensors. You get a personal, non-exclusive, non-transferable
          licence to play it. You do not get the right to copy, redistribute, resell or create
          derivative works from it.
        </p>
        <p>
          Your driver name stays yours. By using it in the Game you allow us to show it on
          leaderboards and in-game screens.
        </p>
      </Section>

      <Section title="7. Ending your account">
        <p>
          You can stop playing at any time and ask us to delete your account from the{' '}
          <Link to="/delete-account" className="text-amber-200 underline underline-offset-2">
            Delete Account
          </Link>{' '}
          page. Deletion is permanent — coins, trucks, upgrades and records do not come back.
        </p>
        <p>
          We may suspend or close an account that breaks these terms, or that has been inactive for a
          very long time, after trying to contact you.
        </p>
      </Section>

      <Section title="8. Liability">
        <p>
          The Game is provided “as is”. To the fullest extent the law allows, we are not liable for
          indirect or consequential loss, lost progress, lost time, or loss of data arising from your
          use of the Game.
        </p>
        <p>
          Nothing here limits liability that cannot legally be limited — including for death or
          personal injury caused by negligence, or for fraud.
        </p>
      </Section>

      <Section title="9. Changes to these terms">
        <p>
          We may update these terms as the Game changes. The “Last updated” date at the top always
          shows the current version. If a change materially affects your rights, we will make it
          obvious in the Game before it takes effect. Continuing to play after that means you accept
          the new terms.
        </p>
      </Section>

      <Section title="10. Governing law and contact">
        <p>
          These terms are governed by the laws of {SITE.jurisdiction}, and its courts have exclusive
          jurisdiction over any dispute — without affecting any consumer-protection rights you have
          where you live.
        </p>
        <p>
          Questions? Email {SITE.supportEmail} or message us on WhatsApp. See also our{' '}
          <Link to="/privacy" className="text-amber-200 underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  );
}
