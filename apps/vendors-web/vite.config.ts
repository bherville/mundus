import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  base: "/mundus/vendors/",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "../../dist/apps/vendors-web",
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@mundus/web-auth": path.resolve(
        __dirname,
        "../../libs/web-auth/src/index.ts",
      ),
    },
  },
});
