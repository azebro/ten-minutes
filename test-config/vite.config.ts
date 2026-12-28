import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	root: fileURLToPath(new URL("../src/client/", import.meta.url)),
	tsconfig: fileURLToPath(new URL("./tsconfig.base.json", import.meta.url)),
	plugins: [react()],
	build: {
		outDir: "../../dist/client",
		emptyOutDir: true,
	},
});
