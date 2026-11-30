/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#1F4D3A',
          hover: '#183F2F',
          light: '#E6EFE8',
          dark: '#143427',
        },
        surface: {
          page: '#F5F4EF',
          card: '#FFFFFF',
          border: '#E4E2D9',
          muted: '#F8F8F5',
        },
        ink: {
          DEFAULT: '#16211B',
          muted: '#6B7468',
          subtle: '#9CA39B',
        },
        brand: {
          forest: '#1F4D3A',
          sage: '#E6EFE8',
          dark: '#16211B',
          cream: '#F5F4EF',
          panel: '#FFFFFF',
          border: '#E4E2D9',
          muted: '#6B7468',
        },
        primary: {
          DEFAULT: '#1F4D3A',
          hover: '#183F2F',
          light: '#E6EFE8',
        },
        border: {
          DEFAULT: '#E4E2D9',
          soft: '#E4E2D9',
          dark: '#16211B',
        },
      },
      boxShadow: {
        'soft': '0 1px 3px 0 rgba(22, 33, 27, 0.04), 0 4px 12px 0 rgba(22, 33, 27, 0.03)',
        'card': '0 2px 8px -2px rgba(22, 33, 27, 0.05), 0 1px 4px -1px rgba(22, 33, 27, 0.03)',
        'elevated': '0 10px 25px -5px rgba(22, 33, 27, 0.08), 0 8px 10px -6px rgba(22, 33, 27, 0.04)',
      },
      fontFamily: {
        sans: ['"Inter"', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      textColor: {
        primary: '#16211B',
        secondary: '#6B7468',
      },
      keyframes: {
        'border-beam': {
          '100%': {
            'offset-distance': '100%',
          },
        },
      },
      animation: {
        'border-beam': 'border-beam var(--duration, 8s) infinite linear var(--delay, 0s)',
      },
    },
  },
  plugins: [],
}
