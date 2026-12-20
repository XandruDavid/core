import nestjs from "@darraghor/eslint-plugin-nestjs-typed";
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["**/dist/", "**/coverage/"]),
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: "error",
    },
    rules: {
      // No type assertions at all (`as const` is still allowed): narrow with type guards instead.
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
    },
  },
  {
    files: ["apps/api/**/*.ts"],
    extends: [nestjs.configs.flatRecommended, nestjs.configs.flatNoSwagger],
    rules: {
      // The plugin's default `src` is relative to where ESLint runs (the repo root).
      "@darraghor/nestjs-typed/injectable-should-be-provided": [
        "error",
        {
          src: ["apps/api/src/**/*.ts"],
          filterFromPaths: ["node_modules", ".test.", ".spec."],
        },
      ],
      // Nest modules are empty classes carrying a decorator.
      "@typescript-eslint/no-extraneous-class": [
        "error",
        { allowWithDecorator: true },
      ],
    },
  },
  // Last, so it turns off every rule that would fight Prettier's formatting.
  prettier,
);
