import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // src/components/ui/** is shadcn scaffolding: generated vendor-style code
  // the user never wrote. Linting it trips the platform's build gate on
  // noise (e.g. no-explicit-any in newly added shadcn components) and feeds
  // an AI "fix" loop against code that shouldn't change — every retry
  // billed. Ignore it wholesale; the user's own code stays fully linted.
  // enter/** is platform-owned build tooling; migration archives are snapshots.
  globalIgnores(["**/.test-runtime/**", "public/**", ".enter/migration/**", ".open-next/**", ".wrangler/**", ".next/**", "out/**", "dist/**", "reports/**", "next-env.d.ts", "src/components/ui/**", "enter/**", ".browser/**"]),
  {
    // Match the files where nextVitals registers react-hooks, excluding .cjs.
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      // Keep the platform lint gate at the previous template's strictness:
      // React Compiler diagnostics are advisory, not build-blocking.
      "react-hooks/static-components": "warn",
      "react-hooks/use-memo": "warn",
      "react-hooks/void-use-memo": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/globals": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/error-boundaries": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/set-state-in-render": "warn",
      "react-hooks/config": "warn",
      "react-hooks/gating": "warn",
    },
  },
]);
