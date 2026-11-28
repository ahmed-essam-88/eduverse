import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B1020",
        surface: "#111731",
        brand: {
          50: "#eef4ff",
          100: "#dce7ff",
          200: "#b9d0ff",
          300: "#8bb0ff",
          400: "#5b8cff",
          500: "#3563ff",
          600: "#1f45e6",
          700: "#1734b4",
          800: "#152d8f",
          900: "#162a72"
        },
        mint: { 400: "#3ddc97", 500: "#16b97a" },
        amber: { 400: "#ffb648", 500: "#f59e0b" }
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"]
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
