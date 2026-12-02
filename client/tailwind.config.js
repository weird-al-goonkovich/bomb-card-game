/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace'],
        retro: ['"VT323"', '"Silkscreen"', 'monospace'],
      },
      colors: {
        tableBg: '#09090D',
        panelBg: '#14141C',
        cardBg: '#101016',
        neonCrimson: '#FF2A55',
        neonCyan: '#00F0FF',
        neonAmber: '#FF9900',
        neonLime: '#39FF14',
        neonMagenta: '#D946EF',
        electricWhite: '#F8FAFC',
      },
    },
  },
  plugins: [],
};
