
import {
    S3Client,
    PutObjectCommand,
    HeadBucketCommand,
    CreateBucketCommand,
    CopyObjectCommand,
    DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { NodeHttpHandler } from "@smithy/node-http-handler";

/**
 * Убирает внешние кавычки из значения env.
 */

/**
 * Убирает внешние кавычки из значения env.
 */
function envString(
    name: string,
    fallback: string,
): string {
    const raw = process.env[name];

    if (raw == null) {
        return fallback;
    }

    return raw.replace(/^["']|["']$/g, "").trim();
}

function envBool(
    name: string,
    fallback: boolean,
): boolean {
    const raw = envString(name, "").toLowerCase();

    if (raw === "") {
        return fallback;
    }

    if (raw === "true" || raw === "1") {
        return true;
    }

    if (raw === "false" || raw === "0") {
        return false;
    }

    throw new Error(`Invalid boolean environment variable: ${name}`);
}

// APP_ENV определяет целевое окружение приложения.
// NODE_ENV оставляем под управлением Next.js.
const appEnv = envString(
    "APP_ENV",
    process.env.NODE_ENV === "production"
        ? "production"
        : "development",
);

if (appEnv !== "production" && appEnv !== "development") {
    throw new Error("APP_ENV must be production or development");
}

const isProduction = appEnv === "production";

const endpoint = envString(
    "S3_ENDPOINT",
    isProduction ? "" : "http://localhost:9000",
);

const region = envString(
    "S3_REGION",
    "us-east-1",
);

/**
 * Обязательные переменные окружения.
 */
function requiredEnv(
    name: string,
    fallback?: string,
): string {
    const value = envString(
        name,
        fallback ?? "",
    );

    if (!value) {
        throw new Error(
            `Missing required environment variable: ${name}`,
        );
    }

    if (
        isProduction &&
        (
            value === "minioadmin" ||
            value === "minioadmin123"
        )
    ) {
        throw new Error(
            `Unsafe default value for ${name} in production`,
        );
    }

    return value;
}

const forcePathStyle = envBool(
    "S3_FORCE_PATH_STYLE",
    true,
);

const autoCreateBuckets = envBool(
    "S3_AUTO_CREATE_BUCKETS",
    !isProduction,
);

export const S3_BUCKET = envString(
    "S3_BUCKET",
    "motit-uploads",
);

export const S3_PRIVATE_BUCKET = envString(
    "S3_PRIVATE_BUCKET",
    "motit-private",
);

export const S3_PUBLIC_URL = envString(
    "S3_PUBLIC_URL",
    "/files",
);

/**
 * Проверяет ключ S3-объекта.
 */
function validateS3Key(key: string): void {
    if (
        typeof key !== "string" ||
        key.length === 0 ||
        key.length > 1024 ||
        key.startsWith("/") ||
        key.includes("\\") ||
        /[\u0000-\u001f\u007f]/.test(key) ||
        key.split("/").some(
            (segment) =>
                segment.length === 0 ||
                segment === "." ||
                segment === "..",
        )
    ) {
        throw new Error(
            "Некорректный ключ S3-объекта",
        );
    }
}

/**
 * Проверяет имя бакета.
 */
function validateBucketName(bucket: string): void {
    if (
        !bucket ||
        bucket.length < 3 ||
        bucket.length > 63 ||
        !/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(bucket) ||
        bucket.includes("..") ||
        bucket.includes(".-") ||
        bucket.includes("-.")
    ) {
        throw new Error("Некорректное имя S3-бакета");
    }
}

validateBucketName(S3_BUCKET);
validateBucketName(S3_PRIVATE_BUCKET);

if (S3_BUCKET === S3_PRIVATE_BUCKET) {
    throw new Error(
        "Public and private S3 buckets must be different",
    );
}

/**
 * Ленивое создание клиента S3 / MinIO.
 *
 * Клиент и credentials создаются только при первом
 * реальном обращении к S3, а не при импорте модуля.
 */
let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
    if (s3Client) {
        return s3Client;
    }

    const accessKeyId = requiredEnv(
        "S3_ACCESS_KEY_ID",
        isProduction ? undefined : "minioadmin",
    );

    const secretAccessKey = requiredEnv(
        "S3_SECRET_ACCESS_KEY",
        isProduction ? undefined : "minioadmin",
    );

    s3Client = new S3Client({
        region,
        endpoint,
        credentials: {
            accessKeyId,
            secretAccessKey,
        },
        forcePathStyle,
        maxAttempts: 2,
        requestHandler: new NodeHttpHandler({
            connectionTimeout: 3_000,
            requestTimeout: 10_000,
        }),
    });

    return s3Client;
}

/**
 * Совместимый интерфейс S3Client с ленивой инициализацией.
 *
 * Существующие вызовы s3.send(...) остаются без изменений.
 */
export const s3 = new Proxy({} as S3Client, {
    get(_target, property) {
        const client = getS3Client();
        const value = Reflect.get(client, property, client);

        return typeof value === "function"
            ? value.bind(client)
            : value;
    },
});

/**
 * Формирует публичный URL.
 */
export function publicUrl(key: string): string {
    validateS3Key(key);

    const base = S3_PUBLIC_URL.replace(/\/+$/, "");
    const encodedKey = key
        .split("/")
        .map(encodeURIComponent)
        .join("/");

    return `${base}/${encodedKey}`;
}

type S3ErrorLike = {
    name?: string;
    message?: string;
    cause?: {
        code?: string;
    };
    $metadata?: {
        httpStatusCode?: number;
        attempts?: number;
        requestId?: string;
    };
};

function getHttpStatus(
    error: unknown,
): number | undefined {
    if (
        typeof error !== "object" ||
        error === null
    ) {
        return undefined;
    }

    return (
        error as S3ErrorLike
    ).$metadata?.httpStatusCode;
}

/**
 * Безопасное представление ошибки S3 для логов.
 */
export function describeS3Error(error: unknown) {
    if (
        typeof error !== "object" ||
        error === null
    ) {
        return {
            message: String(error),
        };
    }

    const candidate = error as S3ErrorLike;

    return {
        name: candidate.name,
        message: candidate.message,
        code: candidate.cause?.code,
        httpStatusCode:
            candidate.$metadata?.httpStatusCode,
        attempts: candidate.$metadata?.attempts,
        requestId: candidate.$metadata?.requestId,
    };
}

/**
 * Проверяет существование бакета.
 *
 * В production автоматическое создание запрещено
 * по умолчанию.
 */
async function ensureBucketExists(
    bucket: string,
): Promise<void> {
    try {
        await s3.send(
            new HeadBucketCommand({
                Bucket: bucket,
            }),
        );

        return;
    } catch (error) {
        const status = getHttpStatus(error);

        if (status !== 404) {
            throw error;
        }

        if (!autoCreateBuckets) {
            throw new Error(
                `S3 bucket "${bucket}" does not exist. ` +
                "Create it before starting the application.",
            );
        }
    }

    try {
        await s3.send(
            new CreateBucketCommand({
                Bucket: bucket,
            }),
        );

        console.log(`[s3] bucket "${bucket}" создан`);
    } catch (error) {
        // Другой процесс мог создать бакет одновременно.
        if (getHttpStatus(error) !== 409) {
            throw error;
        }
    }
}

let publicBucketReady: Promise<void> | null = null;
let privateBucketReady: Promise<void> | null = null;

export function ensureBucket(): Promise<void> {
    if (!publicBucketReady) {
        publicBucketReady = ensureBucketExists(
            S3_BUCKET,
        ).catch((error) => {
            publicBucketReady = null;
            throw error;
        });
    }

    return publicBucketReady;
}

export function ensurePrivateBucket(): Promise<void> {
    if (!privateBucketReady) {
        privateBucketReady = ensureBucketExists(
            S3_PRIVATE_BUCKET,
        ).catch((error) => {
            privateBucketReady = null;
            throw error;
        });
    }

    return privateBucketReady;
}

/**
 * Загружает публичный файл.
 */
export async function uploadToS3(params: {
    key: string;
    body: Buffer;
    contentType: string;
}): Promise<string> {
    validateS3Key(params.key);

    if (!params.body || !Buffer.isBuffer(params.body)) {
        throw new Error("Некорректное содержимое файла");
    }

    if (
        !params.contentType ||
        !/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(
            params.contentType,
        )
    ) {
        throw new Error("Некорректный Content-Type");
    }

    await ensureBucket();

    try {
        await s3.send(
            new PutObjectCommand({
                Bucket: S3_BUCKET,
                Key: params.key,
                Body: params.body,
                ContentLength: params.body.length,
                ContentType: params.contentType,
            }),
        );
    } catch (error) {
        console.error(
            "[s3] PutObject failed:",
            describeS3Error(error),
        );

        throw error;
    }

    return publicUrl(params.key);
}

/**
 * Загружает приватный файл.
 */
export async function uploadToPrivateS3(params: {
    key: string;
    body: Buffer;
    contentType: string;
}): Promise<string> {
    validateS3Key(params.key);

    if (!params.body || !Buffer.isBuffer(params.body)) {
        throw new Error("Некорректное содержимое файла");
    }

    if (
        !params.contentType ||
        !/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(
            params.contentType,
        )
    ) {
        throw new Error("Некорректный Content-Type");
    }

    await ensurePrivateBucket();

    try {
        await s3.send(
            new PutObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: params.key,
                Body: params.body,
                ContentLength: params.body.length,
                ContentType: params.contentType,
            }),
        );
    } catch (error) {
        console.error(
            "[s3] Private PutObject failed:",
            describeS3Error(error),
        );

        throw error;
    }

    return `/private-files/${params.key
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
}

/**
 * Копирует объект внутри приватного бакета.
 */
export async function copyPrivateS3Object(params: {
    sourceKey: string;
    targetKey: string;
}): Promise<string> {
    validateS3Key(params.sourceKey);
    validateS3Key(params.targetKey);

    await ensurePrivateBucket();

    const encodedSourceKey = params.sourceKey
        .split("/")
        .map(encodeURIComponent)
        .join("/");

    try {
        await s3.send(
            new CopyObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: params.targetKey,
                CopySource:
                    `${S3_PRIVATE_BUCKET}/${encodedSourceKey}`,
            }),
        );
    } catch (error) {
        console.error(
            "[s3] Private CopyObject failed:",
            describeS3Error(error),
        );

        throw error;
    }

    return `/private-files/${params.targetKey
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
}

/**
 * Удаляет объект из приватного бакета.
 */
export async function deletePrivateS3Object(
    key: string,
): Promise<void> {
    validateS3Key(key);

    await ensurePrivateBucket();

    try {
        await s3.send(
            new DeleteObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: key,
            }),
        );
    } catch (error) {
        console.error(
            "[s3] Private DeleteObject failed:",
            describeS3Error(error),
        );

        throw error;
    }
}
