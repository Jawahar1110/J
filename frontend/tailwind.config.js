/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#1F5D3F",
        clay: "#C77B4A",
      },
    },
  },
  darkMode: "class",
  plugins: [],
};
