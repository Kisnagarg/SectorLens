/** @type {import('tailwindcss').Config} */
export default {
  content: ['./popup.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        tv: {
          bg: '#131722',
          card: '#1E222D',
          border: '#2A2E39',
          hover: '#2A2E39',
          active: '#1C2B4A',
          selected: '#2962FF',
          text: '#D1D4DC',
          muted: '#787B86',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
