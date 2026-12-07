/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        orbital: {
          bg: '#0B111E',
          surface: '#111A2C',
          elevated: '#182338',
          border: 'rgba(148, 163, 184, 0.16)',
        },
        daylight: {
          bg: '#F6F7F9',
          surface: '#FFFFFF',
          elevated: '#EDF0F5',
          border: '#CBD5E1',
        },
      },
    },
  },
  plugins: [],
}
