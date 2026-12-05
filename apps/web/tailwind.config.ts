import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F1E7',
        surface: '#FFFDF8',
        table: '#EAE0CE',
        felt: '#DDE5D7',
        borderWarm: '#E2D6C1',
        textPrimary: '#3A2C20',
        textMuted: '#7A6A58',
        terracotta: '#C45D3E',
        olive: '#56704F',
        boardDark: '#8F6A4A',
        boardLight: '#EFE3CE',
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
