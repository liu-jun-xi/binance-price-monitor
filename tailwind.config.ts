import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f2f4f7",
          100: "#e3e7ee",
          200: "#c5cddb",
          300: "#9aa8bf",
          400: "#6b7d9a",
          500: "#51627f",
          600: "#3f4d66",
          700: "#343f54",
          800: "#2d3647",
          900: "#1a2030",
          950: "#0d111a",
        },
        accent: {
          DEFAULT: "#2dd4bf",
          green: "#22c55e",
          red: "#ef4444",
          amber: "#f59e0b",
          cyan: "#22d3ee",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Segoe UI", "sans-serif"],
        mono: ["var(--font-geist-mono)", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
