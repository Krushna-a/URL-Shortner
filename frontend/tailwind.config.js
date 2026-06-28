export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      colors: {
        surface: "#fafafa",
        card: "#ffffff",
        border: "#e5e5e5",
        muted: "#a3a3a3",
        subtle: "#f5f5f5",
        ink: "#171717",
        accent: "#2563eb",
      },
    },
  },
  plugins: [],
};
