import type { Config } from 'tailwindcss';

/**
 * Design tokens from the Figma export (see CLAUDE.md).
 * Named colours so components read `bg-surface`, `text-muted`, `border-border`, etc.
 */
const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#4338CA',
        background: '#F8FAFC',
        surface: '#FFFFFF',
        border: '#E2E8F0',
        success: '#059669',
        warning: '#D97706',
        danger: '#DC2626',
        text: '#0F172A',
        muted: '#64748B',
        admin: {
          bg: '#0B1120',
          surface: '#111827',
          border: '#1F2937',
          accent: '#6366F1',
        },
      },
      borderRadius: {
        DEFAULT: '12px',
        card: '12px',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
