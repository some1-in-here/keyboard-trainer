import {defineConfig} from "astro/config";

export default defineConfig({
    output: "static",
    trailingSlash: "never",
    build: {format: "directory", inlineStylesheets: "never"},
    vite: {server: {proxy: {"/api": {target: "http://localhost:5000"}}}}
});
