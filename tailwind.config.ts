import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          whatsapp: '#25D366',
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Noto Sans"', '"Noto Sans Malayalam"', '"Noto Sans Devanagari"', '"Noto Sans Arabic"', 'sans-serif'],
      },
      // Tailwind v4 shadow names are used across the app; define them so they actually render
      boxShadow: {
        '2xs': '0 1px 0 0 rgb(15 23 42 / 0.05)',
        xs: '0 1px 2px 0 rgb(15 23 42 / 0.06), 0 1px 1px 0 rgb(15 23 42 / 0.04)',
        soft: '0 10px 30px -12px rgb(15 23 42 / 0.18)',
        glow: '0 18px 50px -20px rgb(5 150 105 / 0.45)',
      },
      minHeight: { 13: '3.25rem' },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
      animation: { fadeIn: 'fadeIn 200ms ease-out both' },
    },
  },
  plugins: [],
};
export default config;
