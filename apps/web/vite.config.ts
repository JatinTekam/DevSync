import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from "@tailwindcss/vite"
import path from "node:path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  resolve:{
    tsconfigPaths: true,
    alias:{
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
