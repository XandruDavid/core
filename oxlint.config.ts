import { defineConfig } from "oxlint";

export default defineConfig({
  options: { typeAware: true },
  ignorePatterns: [
    "**/dist/",
    "apps/web/src/routeTree.gen.ts",
    // shadcn's own code.
    "apps/web/src/components/ui/",
    "apps/web/src/hooks/",
  ],
  rules: {
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "error",
    "typescript/consistent-type-assertions": [
      "error",
      { assertionStyle: "never" },
    ],
  },
  overrides: [
    {
      files: ["apps/web/**/*.tsx"],
      plugins: ["react"],
      rules: { "react/rules-of-hooks": "error" },
    },
  ],
});
