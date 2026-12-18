import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "archivio/**", "public/**", "node_modules/**", "signature/**", "scripts/**"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
);
