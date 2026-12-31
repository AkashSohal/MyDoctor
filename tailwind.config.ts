import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f1f7f6',
          100: '#dcebe8',
          200: '#b9d7d1',
          300: '#8bbbb2',
          400: '#59988d',
          500: '#357a6f',
          600: '#1f6157',
          700: '#184e46',
          800: '#143f39',
          900: '#10322e',
          950: '#071b19',
        },
        secondary: {
          50: '#f7f8f9',
          100: '#eef0f2',
          200: '#dde1e6',
          300: '#c5cbd3',
          400: '#8c96a4',
          500: '#606b7a',
          600: '#454f5d',
          700: '#313a46',
          800: '#1f2731',
          900: '#11171f',
          950: '#080c11',
        },
        accent: {
          50: '#fdf8f3',
          100: '#f9ede0',
          200: '#f2d8bd',
          300: '#e8bc91',
          400: '#db9a5e',
          500: '#c97e3b',
          600: '#ad652a',
          700: '#8c4f22',
          800: '#71401f',
          900: '#5c361d',
          950: '#321b0d',
        },
        teal: {
          50: '#f2f8f7',
          100: '#deecea',
          200: '#bdd9d5',
          300: '#92bfb8',
          400: '#639e95',
          500: '#3d7f76',
          600: '#27655d',
          700: '#1e504a',
          800: '#18403c',
          900: '#133330',
          950: '#081b19',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
        serif: ['var(--font-display)', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'soft': '0 4px 16px -4px rgba(17, 23, 31, 0.08), 0 1px 3px 0 rgba(17, 23, 31, 0.04)',
        'card': '0 1px 2px 0 rgba(17, 23, 31, 0.04)',
        'glow': '0 2px 8px -2px rgba(17, 23, 31, 0.08)',
        'glow-lg': '0 8px 24px -6px rgba(17, 23, 31, 0.1)',
        'float': '0 16px 40px -12px rgba(17, 23, 31, 0.14), 0 2px 6px -1px rgba(17, 23, 31, 0.05)',
        'card-hover': '0 8px 24px -8px rgba(17, 23, 31, 0.1), 0 2px 4px -1px rgba(17, 23, 31, 0.04)',
        'inner-glow': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
      },
      borderRadius: {
        'xl': '0.75rem',
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out forwards',
        'fade-in-up': 'fade-in-up 0.35s ease-out forwards',
        'fade-in-down': 'fade-in-down 0.3s ease-out forwards',
        'slide-up': 'slide-up 0.3s ease-out forwards',
        'slide-down': 'slide-down 0.25s ease-out forwards',
        'slide-in-left': 'slide-in-left 0.3s ease-out forwards',
        'slide-in-right': 'slide-in-right 0.3s ease-out forwards',
        'scale-in': 'scale-in 0.2s ease-out forwards',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in-down': {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-down': {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-left': {
          '0%': { opacity: '0', transform: 'translateX(-12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translateX(12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.19, 1, 0.22, 1)',
      },
    },
  },
  plugins: [],
}
export default config
