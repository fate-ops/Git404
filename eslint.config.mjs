import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [
  ...next,
  ...ts,
  {
    ignores: [
      "public/monaco/**",
      ".next/**",
      "next-env.d.ts",
      ".local/**",
      "playwright-report/**",
    ],
  },
];
export default config;
