import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: "mock-startup-data",
      load(id) {
        if (!id.endsWith("/src/mocks/startup.js")) return;
        const file = new URL("./src/mocks/dashboardData.json", import.meta.url);
        this.addWatchFile(fileURLToPath(file));
        const { metadata, operations } = JSON.parse(readFileSync(file, "utf8"));
        return "export default " + JSON.stringify({ metadata, operations });
      },
    },
  ],
  resolve: { alias: { "@": import.meta.dirname + "/src" } },
});
