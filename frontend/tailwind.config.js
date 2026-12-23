/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        wedding: {
          deep: '#0a0a0f',
          dark: '#12121e',
          card: '#1a1a2e',
          gold: '#dfb857',
          goldLight: '#f3d993',
          rose: '#e28f8f',
          text: '#f1f1f5',
          muted: '#8e8ea8',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
