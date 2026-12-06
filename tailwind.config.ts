import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // `white`/`black` follow the theme: white = ink (texto), black = paper (fundo).
        // Use `pure-white`/`pure-black` when the literal color is needed.
        white: token("ink"),
        black: token("paper"),
        "pure-white": "#ffffff",
        "pure-black": "#000000",
        paper: token("paper"),
        ink: token("ink"),
        muted: token("muted"),
        line: token("line"),
        surface: {
          DEFAULT: token("surface"),
          2: token("surface-2"),
        },
        primary: {
          DEFAULT: token("pink"),
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: token("surface-2"),
          foreground: token("ink"),
        },
        accent: {
          DEFAULT: token("blue"),
          muted: token("tint-lilac"),
        },
        neutral: {
          DEFAULT: token("surface"),
          foreground: token("ink"),
        },
        pop: {
          pink: token("pink"),
          yellow: token("yellow"),
          blue: token("blue"),
          green: token("green"),
          red: token("red"),
          orange: token("orange"),
        },
        tint: {
          pink: token("tint-pink"),
          yellow: token("tint-yellow"),
          mint: token("tint-mint"),
          lilac: token("tint-lilac"),
          peach: token("tint-peach"),
          red: token("tint-red"),
        },
        team: {
          blue: token("blue"),
          red: token("red"),
        },
      },
      borderWidth: {
        pop: "2.5px",
      },
      borderRadius: {
        pop: "18px",
      },
      boxShadow: {
        pop: "4px 4px 0 rgb(var(--shadow))",
        "pop-sm": "2px 2px 0 rgb(var(--shadow))",
        "pop-lg": "6px 6px 0 rgb(var(--shadow))",
        glow: "4px 4px 0 rgb(var(--shadow))",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      keyframes: {
        "poop-gross": {
          "0%, 100%": {
            filter: "brightness(1) hue-rotate(0deg)",
            opacity: "0.92",
          },
          "50%": {
            filter: "brightness(1.12) hue-rotate(-12deg)",
            opacity: "1",
          },
        },
        "poop-wobble": {
          "0%, 100%": { transform: "rotate(-0.55deg) scale(1)" },
          "50%": { transform: "rotate(0.55deg) scale(1.004)" },
        },
        wiggle: {
          "0%, 100%": { transform: "rotate(-3deg)" },
          "50%": { transform: "rotate(3deg)" },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
      },
      animation: {
        "poop-gross": "poop-gross 2.6s ease-in-out infinite",
        "poop-wobble": "poop-wobble 2.1s ease-in-out infinite",
        wiggle: "wiggle 1.4s ease-in-out infinite",
        marquee: "marquee 30s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
