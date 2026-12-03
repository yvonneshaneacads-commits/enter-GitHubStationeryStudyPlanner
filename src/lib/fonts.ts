import localFont from "next/font/local";

export const fontBody = localFont({
  src: [{ path: "../assets/fonts/kawaii/nunito-latin-var.woff2", weight: "200 1000", style: "normal" }],
  variable: "--font-sans",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const fontDisplay = localFont({
  src: [{ path: "../assets/fonts/kawaii/baloo-2-latin-var.woff2", weight: "400 800", style: "normal" }],
  variable: "--font-display",
  display: "swap",
  fallback: ["ui-rounded", "system-ui", "sans-serif"],
});

export const fontHand = localFont({
  src: [{ path: "../assets/fonts/kawaii/caveat-latin-var.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-hand",
  display: "swap",
  fallback: ["cursive"],
});

export const fontSans = localFont({
  src: [
    { path: "../assets/fonts/ibm-plex/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../assets/fonts/ibm-plex/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../assets/fonts/ibm-plex/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-sans",
  display: "swap",
});

export const fontMono = localFont({
  src: [
    { path: "../assets/fonts/ibm-plex/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../assets/fonts/ibm-plex/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
});

export const fontVariables = `${fontBody.variable} ${fontDisplay.variable} ${fontHand.variable} ${fontSans.variable} ${fontMono.variable}`;
