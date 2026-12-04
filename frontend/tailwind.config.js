/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#0e8a70",
          dark: "#0b705c",
        },
      },
    },
  },
  plugins: [],
};
