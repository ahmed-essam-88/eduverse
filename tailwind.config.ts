import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B1020",
        surface: "#111731",
        brand: {
          50: "#e9f4f1",
          100: "#cfe8e2",
          200: "#a3d2c8",
          300: "#6fb6a9",
          400: "#3f9a8b",
          500: "#1f7a6c",
          600: "#146155",
          700: "#0f4d45",
          800: "#0d3e38",
          900: "#0b322e"
        },
        paper: "#f7f3ea",
        clay: { 400: "#c98b5e", 500: "#b06f3f" },
        mint: { 400: "#3ddc97", 500: "#16b97a" },
        amber: { 400: "#ffb648", 500: "#f59e0b" }
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["Georgia", "Cambria", "Times New Roman", "serif"]
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,16,32,0.06), 0 8px 24px -12px rgba(11,16,32,0.25)",
        glow: "0 0 0 1px rgba(53,99,255,0.25), 0 12px 40px -12px rgba(53,99,255,0.55)"
      },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } }
      },
      animation: {
        "fade-up": "fade-up .35s ease-out both",
        shimmer: "shimmer 1.6s infinite"
      }
    }
  },
  plugins: []
};
export default config;
