// Root ESLint flat config covering backend, io, mobile, and shared packages.
const js = require("@eslint/js");
const globals = require("globals");
const tseslint = require("typescript-eslint");
const react = require("eslint-plugin-react");
const reactHooks = require("eslint-plugin-react-hooks");

module.exports = tseslint.config(
  {
    ignores: [
      "**/node_modules/**", "**/dist/**", "mobile/ios/**", "mobile/android/**",
      "mobile/.expo/**", "mobile/web-build/**", "packages/db/prisma/migrations/**",
      "patches/**", "eslint.config.js",
    ],
  },
  {
    files: ["**/*.{js,cjs,mjs}"],
    ...js.configs.recommended,
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: __dirname,
        project: [
          "backend/tsconfig.json", "backend/tsconfig.prisma.json", "io/tsconfig.json",
          "mobile/tsconfig.json", "packages/*/tsconfig.json", "tools/*/tsconfig.json",
        ],
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["mobile/**/*.{ts,tsx}"],
    extends: [react.configs.flat.recommended, react.configs.flat["jsx-runtime"]],
    plugins: { "react-hooks": reactHooks },
    settings: { react: { version: "detect" } },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "react/prop-types": "off",
      // Async handlers on props like onPress are the React Native idiom; RN
      // ignores the returned promise and each handler manages its own errors.
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
      // SPEC 13.3, 13.7: every UI string comes from the locale files, every colour from the tokens.
      "no-restricted-syntax": [
        "error",
        { selector: "JSXText[value=/[A-Za-z\\u0590-\\u05FF]/]", message: "Write UI text through t() and the locale files." },
        { selector: "Literal[value=/^(#[0-9A-Fa-f]{3,8}|rgba?\\()/]", message: "Take colours from mobile/src/theme/tokens.ts." },
      ],
    },
  },
  {
    files: ["mobile/src/theme/tokens.ts", "mobile/src/**/*.test.ts", "mobile/src/**/*.test.tsx"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    // React Navigation's documented global-augmentation idiom requires a
    // namespace plus an empty interface extending the param list.
    files: ["mobile/src/types/rootNavigation.types.ts"],
    rules: {
      "@typescript-eslint/no-namespace": "off",
      "@typescript-eslint/no-empty-object-type": "off",
    },
  },
  {
    // Vitest mocks implement promise-returning APIs; async without await is intended there.
    files: ["**/*.test.ts", "**/*.test.tsx"],
    rules: { "@typescript-eslint/require-await": "off" },
  },
  {
    // Tool configs and package, backend or io test files (excluded from each build tsconfig so
    // tests never ship in dist) are not part of any tsconfig project.
    files: ["knip.config.ts", "backend/vitest.config.ts", "packages/*/src/**/*.test.ts", "backend/src/**/*.test.ts", "io/src/**/*.test.ts"],
    extends: [tseslint.configs.disableTypeChecked],
  }
);
