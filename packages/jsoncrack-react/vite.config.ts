import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: {
        index: resolve(__dirname, "src/index.ts"),
        // TASK-02：无 React 子入口改为目录 src/diff/index.ts（纯逻辑），
        // 带 React 的 DiffGraph 只走主入口，dist/diff.js 保持零 React。
        diff: resolve(__dirname, "src/diff/index.ts"),
      },
      formats: ["es"],
      // 多入口：按入口名命名产物，避免互相覆盖；"." 主入口仍产出 dist/index.js，行为不变。
      fileName: (format, entryName) => `${entryName}.js`,
    },
    rolldownOptions: {
      external: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "reaflow",
        "react-zoomable-ui",
        "jsonc-parser",
      ],
      output: {
        assetFileNames: "index[extname]",
      },
    },
  },
});
