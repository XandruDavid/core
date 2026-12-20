import nestjs from "@darraghor/eslint-plugin-nestjs-typed";
import eslintReact from "@eslint-react/eslint-plugin";
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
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
        // Experimental: type information from TypeScript 7 (tsgo) instead of the classic TS 6 API.
        projectService: { EXPERIMENTAL_backend: "tsgo" },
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
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [
      eslintReact.configs["strict-type-checked"],
      reactHooks.configs.flat.recommended,
      // eslint-react covers the hook rules; react-hooks keeps only its React Compiler rules.
      eslintReact.configs["disable-conflict-eslint-plugin-react-hooks"],
      reactRefresh.configs.vite(),
    ],
  },
  // Last, so it turns off every rule that would fight Prettier's formatting.
  prettier,
);
