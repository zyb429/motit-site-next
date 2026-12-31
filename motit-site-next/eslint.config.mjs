import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    {
        files: [
            "src/components/puck/**",
            "src/components/tiptap-node/**",
            "src/components/sections/**",
            "src/components/admin/PostSettingsFields.tsx",
            "src/components/site/Analytics.tsx",
        ],
        rules: {
            "@next/next/no-img-element": "off",
        },
    },
    globalIgnores([
        ".next/**",
        "out/**",
        "build/**",
        "next-env.d.ts",
        "generated/**",
    ]),
]);

export default eslintConfig;
