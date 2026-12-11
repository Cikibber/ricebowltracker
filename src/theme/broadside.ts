// Hallmark "Broadside" (colourway: bill, dark = inked) mapped onto Astryx roles.
// Hallmark owns the look; Astryx components read these tokens. Edit here, then
// run `npx astryx theme build src/theme/broadside.ts`.
import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

const paper = 'oklch(92% 0.028 88)';
const paper2 = 'oklch(88.5% 0.032 88)';
const paper3 = 'oklch(85% 0.036 86)';
const ink = 'oklch(18% 0.01 50)';
const ink2 = 'oklch(30% 0.012 50)';

const rule = 'oklch(75% 0.028 82)';
const vermilion = 'oklch(53% 0.19 33)';
const buffInk = 'oklch(95.5% 0.018 88)';

// inked colourway
const inkPaper = 'oklch(17% 0.01 60)';
const inkPaper2 = 'oklch(22% 0.012 60)';
const inkPaper3 = 'oklch(27% 0.014 60)';
const inkText = 'oklch(92% 0.028 88)';
const inkMuted = 'oklch(72% 0.025 80)';
const inkRule = 'oklch(38% 0.015 60)';
const vermilionLit = 'oklch(63% 0.19 33)';

export const broadsideTheme = defineTheme({
  name: 'broadside',
  extends: neutralTheme,
  tokens: {
    '--color-accent': [vermilion, vermilionLit],
    '--color-on-accent': [buffInk, inkPaper],
    '--color-background-body': [paper, inkPaper],
    '--color-background-surface': [paper, inkPaper],
    '--color-background-card': [paper2, inkPaper2],
    '--color-background-popover': [paper, inkPaper2],
    '--color-background-muted': [paper3, inkPaper3],
    '--color-background-inverted': [ink, inkText],
    '--color-text-primary': [ink, inkText],
    '--color-text-secondary': [ink2, inkMuted],
    '--color-border': [rule, inkRule],
    '--color-border-emphasized': [ink, inkText],
    '--color-border-control': [ink, inkText],
    '--focus-outline-color': 'var(--color-accent)',
    '--focus-outline-width': '2px',
    '--focus-outline-offset': '2px',
    '--shadow-low': 'none',
    '--shadow-med': 'none',
    '--shadow-high': '0 0 0 1px var(--color-border-emphasized)',
    '--radius-inner': '0',
    '--radius-element': '0',
    '--radius-container': '0',
    '--radius-page': '0',
    '--radius-full': '0',
    '--font-family-body': '"Archivo Narrow", "Arial Narrow", ui-sans-serif, sans-serif',
    '--font-family-heading': '"Bevan", Georgia, serif',
    '--font-family-code': 'ui-monospace, "SFMono-Regular", Consolas, monospace',
    '--size-element-sm': '2rem',
    '--size-element-md': '2.5rem',
    '--size-element-lg': '3rem',
  },
});

export default broadsideTheme;
