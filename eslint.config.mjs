import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**"],
    ignores: ["src/components/link.tsx"],
    rules: {
      "no-restricted-imports": ["error", { name: "next/link", message: "Use @/components/link, which doesn't prefetch." }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cloudflare build output and local Worker state.
    ".open-next/**",
    ".wrangler/**",
  ]),
]);

export default eslintConfig;
