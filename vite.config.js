import { fileURLToPath } from "node:url"

import babel from "vite-plugin-babel"
import { VitePWA } from "vite-plugin-pwa"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [
    babel({
      include: "src/**",
      filter: /\.(js|ijs)$/,
      babelConfig: {
        presets: ["@inglorious/inglorious-script"],
      },
    }),
    VitePWA({
      injectRegister: false,
      registerType: "autoUpdate",
      pwaAssets: {
        image: "public/logo.png",
        preset: "minimal-2023",
      },
      manifest: {
        name: "Four Fs",
        short_name: "Four Fs",
        description: "An Inglorious Engine game.",
        theme_color: "#1d1f33",
        background_color: "#1d1f33",
        display: "fullscreen",
        start_url: "/",
      },
    }),
  ],

  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },

  test: { environment: "jsdom" },
})
