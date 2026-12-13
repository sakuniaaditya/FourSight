/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'sans-serif'],
      },
      colors: {
        ink: {
          950: '#05060f',
          900: '#0a0c1b',
          850: '#0e1124',
          800: '#12162e',
          700: '#1b2042',
          600: '#272d57',
          500: '#3a4174',
        },
        brand: {
          50: '#f3f0ff',
          100: '#e7e0ff',
          200: '#d0c2ff',
          300: '#b39bff',
          400: '#9673ff',
          500: '#7c4dff',
          600: '#6a35f0',
          700: '#5826cc',
        },
        electric: {
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
        },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(124,77,255,.25), 0 10px 40px -10px rgba(124,77,255,.45)',
        card: '0 1px 0 0 rgba(255,255,255,.04) inset, 0 20px 40px -24px rgba(0,0,0,.6)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #7c4dff 0%, #38bdf8 100%)',
        'radial-fade': 'radial-gradient(60% 50% at 50% 0%, rgba(124,77,255,.18) 0%, rgba(5,6,15,0) 100%)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(6px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        pulseDot: { '0%,80%,100%': { opacity: 0.2 }, '40%': { opacity: 1 } },
      },
      animation: {
        'fade-up': 'fade-up .35s ease-out both',
        shimmer: 'shimmer 1.6s infinite',
        'pulse-dot': 'pulseDot 1.2s infinite ease-in-out',
      },
    },
  },
  plugins: [],
};
