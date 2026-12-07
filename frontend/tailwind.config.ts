import type { Config } from "tailwindcss";

/**
 * Helpdesk brand palette. The numeric steps are interpolated between the
 * brand's six named colours so that every Tailwind shade utility resolves to
 * something on-brand; the named keys are the canonical guide values.
 */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        helpdesk: {
          50: "#F4F8FC",  // Soft Background
          100: "#E3EFFA",
          200: "#A9D3F1", // Sky Blue
          300: "#7FBCEA",
          400: "#149BEF", // Bright Blue
          500: "#0E88D5",
          600: "#0876BF", // Primary Blue
          700: "#065A94", // Dark Blue
          800: "#064B7C",
          900: "#04375A",
          950: "#022740",
          primary: "#0876BF",
          dark: "#065A94",
          bright: "#149BEF",
          orange: "#F6951B",
          sky: "#A9D3F1",
          soft: "#F4F8FC",
        },
        // Kept so existing components stay valid while they migrate.
        brand: {
          50: "#F4F8FC",
          100: "#E3EFFA",
          200: "#A9D3F1",
          500: "#149BEF",
          600: "#0876BF",
          700: "#065A94",
          900: "#04375A",
        },
      },
      backgroundImage: {
        "helpdesk-blue":
          "linear-gradient(90deg, #065A94 0%, #0876BF 50%, #149BEF 100%)",
        "helpdesk-orange": "linear-gradient(90deg, #F6951B, #FFB21A)",
      },
    },
  },
  plugins: [],
};

export default config;
