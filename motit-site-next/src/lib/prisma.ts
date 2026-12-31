import { PrismaClient } from "@generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
        throw new Error("DATABASE_URL is not configured");
    }

    let url: URL;

    try {
        url = new URL(databaseUrl);
    } catch {
        throw new Error("DATABASE_URL has an invalid format");
    }

    if (url.protocol !== "mysql:") {
        throw new Error("DATABASE_URL must use the mysql:// protocol");
    }

    const database = url.pathname.replace(/^\/+/, "");

    if (!database) {
        throw new Error("DATABASE_URL does not contain a database name");
    }

    const port = Number(url.port || 3306);
    const connectionLimit = Number(
        url.searchParams.get("connection_limit") || 3,
    );
    const poolTimeout = Number(url.searchParams.get("pool_timeout") || 30);
    const connectTimeout = Number(
        url.searchParams.get("connect_timeout") || 30,
    );

    if (
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65535 ||
        !Number.isInteger(connectionLimit) ||
        connectionLimit < 1 ||
        !Number.isFinite(poolTimeout) ||
        poolTimeout <= 0 ||
        !Number.isFinite(connectTimeout) ||
        connectTimeout <= 0
    ) {
        throw new Error("DATABASE_URL contains invalid connection settings");
    }

    const adapter = new PrismaMariaDb({
        host: url.hostname,
        port,
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database,
        connectionLimit,
        acquireTimeout: poolTimeout * 1000,
        connectTimeout: connectTimeout * 1000,
        allowPublicKeyRetrieval: true,
    });

    return new PrismaClient({
        adapter,
        log:
            process.env.NODE_ENV === "development"
                ? ["error", "warn"]
                : ["error"],
    });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
}
