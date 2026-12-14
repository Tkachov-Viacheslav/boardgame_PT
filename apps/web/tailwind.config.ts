import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        table: 'rgb(var(--color-table) / <alpha-value>)',
        felt: 'rgb(var(--color-felt) / <alpha-value>)',
        borderWarm: 'rgb(var(--color-border-warm) / <alpha-value>)',
        textPrimary: 'rgb(var(--color-text-primary) / <alpha-value>)',
        textMuted: 'rgb(var(--color-text-muted) / <alpha-value>)',
        terracotta: 'rgb(var(--color-terracotta) / <alpha-value>)',
        terracottaHover: 'rgb(var(--color-terracotta-hover) / <alpha-value>)',
        olive: 'rgb(var(--color-olive) / <alpha-value>)',
        oliveHover: 'rgb(var(--color-olive-hover) / <alpha-value>)',
        onAccent: 'rgb(var(--color-on-accent) / <alpha-value>)',
        boardDark: 'rgb(var(--color-board-dark) / <alpha-value>)',
        boardLight: 'rgb(var(--color-board-light) / <alpha-value>)',
      },
      fontFamily: {
        serif: ['var(--font-literata)', 'Georgia', 'serif'],
        display: ['var(--font-literata)', 'Georgia', 'serif'],
        sans: ['var(--font-manrope)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
