/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
      },
      colors: {
        // Core BriefReady product palette
        ivory: {
          50: '#F7F4EF',
          100: '#EFEAE1',
          200: '#E5DDD0',
        },
        plum: {
          950: '#25213A',
          900: '#39236D',
          800: '#492F85',
          700: '#553799',
          600: '#6844B5',
          500: '#7D5CC4',
        },
        lavender: {
          50: '#F6F3FC',
          100: '#EEE8FA',
          200: '#DED3F5',
          300: '#C6B4EB',
        },
        gold: {
          50: '#FBF5E6',
          200: '#EBD39D',
          500: '#B88735',
          600: '#9A6F26',
        },
        // Internal application workspace palette (leaves homepage colours untouched).
        ws: {
          bg: '#F0EBF8',
          section: '#E7DDF4',
          surface: '#FBF9FE',
          ink: '#29243A',
          muted: '#777087',
          border: '#DED5E9',
        },
        // Harmonised alias so any remaining classes match the deep-purple & lavender system.
        navy: {
          950: '#25213A',
          900: '#39236D',
          800: '#492F85',
          700: '#553799',
          600: '#6844B5',
          100: '#EEE8FA',
          50: '#F6F3FC',
        },
      },
      boxShadow: {
        paper: '0 18px 42px -18px rgba(57, 35, 109, 0.14), 0 6px 16px -10px rgba(37, 33, 58, 0.08)',
        soft: '0 10px 28px -16px rgba(57, 35, 109, 0.12), 0 2px 6px rgba(37, 33, 58, 0.04)',
        badge: '0 10px 24px -8px rgba(57, 35, 109, 0.16), 0 2px 8px rgba(37, 33, 58, 0.05)',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        floatReverse: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(6px)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'float-slow': 'floatSlow 6.5s ease-in-out infinite',
        'float-delayed': 'floatSlow 7.5s ease-in-out 1.2s infinite',
        'float-reverse': 'floatReverse 7s ease-in-out 0.6s infinite',
        'fade-up': 'fadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-up-delayed': 'fadeUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both',
      },
    },
  },
  plugins: [],
};
