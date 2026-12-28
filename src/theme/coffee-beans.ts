import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * THE COFFEE BEANS brand theme for Astryx.
 * Charcoal, roasted orange, cream and editorial type.
 */
export const coffeeBeansTheme = defineTheme({
  extends: neutralTheme,
  name: 'coffee-beans',
  typography: {
    scale: {base: 15, ratio: 1.2},
    body: {
      family: 'DM Sans',
      fallbacks: 'var(--font-dm-sans), "DM Sans", system-ui, sans-serif',
    },
    heading: {
      family: 'Space Grotesk',
      fallbacks: 'var(--font-space-grotesk), "Space Grotesk", system-ui, sans-serif',
      weight: 'semibold',
      weights: {1: 'bold', 2: 'bold', 3: 'semibold'},
    },
    code: {
      family: 'ui-monospace',
      fallbacks: '"SF Mono", "Cascadia Code", monospace',
    },
  },
  radius: {base: 8, multiplier: 0.75},
  motion: {fast: 140, medium: 260, slow: 640, ratio: 0.75},
  tokens: {
    '--color-accent': ['#E5A15B', '#E5A15B'],
    '--color-on-accent': ['#191919', '#191919'],
    '--color-background-body': ['#F2E9DB', '#151515'],
    '--color-background-surface': ['#FFFFFF', '#1E1E1E'],
    '--color-background-card': ['#FFFFFF', '#222222'],
    '--color-background-muted': ['#F7F1E8', '#292725'],
    '--color-background-popover': ['#FFFFFF', '#242424'],
    '--color-background-inverted': ['#191919', '#F2E9DB'],
    '--color-text-primary': ['#191919', '#F7F2EA'],
    '--color-text-secondary': ['#625C55', '#C4BAAD'],
    '--color-icon-primary': ['#191919', '#F7F2EA'],
    '--color-icon-secondary': ['#625C55', '#C4BAAD'],
    '--color-border': ['#E3D8C9', '#3A3632'],
    '--color-border-emphasized': ['#C8B9A5', '#5A534B'],
    '--color-border-control': ['#9B8E7D', '#6E655B'],
    '--focus-outline-color': '#E5A15B',
    '--font-family-body': 'var(--font-dm-sans, "DM Sans"), "DM Sans", system-ui, sans-serif',
    '--font-family-heading': 'var(--font-space-grotesk, "Space Grotesk"), "Space Grotesk", system-ui, sans-serif',
  },
  components: {
    button: {
      base: {
        borderRadius: '6px',
        fontWeight: '600',
        letterSpacing: '0.01em',
      },
    },
    card: {
      base: {
        borderRadius: '12px',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--color-border)',
      },
    },
    'side-nav-item': {
      base: {borderRadius: '6px'},
      'selected': {
        backgroundColor: 'color-mix(in srgb, var(--color-accent) 20%, transparent)',
        boxShadow: 'inset 3px 0 0 var(--color-accent)',
      },
    },
  },
});

export default coffeeBeansTheme;
