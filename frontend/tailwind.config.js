/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        sentinel: {
          950: '#060911',
          900: '#0B0F19',
          850: '#101625',
          800: '#161F33',
          750: '#1E2A45',
          700: '#253556',
          600: '#334873',
          accent: '#06B6D4', // Cyan
          teal: '#14B8A6',
          amber: '#F59E0B',
          rose: '#F43F5E',
          critical: '#EF4444',
          high: '#F97316',
          medium: '#EAB308',
          low: '#10B981',
          neon: '#22D3EE'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Menlo', 'Monaco', 'Courier New', 'monospace'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
