import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#101828",
        muted: "#667085",
        paper: "#F5F7FB",
        line: "#DCE4EF",
        accent: "#0EA5A4",
        signal: "#F59E0B",
        brand: {
          navy: "#0B1220",
          blue: "#2563EB",
          cyan: "#06B6D4",
          mint: "#CCFBF1",
          soft: "#EEF6FF"
        }
      },
      boxShadow: {
        soft: "0 14px 40px rgba(15, 23, 42, 0.08)",
        card: "0 10px 28px rgba(15, 23, 42, 0.07)",
        glow: "0 20px 60px rgba(14, 165, 164, 0.22)"
      },
      borderRadius: {
        xl: "18px",
        "2xl": "24px"
      }
    }
  },
  plugins: []
};

export default config;
