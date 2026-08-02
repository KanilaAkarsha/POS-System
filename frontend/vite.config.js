import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": ["http://localhost:5001","https://pos-system-w8h3.onrender.com"] ,
    },
  },
});
