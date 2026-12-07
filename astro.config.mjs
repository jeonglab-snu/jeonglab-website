// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// In GitHub Actions, actions/configure-pages tells us where the site is served:
// https://jeonglab-snu.github.io/jeonglab-website/ before the custom domain is set,
// https://jeonglab.snu.ac.kr/ after. Locally both default to the custom domain.
// Pages reports http:// until HTTPS is enforced; the site is always served over https.
const site = (process.env.SITE_ORIGIN || 'https://jeonglab.snu.ac.kr').replace(/^http:\/\//, 'https://');
const base = process.env.SITE_BASE_PATH || '/';
const to = (p) => base.replace(/\/$/, '') + p;

export default defineConfig({
  site,
  base,
  integrations: [sitemap()],
  trailingSlash: 'ignore',
  // Old Google Sites addresses keep working after the move.
  redirects: {
    '/home': to('/'),
    '/professor': to('/people/dae-hong-jeong'),
    '/members': to('/people'),
    '/photos': to('/news'),
    '/publication/raman-spectroscopy': to('/publications?area=raman'),
    '/publication/science-education': to('/publications?area=education'),
  },
});
