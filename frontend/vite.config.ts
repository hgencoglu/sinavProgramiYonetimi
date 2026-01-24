import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  base: "/sinavProgrami/",
  plugins: [react()],
  envDir: path.resolve(__dirname, ".."),
  server: {
    port: 5173,
    host: true,
    allowedHosts: ["pve.izu.edu.tr"],
  },
});
