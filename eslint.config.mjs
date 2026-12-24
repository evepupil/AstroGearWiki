import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const BROWSER_SAFE_BOUNDARY_PATHS = [
  "packages/catalog/**/*.ts",
  "packages/astro-core/**/*.ts",
  "apps/site/**/*.ts",
  "apps/site/**/*.tsx",
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "apps/site/.next/**",
      "apps/site/out/**",
      "artifacts/**",
      "workspace-data/**",
      "docs/**",
      ".fleet/**",
      ".codegraph/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/dot-notation": ["error", { allowIndexSignaturePropertyAccess: true }],
      "@typescript-eslint/no-import-type-side-effects": "error",
    },
  },
  {
    files: BROWSER_SAFE_BOUNDARY_PATHS,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "better-sqlite3",
              message: "Browser-safe packages and site code must never import better-sqlite3.",
            },
            {
              name: "sharp",
              message: "Browser-safe packages and site code must never import sharp.",
            },
            {
              name: "@astrogear/storage",
              message: "Browser-safe packages and site code must never import @astrogear/storage.",
            },
            {
              name: "@astrogear/build",
              message: "Browser-safe packages and site code must never import @astrogear/build.",
            },
            {
              name: "node:fs",
              message: "Browser-safe packages and site code must never import node:fs.",
            },
            {
              name: "node:fs/promises",
              message: "Browser-safe packages and site code must never import node:fs/promises.",
            },
            {
              name: "fs",
              message: "Browser-safe packages and site code must never import fs.",
            },
            {
              name: "fs/promises",
              message: "Browser-safe packages and site code must never import fs/promises.",
            },
          ],
          patterns: [
            {
              group: ["@astrogear/storage/*", "@astrogear/build/*"],
              message: "Browser-safe packages and site code must never import storage or build internals.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.mjs", "**/*.cjs", "**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      globals: globals.node,
    },
  },
);
