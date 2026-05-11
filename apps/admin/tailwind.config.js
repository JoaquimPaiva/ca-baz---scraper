/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#f3f5f7',
        ink: '#1f2937',
        brand: '#116530',
        brandDark: '#0b4d24'
      }
    }
  },
  plugins: []
};
