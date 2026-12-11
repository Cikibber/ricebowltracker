// "Blirik enamel" mapped onto Astryx roles, matching the storefront tokens in
// src/styles/public/tokens.css: white enamel, a dark pandan-green rim,
// kecap-brown ink, Plus Jakarta Sans. Edit here, then run
// `npx astryx theme build src/theme/enamel.ts`.
import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

// light: white enamel
const paper = '#fbfbf8';
const card = '#ffffff';
const pandan = '#eef3ef';
const ink = '#23201d';
const ink2 = '#5c554e';
const rule = '#dce2dd';
const ruleStrong = '#7d8f84'; // 3:1 on paper, for input edges (WCAG 1.4.11)
const green = '#1e5a47';

// dark: enamel at night, the rim lit
const night = '#141a17';
const night2 = '#1b2420';
const night3 = '#243029';
const nightText = '#eef3ef';
const nightMuted = '#a9b6ae';
const nightRule = '#33433a';
const nightRuleStrong = '#6f857a';
const greenLit = '#7cc4a6';

export const enamelTheme = defineTheme({
  name: 'enamel',
  extends: neutralTheme,
  tokens: {
    '--color-accent': [green, greenLit],
    '--color-accent-muted': ['#dfe8e2', night3],
    '--color-on-accent': ['#ffffff', night],
    '--color-background-body': [paper, night],
    '--color-background-surface': [paper, night],
    '--color-background-card': [card, night2],
    '--color-background-popover': [card, night2],
    '--color-background-muted': [pandan, night3],
    '--color-background-inverted': [ink, nightText],
    '--color-text-primary': [ink, nightText],
    '--color-text-secondary': [ink2, nightMuted],
    '--color-border': [rule, nightRule],
    '--color-border-emphasized': [ruleStrong, nightRuleStrong],
    '--color-border-control': [ruleStrong, nightRuleStrong],
    '--focus-outline-color': 'var(--color-accent)',
    '--focus-outline-width': '2px',
    '--focus-outline-offset': '2px',
    '--shadow-low': '0 1px 2px rgb(35 32 29 / 0.06)',
    '--shadow-med': '0 1px 0 rgb(35 32 29 / 0.05), 0 8px 24px -12px rgb(35 32 29 / 0.25)',
    '--shadow-high': '0 1px 0 rgb(35 32 29 / 0.06), 0 16px 40px -16px rgb(35 32 29 / 0.35)',
    '--radius-inner': '8px',
    '--radius-element': '12px',
    '--radius-container': '16px',
    '--radius-page': '24px',
    '--radius-full': '999px',
    '--font-family-body': '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    '--font-family-heading': '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    '--font-family-code': 'ui-monospace, "SFMono-Regular", Consolas, monospace',
    // phone-first: thumb-sized controls
    '--size-element-sm': '2.25rem',
    '--size-element-md': '2.75rem',
    '--size-element-lg': '3.25rem',
  },
});

export default enamelTheme;
