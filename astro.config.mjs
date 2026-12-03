// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://jeonglab.snu.ac.kr',
  integrations: [sitemap()],
  trailingSlash: 'ignore',
  // Old Google Sites addresses keep working after the move.
  redirects: {
    '/home': '/',
    '/professor': '/people/dae-hong-jeong',
    '/members': '/people',
    '/photos': '/news',
    '/publication/raman-spectroscopy': '/publications?area=raman',
    '/publication/science-education': '/publications?area=education',
  },
});
