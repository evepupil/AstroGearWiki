import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "better-sqlite3",
              message: "Site code must never import better-sqlite3.",
            },
            {
              name: "sharp",
              message: "Site code must never import sharp.",
            },
            {
              name: "@astrogear/storage",
              message: "Site code must never import @astrogear/storage.",
            },
            {
              name: "@astrogear/build",
              message: "Site code must never import @astrogear/build.",
            },
            {
              name: "node:fs",
              message: "Site code must never import node:fs.",
            },
            {
              name: "node:fs/promises",
              message: "Site code must never import node:fs/promises.",
            },
            {
              name: "fs",
              message: "Site code must never import fs.",
            },
            {
              name: "fs/promises",
              message: "Site code must never import fs/promises.",
            },
          ],
          patterns: [
            {
              group: ["@astrogear/storage/*", "@astrogear/build/*"],
              message: "Site code must never import storage or build internals.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
