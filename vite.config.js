import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/pindou/" : "/",
  plugins: [react()],
  server: { port: 5173, strictPort: true },
}));
