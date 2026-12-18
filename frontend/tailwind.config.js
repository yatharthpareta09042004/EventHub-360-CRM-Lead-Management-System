/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        saasCanvas: '#F7F9FC',
        saasCard: '#FFFFFF',
        saasBorder: '#EEF1F6',
        saasBlue: '#1C8EFF',
        saasPink: '#F45B9E',
        saasMint: '#10B981',
        saasInk: '#111827',
        saasMuted: '#64748B',
      },
      fontFamily: {
        outfit: ['"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
