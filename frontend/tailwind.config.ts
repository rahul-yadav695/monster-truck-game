import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: { 900: '#0a0f1f', 800: '#111931', 700: '#1a2444', 600: '#243157' },
        flame: { 400: '#ffb03a', 500: '#ff8a1e', 600: '#f26a0a' },
        toxic: { 400: '#8dff5a', 500: '#5fe832', 600: '#3bc016' },
        sky2: { 400: '#59d2ff', 500: '#22b8ff', 600: '#0b93e0' },
        grape: { 500: '#a25cff', 600: '#7d33e6' },
      },
      fontFamily: {
        display: ['"Bungee"', '"Arial Black"', 'Impact', 'system-ui', 'sans-serif'],
        body: ['"Baloo 2"', 'Nunito', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        arcade: '0 6px 0 0 rgba(0,0,0,0.35), 0 12px 28px -6px rgba(0,0,0,0.55)',
        'arcade-sm': '0 4px 0 0 rgba(0,0,0,0.35), 0 8px 18px -6px rgba(0,0,0,0.5)',
        glow: '0 0 24px rgba(255,138,30,0.55)',
      },
      keyframes: {
        'float-y': { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        'pop-in': { '0%': { transform: 'scale(0.85)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        'slide-up': { '0%': { transform: 'translateY(24px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        'spin-slow': { to: { transform: 'rotate(360deg)' } },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.8' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        shimmer: { '100%': { transform: 'translateX(200%)' } },
      },
      animation: {
        'float-y': 'float-y 3s ease-in-out infinite',
        'pop-in': 'pop-in 220ms cubic-bezier(0.34,1.56,0.64,1) both',
        'slide-up': 'slide-up 320ms cubic-bezier(0.22,1,0.36,1) both',
        'spin-slow': 'spin-slow 8s linear infinite',
        'pulse-ring': 'pulse-ring 1.4s ease-out infinite',
        shimmer: 'shimmer 2.2s infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
