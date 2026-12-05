/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        slate: {
          50: "#F8FAFC",
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#172033",
        },
        brand: {
          DEFAULT: "#142D4E",
          dark: "#0f233e",
        },
        emerald: {
          50: "#ecfdf5",
          100: "#d8f3e8",
          300: "#7dd3ae",
          400: "#4cbe91",
          500: "#1B9A72",
          700: "#1B9A72",
          800: "#167a5b",
          900: "#115e46",
        },
        green: {
          50: "#f0fdf4",
          100: "#dcfce7",
          600: "#16A34A",
          700: "#15803d",
        },
        orange: {
          50: "#fffbeb",
          100: "#fef3c7",
          600: "#F59E0B",
          700: "#b45309",
        },
        red: {
          50: "#fef2f2",
          100: "#fee2e2",
          200: "#fecaca",
          500: "#ef4444",
          600: "#DC2626",
          700: "#b91c1c",
        },
      },
    },
  },
  plugins: [],
};
