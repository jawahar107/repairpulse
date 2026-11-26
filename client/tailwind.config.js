/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eef4ff', 100: '#dbe7ff', 500: '#3b6cf6', 600: '#2553e6', 700: '#1d41c4', 900: '#172a6b' },
      },
      keyframes: { pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } } },
      animation: { pulseDot: 'pulseDot 1.6s ease-in-out infinite' },
    },
  },
  plugins: [],
};
