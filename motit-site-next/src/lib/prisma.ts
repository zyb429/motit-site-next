import { PrismaClient } from "@generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaMariaDb({
    host: "127.0.0.1",
    port: 3307,
    user: "motit_user",
    password: "MotitSecure2024!",
    database: "motit_site",
    connectionLimit: 3,
    acquireTimeout: 30000,   // соответствует pool_timeout=30
    connectTimeout: 30000,   // соответствует connect_timeout=30
    allowPublicKeyRetrieval: true, // критично для MySQL 8 caching_sha2_password
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
