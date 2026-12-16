import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

export default {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        headline: ['var(--font-manrope)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        nv: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        'nv-display': ['var(--font-manrope)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        wordmark: ['var(--font-wordmark)', 'ui-serif', 'Georgia', 'serif'],
      },
      /* Clean clinical-botanical type scale: Manrope headings with tight tracking, Inter body. */
      fontSize: {
        'nv-hero': ['clamp(32px, 6.5vw, 68px)', { lineHeight: '1.04', letterSpacing: '-0.035em', fontWeight: '700' }],
        'nv-display': ['clamp(28px, 4.8vw, 56px)', { lineHeight: '1.08', letterSpacing: '-0.03em', fontWeight: '700' }],
        'nv-figure': ['clamp(32px, 4vw, 44px)', { lineHeight: '1.05', letterSpacing: '-0.03em', fontWeight: '700' }],
        'nv-statement': [
          'clamp(22px, 3.8vw, 38px)',
          { lineHeight: '1.22', letterSpacing: '-0.025em', fontWeight: '600' },
        ],
        'nv-title': ['clamp(20px, 3vw, 30px)', { lineHeight: '1.18', letterSpacing: '-0.025em', fontWeight: '700' }],
        'nv-lead': ['clamp(19px, 2.6vw, 26px)', { lineHeight: '1.28', letterSpacing: '-0.02em', fontWeight: '600' }],
        'nv-contact': ['20px', { lineHeight: '1.35', letterSpacing: '-0.02em', fontWeight: '600' }],
        'nv-quote': ['19px', { lineHeight: '1.45', letterSpacing: '-0.015em', fontWeight: '500' }],
        'nv-intro': ['17px', { lineHeight: '1.5', letterSpacing: '-0.01em', fontWeight: '500' }],
        'nv-body': ['16px', { lineHeight: '1.6', letterSpacing: '-0.005em' }],
        'nv-label': ['14px', { lineHeight: '1.4', letterSpacing: '0', fontWeight: '500' }],
        'nv-small': ['13px', { lineHeight: '1.45', letterSpacing: '0' }],
        'nv-wordmark': ['28px', { lineHeight: '34px', letterSpacing: '-0.02em', fontWeight: '400' }],
        'nv-wordmark-lg': ['44px', { lineHeight: '48px', letterSpacing: '-0.02em', fontWeight: '400' }],
      },
      maxWidth: {
        'nv-container': 'var(--nv-container)',
      },
      spacing: {
        'nv-gutter': 'var(--nv-gutter)',
        'nv-gap': 'var(--nv-gap)',
        'nv-header': 'var(--nv-header-height)',
      },
      transitionTimingFunction: {
        nv: 'var(--nv-ease)',
      },
      transitionDuration: {
        'nv-control': '300ms',
        'nv-overlay': '500ms',
      },
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          // Gold that is legible as small text on a light surface. See the
          // token's comment in globals.css for why it is not just --primary.
          text: 'hsl(var(--primary-text))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        leaf: 'hsl(var(--leaf))',
        nv: {
          page: 'var(--nv-page)',
          ink: 'var(--nv-ink)',
          muted: 'var(--nv-muted)',
          faint: 'var(--nv-faint)',
          card: 'var(--nv-card)',
          line: 'var(--nv-line)',
          glass: 'var(--nv-glass)',
          danger: 'var(--nv-danger)',
          accent: 'var(--nv-accent)',
          'accent-soft': 'var(--nv-accent-soft)',
          tint: {
            sage: 'var(--nv-tint-sage)',
            ivory: 'var(--nv-tint-ivory)',
            cloud: 'var(--nv-tint-cloud)',
            sand: 'var(--nv-tint-sand)',
            amber: 'var(--nv-tint-amber)',
            lilac: 'var(--nv-tint-lilac)',
          },
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        'nv-card': 'var(--nv-radius-card)',
        'nv-inner': 'var(--nv-radius-inner)',
        'nv-pill': 'var(--nv-radius-pill)',
      },
      letterSpacing: {
        luxe: '0.28em',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'ken-burns': {
          from: { transform: 'scale(1)' },
          to: { transform: 'scale(1.08)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'fade-up': 'fade-up 0.7s cubic-bezier(0.16, 1, 0.3, 1) both',
        'ken-burns': 'ken-burns 12s ease-out both',
        'nv-overlay-in': 'nv-overlay-in var(--nv-duration-overlay) var(--nv-ease) both',
        'nv-overlay-out': 'nv-overlay-out 350ms var(--nv-ease) both',
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
