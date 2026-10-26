/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          yellow: '#fed766',
          'yellow-light': '#fef08a',
          'yellow-dark': '#f59e0b',
          dark: '#18181b',
          cream: '#fcfbf7',
          panel: '#ffffff',
          sage: '#688b70',
        },
        primary: {
          DEFAULT: '#18181b',
          hover: '#27272a',
          light: '#fef08a',
        },
        surface: {
          base: '#ffffff',
          elevated: '#fcfbf7',
          subtle: '#f8fafc',
          muted: '#f1f5f9',
        },
        border: {
          DEFAULT: '#e2e8f0',
          dark: '#18181b',
        },
      },
      boxShadow: {
        'hard': '3px 3px 0px #18181b',
        'hard-sm': '2px 2px 0px #18181b',
        'hard-lg': '4px 4px 0px #18181b',
        'hard-yellow': '3px 3px 0px #fed766',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      textColor: {
        primary: '#18181b',
        secondary: '#64748b',
      },
    },
  },
  plugins: [],
}
