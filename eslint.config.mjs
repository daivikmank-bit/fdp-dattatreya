import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Answer keys and the service-role client must never reach the browser (imp-plan §10.5).
    files: ["components/**", "lib/client/**", "lib/supabase/client.ts", "lib/content/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["**/supabase/content/*", "@/supabase/**"], message: "Question bank (with answer keys) is server-only." },
          { group: ["**/lib/supabase/admin", "@/lib/supabase/admin"], message: "Service-role client is server-only." },
        ],
      }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
