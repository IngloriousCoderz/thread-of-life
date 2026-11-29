import base from "@inglorious/eslint-config/browser"

export default [
  { ignores: ["dist/**"] },
  ...base,
  { rules: { "no-magic-numbers": "off" } },
  {
    files: ["scripts/**"],
    languageOptions: { globals: { process: "readonly" } },
    rules: { "no-console": "off" },
  },
]
