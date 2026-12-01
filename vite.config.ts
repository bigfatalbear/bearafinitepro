import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/bearafinitepro/",
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["favicon.svg", "icons/*.svg", "icons/*.png"],
      manifest: {
        name: "Bearafinite Pro - Estudio Vocal",
        short_name: "Bearafinite",
        description: "Estudio vocal profissional offline para treinamento de afinação, pitch, playback, efeitos e gravação.",
        lang: "pt-BR",
        theme_color: "#090A0F",
        background_color: "#090A0F",
        display: "standalone",
        orientation: "any",
        start_url: "/bearafinitepro/",
        scope: "/bearafinitepro/",
        icons: [
          { src: "/bearafinitepro/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/bearafinitepro/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/bearafinitepro/icons/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,wasm,json,webmanifest}"],
        navigateFallback: "/bearafinitepro/index.html",
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: { target: "es2022" },
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
  },
});
