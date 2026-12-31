import type { Facts } from '../../src/shared/types'

/**
 * googlecloudinvitation.com as analyzed on 2026-12-16: React SPA, fake captcha,
 * Google/Okta login, credentials and MFA codes sent to a Telegram bot.
 * Domain registered the same day.
 */
export const googleCloudInvitation: Facts = {
  page: {
    url: 'https://googlecloudinvitation.com/',
    hostname: 'googlecloudinvitation.com',
    title: 'Google Cloud - Portal',
    hasPasswordField: true,
    hasEmailField: true,
    hasVisibleCredentialField: true,
    asksForPassword: true,
    loginBrands: ['google', 'okta'],
    brandMentions: ['google', 'okta'],
    externalFormActions: [],
    exfilCodeHits: ['api.telegram.org/bot'],
  },
  network: { exfilRequests: [] },
  domain: { domain: 'googlecloudinvitation.com', ageDays: 0, registrar: 'NameSilo, LLC' },
  // cPanel shared hosting: MX points back at the domain itself, so no DNS rule fires.
  dns: {
    domain: 'googlecloudinvitation.com',
    ns: ['pro1.webrserver.com', 'pro2.webrserver.com', 'pro3.webrserver.com', 'pro4.webrserver.com'],
    mx: [{ priority: 0, host: 'googlecloudinvitation.com' }],
  },
}

/** Same kit on first load: only the HTML shell and the domain, before the form renders. */
export const googleCloudInvitationShell: Facts = {
  page: {
    ...googleCloudInvitation.page!,
    hasPasswordField: false,
    hasEmailField: false,
    hasVisibleCredentialField: true,
    asksForPassword: false,
    exfilCodeHits: [],
  },
  network: { exfilRequests: [] },
  domain: googleCloudInvitation.domain,
}

/** The real Google sign-in page. */
export const googleSignIn: Facts = {
  page: {
    url: 'https://accounts.google.com/signin',
    hostname: 'accounts.google.com',
    title: 'Sign in - Google Accounts',
    hasPasswordField: true,
    hasEmailField: true,
    hasVisibleCredentialField: true,
    asksForPassword: true,
    loginBrands: ['google'],
    brandMentions: ['google'],
    externalFormActions: [],
    exfilCodeHits: [],
  },
  network: { exfilRequests: [] },
}

/** A small, legitimate site with its own login and an old domain. */
export const forumLogin: Facts = {
  page: {
    url: 'https://forum.example.org/login',
    hostname: 'forum.example.org',
    title: 'Login - Example Forum',
    hasPasswordField: true,
    hasEmailField: true,
    hasVisibleCredentialField: true,
    asksForPassword: true,
    loginBrands: [],
    brandMentions: [],
    externalFormActions: [],
    exfilCodeHits: [],
  },
  network: { exfilRequests: [] },
  domain: { domain: 'example.org', ageDays: 9000 },
}
