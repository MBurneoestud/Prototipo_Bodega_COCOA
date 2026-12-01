import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// La API corre aparte (npm run dev en la raíz); el cliente la llama con /api/...
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
