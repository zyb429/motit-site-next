// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    allowedDevOrigins: [
        "192.168.1.166",
        "192.168.1.176",
        "192.168.1.21",
        "localhost:3000",
    ],

    transpilePackages: ["three", "gsap", "@studio-freight/lenis"],

    serverExternalPackages: [
        "@prisma/client",
        "@prisma/adapter-mariadb",
        "mariadb",
        "@rageshpikalmunde/rp-image-editor",
        "@rageshpikalmunde/rp-image-editor-react",
        "canvas",
        "jsdom",
        "fabric",
    ],

    // Добавлены заглушки для Node.js-модулей, чтобы Turbopack не пытался
    // бандлить их в клиент (fs, net, tls нужны для MariaDB/Prisma).
    turbopack: {
        resolveAlias: {
            canvas: "./src/lib/empty-module.ts",
            jsdom: "./src/lib/empty-module.ts",
        },
    },

    compress: true,
    poweredByHeader: false,

    // Отрендеренный на сервере объект hero — статичный файл, кэшируем надолго.
    async headers() {
        return [
            {
                source: "/hero/:path*",
                headers: [
                    {
                        key: "Cache-Control",
                        value: "public, max-age=86400, stale-while-revalidate=604800",
                    },
                ],
            },
        ];
    },

    images: {
        formats: ["image/avif", "image/webp"],
        deviceSizes: [640, 750, 828, 1080, 1200, 1920],
        remotePatterns: [
            {
                protocol: "http",
                hostname: "localhost",
                port: "9000",
                pathname: "/motit-uploads/**",
            },
            {
                protocol: "https",
                hostname: "your-s3-domain.com",
                port: "",
                pathname: "/**",
            },
        ],
        dangerouslyAllowLocalIP: true,
    },

    outputFileTracingExcludes: {
        "/*": [
            "./.env",
            "./.env.*",
            "./*.tar.gz",
            "./**/*.tar.gz",
            "./*.sql",
            "./**/*.sql",
            "./*.sql.gz",
            "./**/*.sql.gz",
            "./*.dump",
            "./**/*.dump",
            "./*.bak",
            "./**/*.bak",
            "./package-lock.json",
            "./package-lock.*",
            "./*.tsbuildinfo",
            "./AGENTS.md",
            "./CLAUDE.md",
            "./changes.txt",
            "./project_structure.txt",
            "./check-s3.mjs",
            "./fix-migration-history.sql",
            "./public/**/*",
            "./.next/cache/**/*",
            "./generated/prisma/**/*.map",
            "./prisma/**/*",
        ],
    },

    output: "standalone",
};

export default nextConfig;
