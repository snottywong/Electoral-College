import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Aptos"', '"IBM Plex Sans"', '"Segoe UI Variable"', 'sans-serif'],
        display: ['"Aptos Display"', '"Trebuchet MS"', '"Segoe UI Variable Display"', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 24px 60px rgba(13, 34, 29, 0.18)',
      },
      colors: {
        ink: '#11211b',
        panel: '#f6fbf6',
        accent: '#21523d',
      },
      backgroundImage: {
        'page-grid':
          'linear-gradient(rgba(22, 49, 40, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(22, 49, 40, 0.08) 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
} satisfies Config;
