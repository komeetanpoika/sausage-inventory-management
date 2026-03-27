import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/sausages": "http://localhost:8000",
      "/inventory": "http://localhost:8000",
      "/pieces": "http://localhost:8000",
      "/static": "http://localhost:8000",
      "/shipping": "http://localhost:8000",
      "/sales-import": "http://localhost:8000",
    },
  },
});
