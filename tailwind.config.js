/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        chassis: {
          950: '#070a0f',
          900: '#0b1018',
          850: '#0f1622',
          800: '#141d2e',
          700: '#1e2b42',
          600: '#2d3f5e',
        },
        accent: {
          cyan: '#06b6d4',
          'cyan-bright': '#22d3ee',
          amber: '#f59e0b',
          emerald: '#10b981',
          crimson: '#ef4444',
          indigo: '#6366f1',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        panel: '0 4px 24px -6px rgba(0, 0, 0, 0.55), inset 0 1px 0 0 rgba(148, 163, 184, 0.06)',
        'glow-cyan': '0 0 18px rgba(6, 182, 212, 0.35)',
        'glow-crimson': '0 0 22px rgba(239, 68, 68, 0.45)',
      },
    },
  },
  plugins: [],
};
