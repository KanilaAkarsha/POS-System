/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#64785f",
          dark: "#53694f",
        },
        emerald: {
          50: "#f2f3ed",
          100: "#e6e9df",
          300: "#c8d2bd",
          400: "#a8b59a",
          500: "#87977d",
          700: "#647960",
          800: "#53664f",
          900: "#414f3e",
        },
        green: {
          50: "#f2f4ef",
          100: "#e5e9df",
          600: "#64785f",
          700: "#53694f",
        },
        orange: {
          50: "#f6f2e9",
          100: "#eee6d4",
          600: "#92794f",
          700: "#786341",
        },
        red: {
          50: "#f7efeb",
          100: "#efe1da",
          200: "#e4cfc5",
          500: "#aa6e60",
          600: "#9b5e52",
          700: "#824d44",
        },
      },
    },
  },
  plugins: [],
};
