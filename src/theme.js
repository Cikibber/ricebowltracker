import { createTheme, rem } from '@mantine/core';

const riceBowlTheme = createTheme({
  // Premium color palette — warm amber primary, earthy tones
  colors: {
    amber: [
      '#FFF8E1', '#FFECB3', '#FFE082', '#FFD54F', '#FFCA28',
      '#FFC107', '#FFB300', '#FFA000', '#FF8F00', '#FF6F00',
    ],
    bowl: [
      '#FBE9E7', '#FFCCBC', '#FFAB91', '#FF8A65', '#FF7043',
      '#FF5722', '#F4511E', '#E64A19', '#D84315', '#BF360C',
    ],
    charcoal: [
      '#F5F5F5', '#E8E8E8', '#D4D4D4', '#A3A3A3', '#737373',
      '#525252', '#404040', '#303030', '#1E1E1E', '#141414',
    ],
    cream: [
      '#FFFDF7', '#FFF9E8', '#FFF3D0', '#FFEDB8', '#FFE7A0',
      '#FFE188', '#FFDB70', '#FFD558', '#FFCF40', '#FFC928',
    ],
  },

  primaryColor: 'amber',
  primaryShade: { light: 6, dark: 5 },

  fontFamily: '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontFamilyMonospace: '"JetBrains Mono", "Fira Code", monospace',

  headings: {
    fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
    fontWeight: '700',
    sizes: {
      h1: { fontSize: rem(40), lineHeight: '1.15' },
      h2: { fontSize: rem(32), lineHeight: '1.2' },
      h3: { fontSize: rem(24), lineHeight: '1.3' },
      h4: { fontSize: rem(20), lineHeight: '1.35' },
    },
  },

  radius: {
    xs: rem(4),
    sm: rem(8),
    md: rem(12),
    lg: rem(16),
    xl: rem(24),
  },

  defaultRadius: 'md',

  shadows: {
    xs: '0 1px 2px rgba(0, 0, 0, 0.04)',
    sm: '0 2px 8px rgba(0, 0, 0, 0.06)',
    md: '0 4px 16px rgba(0, 0, 0, 0.08)',
    lg: '0 8px 32px rgba(0, 0, 0, 0.12)',
    xl: '0 16px 48px rgba(0, 0, 0, 0.16)',
  },

  other: {
    gradients: {
      hero: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
      card: 'linear-gradient(145deg, rgba(255,193,7,0.08) 0%, rgba(255,87,34,0.04) 100%)',
      gold: 'linear-gradient(135deg, #FFB300 0%, #FF8F00 100%)',
      warm: 'linear-gradient(135deg, #FF7043 0%, #FF5722 100%)',
      dark: 'linear-gradient(180deg, #1E1E1E 0%, #141414 100%)',
    },
  },

  components: {
    Button: {
      defaultProps: {
        radius: 'md',
      },
      styles: () => ({
        root: {
          fontWeight: 600,
          letterSpacing: '0.01em',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        },
      }),
    },
    Card: {
      defaultProps: {
        radius: 'lg',
      },
      styles: () => ({
        root: {
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        },
      }),
    },
    TextInput: {
      defaultProps: {
        radius: 'md',
      },
    },
    PasswordInput: {
      defaultProps: {
        radius: 'md',
      },
    },
    Badge: {
      defaultProps: {
        radius: 'md',
      },
    },
    Paper: {
      defaultProps: {
        radius: 'lg',
      },
    },
  },
});

export default riceBowlTheme;
