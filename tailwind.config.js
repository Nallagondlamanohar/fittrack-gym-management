/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#060809',
          900: '#0a0d10',
          850: '#0f1419',
          800: '#141a21',
          750: '#1a222b',
          700: '#222c37',
          600: '#2f3c4a',
        },
        neon: {
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          lime: '#a3e635',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(34, 197, 94, 0.18)',
        'glow-lg': '0 0 40px rgba(34, 197, 94, 0.25)',
        card: '0 8px 30px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
