import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/.wrangler/**", "node_modules/**", "web/public/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // SPEC §5.0: дані користувачів — лише textContent/setAttribute.
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Використовуй textContent / хелпери з dom.ts" },
        { property: "outerHTML", message: "Використовуй textContent / хелпери з dom.ts" },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
          message: "Використовуй хелпери з dom.ts",
        },
      ],
    },
  },
);
