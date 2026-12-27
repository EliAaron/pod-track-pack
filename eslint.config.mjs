import { defineConfig, globalIgnores } from "eslint/config";
import javascriptRules from "@eslint/js";
import typescriptRules from "typescript-eslint";
import reactHooksPlugin from "eslint-plugin-react-hooks";
import reactRefreshPlugin from "eslint-plugin-react-refresh";
import disableRulesThatConflictWithPrettier from "eslint-config-prettier";
import globals from "globals";

/** Naming rules from the Code style section of CLAUDE.md. */
const namingConventionRule = [
  "error",
  { selector: "default", format: ["camelCase"], leadingUnderscore: "allow" },
  // PascalCase functions and variables are React components.
  { selector: "function", format: ["camelCase", "PascalCase"] },
  {
    selector: "variable",
    format: ["camelCase", "UPPER_CASE", "PascalCase"],
    leadingUnderscore: "allow",
  },
  { selector: "import", format: ["camelCase", "PascalCase"] },
  { selector: "typeLike", format: ["PascalCase"] },
  { selector: "interface", format: ["PascalCase"], custom: { regex: "^I[A-Z]", match: false } },
  { selector: "enumMember", format: ["PascalCase"] },
  // PascalCase properties hold React components
  { selector: ["objectLiteralProperty", "typeProperty"], format: ["camelCase", "PascalCase"] },
  // Properties that need quotes (e.g. HTTP headers, "@shared" aliases) can be named anything.
  {
    selector: ["objectLiteralProperty", "typeProperty"],
    modifiers: ["requiresQuotes"],
    format: null,
  },
];

export default defineConfig(
  globalIgnores(["out", "dist", "node_modules", ".dev-data"]),

  javascriptRules.configs.recommended,
  typescriptRules.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  // Code style rules for all TypeScript code
  {
    files: ["**/*.{ts,mts,tsx}"],
    rules: {
      "@typescript-eslint/naming-convention": namingConventionRule,
      "id-length": ["error", { min: 2, exceptions: ["x", "y", "_"], properties: "never" }],
      "max-lines-per-function": ["warn", { max: 50, skipBlankLines: true, skipComments: true }],
    },
  },

  // Test suites group many cases inside one `describe` callback
  {
    files: ["**/*.test.ts"],
    rules: { "max-lines-per-function": "off" },
  },

  // The pages draw their own tooltips; Windows draws `title` tooltips in its own style, not the app's
  {
    files: ["src/renderer/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name=/^[a-z]/] > JSXAttribute[name.name='title']",
          message:
            "Use WithTooltip (components/with-tooltip.tsx) instead of the title attribute, which Windows draws in its own style.",
        },
      ],
    },
  },

  // Main process and preload script run in Node
  {
    files: ["src/main/**/*.ts", "src/preload/**/*.ts", "*.config.{ts,mjs}", "tools/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },

  // Renderer runs in the browser and uses React
  {
    files: ["src/renderer/**/*.{ts,tsx}"],
    extends: [reactHooksPlugin.configs.flat.recommended, reactRefreshPlugin.configs.vite],
    languageOptions: { globals: globals.browser },
  },

  // Generated shadcn/ui components keep their upstream style
  {
    files: ["src/renderer/components/ui/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
      "@typescript-eslint/naming-convention": "off",
      "id-length": "off",
      "max-lines-per-function": "off",
    },
  },

  // Plain JavaScript config files are not part of a TypeScript project
  {
    files: ["**/*.mjs"],
    extends: [typescriptRules.configs.disableTypeChecked],
  },

  disableRulesThatConflictWithPrettier,
);
