// Prefixes site-internal paths with the deploy base.
// On https://jeonglab-snu.github.io/jeonglab-website/ the base is /jeonglab-website;
// on the custom domain jeonglab.snu.ac.kr it is /.
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (p?: string) => (p && p.startsWith('/') && !p.startsWith('//') ? base + p : p ?? '');
export const stripBase = (p: string) => (base && p.startsWith(base) ? p.slice(base.length) || '/' : p);
