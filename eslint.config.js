import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: [".agents/**", "**/dist/**", "node_modules/**", "out/**", "review/**", "docs/**", "assets/**", "models/**", "**/*.mjs", "containers/**/node_modules/**", "scripts/*.js", "scripts/check-frames.ts", "scripts/sample-render.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
      "no-undef": "off",
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
);
