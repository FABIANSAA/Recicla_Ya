/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.js', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          dark: '#0B3B24',
          primary: '#1E7E48',
          lime: '#A3D936',
          surface: '#F4F6F4',
          card: '#FFFFFF',
          mint: '#E6F4EC',
        },
        status: {
          pending: '#2563EB',
          process: '#D97706',
          done: '#16A34A',
        },
      },
    },
  },
  plugins: [],
};
