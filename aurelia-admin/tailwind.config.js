/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#10262A", 2: "#173A3F", 3: "#21505A" },
        gold: { DEFAULT: "#B8903A", light: "#EAD9A8", dark: "#8A6A22" },
        sand: { DEFAULT: "#F8F9FD", 2: "#F1F3FA" },
        leaf: "#2F8F6B",
        coral: "#D9604C",
        lagoon: "#2A8FA3",
        brand: {
          purple: "#6366F1",
          indigo: "#4F46E5",
          violet: "#7C3AED",
          lavender: "#EEF2FF",
          light: "#F8F9FD",
        },
      },
      fontFamily: {
        sans: ["Manrope", "system-ui", "sans-serif"],
        display: ["Cormorant Garamond", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 1px 3px rgba(16,38,42,.04), 0 8px 24px -12px rgba(16,38,42,.12)",
        card: "0 4px 20px -2px rgba(99, 102, 241, 0.05), 0 2px 6px -1px rgba(0, 0, 0, 0.03)",
        glow: "0 0 25px -5px rgba(99, 102, 241, 0.3)",
      },
    },
  },
  plugins: [],
};
