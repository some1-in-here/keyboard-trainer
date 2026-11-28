import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export default [
    {ignores: ["**/dist/**", "**/node_modules/**", "**/.astro/**", "**/coverage/**"]},
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ["**/*.ts"],
        languageOptions: {globals: {...globals.node, ...globals.browser}},
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-unused-vars": "off",
            "@typescript-eslint/no-require-imports": "off",
            "@typescript-eslint/ban-ts-comment": "off",
            "no-unused-vars": "off",
            "no-empty": "off",
            "no-prototype-builtins": "off",
            "no-useless-escape": "off",
            "no-undef": "off",
            "no-constant-condition": "off",
            "no-case-declarations": "off",
            "prefer-const": "off"
        }
    },
    {files: ["**/*.mjs"], languageOptions: {globals: globals.node}}
];
