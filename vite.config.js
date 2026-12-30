import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative paths, taaki dist folder kisi bhi static host par bina setup ke chale.
  base: "./",
  plugins: [react()],
});
