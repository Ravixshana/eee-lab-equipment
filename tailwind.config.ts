import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111C45",
        muted: "#4A5380",
        line: "#D5DAEE",
        field: "#7C86B0",
        surface: "#F3F5FC",
        accent: { DEFAULT: "#233C98", dark: "#182B78", soft: "#E1E6FA" },
        gold: "#FFF500",
        nav: { DEFAULT: "#233C98", active: "#11256F", text: "#E1E6FA", dim: "#C3CCF0" },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
