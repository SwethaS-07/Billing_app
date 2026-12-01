import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { port: 5173 },
  build: {
    // Internal tool: the UI kit chunk is large but cached long-term
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        // Keep the big UI kit in its own long-cached chunk
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\/](antd|@ant-design|rc-[^\/]+|@rc-component)[\/]/.test(id)) return "antd";
          if (/[\/](react|react-dom|react-router|react-router-dom|scheduler|@tanstack|axios)[\/]/.test(id)) return "vendor";
          return undefined;
        },
      },
    },
  },
});
