import Redis from "ioredis";

const isProduction = process.env.NODE_ENV === "production";
const url =
    process.env.REDIS_URL ||
    (isProduction ? "" : "redis://127.0.0.1:6379");

if (!url) {
    throw new Error("REDIS_URL is required in production");
}

const parsedUrl = new URL(url);

if (!["redis:", "rediss:"].includes(parsedUrl.protocol)) {
    throw new Error("REDIS_URL must use redis:// or rediss://");
}

const globalForRedis = globalThis as unknown as {
    redis?: Redis;
    pubsub?: Redis;
};

function createRedisClient(maxRetriesPerRequest: number | null) {
    const client = new Redis(url, {
        maxRetriesPerRequest,
        lazyConnect: true,
        enableReadyCheck: true,
        retryStrategy(times) {
            return Math.min(times * 500, 5000);
        },
    });

    client.on("error", (error) => {
        console.error("[redis] connection error:", error.message);
    });

    return client;
}

export const redis =
    globalForRedis.redis ?? createRedisClient(3);

export const pubsub =
    globalForRedis.pubsub ?? createRedisClient(null);

if (!isProduction) {
    globalForRedis.redis = redis;
    globalForRedis.pubsub = pubsub;
}
