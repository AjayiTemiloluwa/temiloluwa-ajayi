/**
 * Search-engine ownership checks. Google Search Console → Add property → URL prefix →
 * HTML tag gives a line like
 *   <meta name="google-site-verification" content="AbC123..." />
 * Put only the content value here (one per property if Google gives different ones),
 * then deploy BOTH copies: `git push` (Vercel) and `npm run deploy:cf` (Cloudflare).
 * Keep the values after verifying: Google re-checks them and drops ownership if removed.
 */
export const googleSiteVerification: string[] = []

/** Bing Webmaster Tools → Add site → HTML meta tag (msvalidate.01): the content value. */
export const bingSiteVerification: string[] = []
