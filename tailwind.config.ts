import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";
import plugin from "tailwindcss/plugin";

export default {
  darkMode: ["class"],
  /* `hover:` and `group-hover:` compile under `@media (hover: hover)`, so a
     tap on a touch screen does not leave an element stuck in its hover state
     (the certification name used to zoom 2x off a phone screen that way). */
  future: { hoverOnlyWhenSupported: true },
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: "1rem",
        sm: "1.5rem",
        lg: "2rem",
      },
      screens: {
        "2xl": "1440px",
      },
    },
    extend: {
      screens: {
        /* Every phone but the smallest. */
        xs: { raw: '(min-width: 360px)' },
        /* The bar and the home page change to their wide layouts together. A
           phone on its side has the width for one but not the height for the other,
           and a large tablet held upright has the width but reads as a column. */
        wide: { raw: '(min-width: 980px) and (min-aspect-ratio: 9/10), (min-width: 640px) and (max-height: 500px)' },
        /* Wide, with less height than the wide layouts were drawn for. */
        low: { raw: '(min-width: 980px) and (max-height: 800px), (min-width: 980px) and (max-width: 1160px) and (min-aspect-ratio: 9/10), (min-width: 640px) and (max-height: 500px)' },
        /* A small phone. */
        tiny: { raw: '(max-width: 639px) and (max-height: 620px)' },
        /* A phone on its side. */
        short: { raw: '(min-width: 640px) and (max-height: 500px)' },
      },
      colors: {
        border: "hsl(var(--border))",
        "border-strong": "hsl(var(--border-strong))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          dim: "hsl(var(--primary-dim))",
        },
        signal: {
          DEFAULT: "hsl(var(--signal) / <alpha-value>)",
          ink: "hsl(var(--signal-ink))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
          dim: "hsl(var(--muted-foreground-dim))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
          elevated: "hsl(var(--card-elevated))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
      },
      fontFamily: {
        sans: ['Archivo Variable', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [
    tailwindcssAnimate,
    /* `reduced:` replaces `motion-reduce:`. It follows the site's decision on
       <html data-motion>, not the raw OS query; see src/lib/motion.ts. */
    plugin(({ addVariant }) => addVariant('reduced', ':root[data-motion="reduce"] &')),
  ],
} satisfies Config;
