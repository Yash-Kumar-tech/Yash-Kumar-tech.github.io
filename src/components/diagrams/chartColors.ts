/** Chart series colours, built only from --dg-* tokens so they follow the theme. */
const mix = (token: string, pct: number, other = 'bg') => `color-mix(in srgb, var(--dg-${token}) ${pct}%, var(--dg-${other}))`;
export const C = {
  accentStrong: mix('accent', 75, 'ink'),
  accent: 'var(--dg-accent)',
  accent2: mix('accent', 82),
  accent3: mix('accent', 62),
  accent4: mix('accent', 44),
  violet: 'var(--dg-violet)',
  violet2: mix('violet', 78),
  indigo: 'var(--dg-indigo)',
  sky: 'var(--dg-sky)',
  teal: 'var(--dg-teal)',
  teal2: mix('teal', 80),
  teal3: mix('teal', 58),
  teal4: mix('teal', 40),
  amber: 'var(--dg-amber)',
  warn: 'var(--dg-warn)',
  green: 'var(--dg-green)',
  muted: 'var(--dg-muted)',
  muted2: mix('muted', 60),
  ink: 'var(--dg-ink)',
};
