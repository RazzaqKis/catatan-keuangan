/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#15251f",
        muted: "#78847e",
        canvas: "#f7f8f6",
        forest: "#147d57",
        mint: "#e7f4ed",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 8px 30px rgba(20, 45, 32, 0.045)",
      },
    },
  },
  plugins: [],
};
