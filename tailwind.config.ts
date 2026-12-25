import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ground: "#060a13",
        surface: "#0e1524",
        rule: "#25304a",
        ink: "#ebeff7",
        inkMuted: "#9ba8c0",
        // The only warm colour: it marks what can be opened
        lantern: "#e8b777",
      },
      borderRadius: {
        stage: "20px",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        signature: ["var(--font-signature)", "cursive"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
