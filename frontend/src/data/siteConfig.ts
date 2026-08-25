/**
 * siteConfig
 * ----------
 * Every real-world detail the legal and support pages need, in ONE place.
 *
 * ⚠️  EVERYTHING MARKED `TODO` IS A PLACEHOLDER. Replace these before you ship
 * or publish to a store — the Terms, Privacy Policy and Delete Account pages
 * all read from here, so changing a value here changes it everywhere.
 *
 * The WhatsApp number in particular is fake: the support button will open a
 * chat with a number that is not yours until you change it.
 */

export const SITE = {
  /** Product name shown throughout the legal copy. */
  appName: 'Turbo Trucks',

  /** TODO: the person or company that legally operates the game. */
  companyName: 'Turbo Trucks Studio',

  /** TODO: your real support inbox. Shown on every legal page. */
  supportEmail: 'support@example.com',

  /**
   * TODO: WhatsApp number in full international format, digits only —
   * country code first, no `+`, no spaces, no dashes.
   * India example: '919876543210'.
   */
  whatsappNumber: '910000000000',

  /** Prefilled first message so you know which page the person came from. */
  whatsappGreeting: 'Hi, I need help with my Turbo Trucks account.',

  /** TODO: the state / country whose law governs the Terms. */
  jurisdiction: 'India',

  /**
   * TODO: bump this whenever you change the Terms or the Policy. Shown to the
   * player as "Last updated".
   */
  effectiveDate: '22 August 2026',

  /** How long an account-deletion request takes to process, in days. */
  deletionWindowDays: 30,
} as const;

/** Ready-to-use `https://wa.me/...` link with the greeting prefilled. */
export function whatsappLink(message: string = SITE.whatsappGreeting): string {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

/** `mailto:` link for the support inbox. */
export function mailtoLink(subject: string): string {
  return `mailto:${SITE.supportEmail}?subject=${encodeURIComponent(subject)}`;
}

/** True while the placeholders above are untouched, so the UI can warn you. */
export const SITE_PLACEHOLDERS_UNCHANGED =
  SITE.supportEmail.endsWith('example.com') || SITE.whatsappNumber === '910000000000';
