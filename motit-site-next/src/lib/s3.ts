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
 * Снимает обрамляющие кавычки из значения env.
 * Например: '"true"' -> 'true'.
 */
function envString(name: string, fallback: string): string {
    const raw = process.env[name];

    if (raw == null) return fallback;

    return raw.replace(/^["']|["']$/g, "");
}

function envBool(name: string, fallback: boolean): boolean {
    const raw = envString(name, "");

    if (raw === "") return fallback;

    return raw === "true" || raw === "1";
}

const endpoint = envString("S3_ENDPOINT", "http://localhost:9000");

const region = envString("S3_REGION", "us-east-1");

const accessKeyId = envString("S3_ACCESS_KEY_ID", "minioadmin");

const secretAccessKey = envString("S3_SECRET_ACCESS_KEY", "minioadmin");

const forcePathStyle = envBool("S3_FORCE_PATH_STYLE", true);

export const s3 = new S3Client({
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

export const S3_BUCKET = envString("S3_BUCKET", "motit-uploads");

export const S3_PRIVATE_BUCKET = envString(
    "S3_PRIVATE_BUCKET",
    "motit-private",
);

export const S3_PUBLIC_URL = envString("S3_PUBLIC_URL", "/files");

export function publicUrl(key: string): string {
    const base = S3_PUBLIC_URL.replace(/\/+$/, "");
    const normalizedKey = key.replace(/^\/+/, "");

    return `${base}/${normalizedKey}`;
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

function getHttpStatus(err: unknown): number | undefined {
    if (typeof err !== "object" || err === null) {
        return undefined;
    }

    return (err as S3ErrorLike).$metadata?.httpStatusCode;
}

export function describeS3Error(err: unknown) {
    const candidate = err as S3ErrorLike;

    return {
        name: candidate?.name,
        message: candidate?.message,
        code: candidate?.cause?.code,
        cause: candidate?.cause,
        httpStatusCode: candidate?.$metadata?.httpStatusCode,
        attempts: candidate?.$metadata?.attempts,
        requestId: candidate?.$metadata?.requestId,
    };
}

/**
 * Проверяет существование бакета и создаёт его,
 * если MinIO вернул 404.
 *
 * Кеширование выполняется отдельно для каждого бакета.
 */
async function ensureBucketExists(bucket: string): Promise<void> {
    try {
        await s3.send(
            new HeadBucketCommand({
                Bucket: bucket,
            }),
        );
    } catch (error) {
        const status = getHttpStatus(error);

        if (status !== 404) {
            throw error;
        }

        try {
            await s3.send(
                new CreateBucketCommand({
                    Bucket: bucket,
                }),
            );

            console.log(`[s3] bucket "${bucket}" создан`);
        } catch (createError) {
            // 409 означает, что бакет уже создал другой запрос.
            if (getHttpStatus(createError) !== 409) {
                throw createError;
            }
        }
    }
}

let publicBucketReady: Promise<void> | null = null;
let privateBucketReady: Promise<void> | null = null;

export function ensureBucket(): Promise<void> {
    if (!publicBucketReady) {
        publicBucketReady = ensureBucketExists(S3_BUCKET).catch((error) => {
            publicBucketReady = null;
            throw error;
        });
    }

    return publicBucketReady;
}

export function ensurePrivateBucket(): Promise<void> {
    if (!privateBucketReady) {
        privateBucketReady = ensureBucketExists(S3_PRIVATE_BUCKET).catch(
            (error) => {
                privateBucketReady = null;
                throw error;
            },
        );
    }

    return privateBucketReady;
}

/**
 * Загружает обычный публичный файл.
 */
export async function uploadToS3(params: {
    key: string;
    body: Buffer;
    contentType: string;
}): Promise<string> {
    await ensureBucket();

    try {
        await s3.send(
            new PutObjectCommand({
                Bucket: S3_BUCKET,
                Key: params.key,
                Body: params.body,
                ContentType: params.contentType,
            }),
        );
    } catch (error) {
        console.error("[s3] PutObject failed:", describeS3Error(error));

        throw error;
    }

    return publicUrl(params.key);
}

/**
 * Загружает приватный файл.
 * Возвращает URL внутреннего Next.js маршрута,
 * а не публичную ссылку MinIO.
 */
export async function uploadToPrivateS3(params: {
    key: string;
    body: Buffer;
    contentType: string;
}): Promise<string> {
    await ensurePrivateBucket();

    try {
        await s3.send(
            new PutObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: params.key,
                Body: params.body,
                ContentType: params.contentType,
            }),
        );
    } catch (error) {
        console.error("[s3] Private PutObject failed:", describeS3Error(error));

        throw error;
    }

    return `/private-files/${params.key}`;
}

/**
 * Копирует объект внутри приватного S3-бакета.
 * Возвращает URL внутреннего Next.js маршрута.
 */
export async function copyPrivateS3Object(params: {
    sourceKey: string;
    targetKey: string;
}): Promise<string> {
    await ensurePrivateBucket();

    if (
        !params.sourceKey ||
        !params.targetKey ||
        params.sourceKey.startsWith("/") ||
        params.targetKey.startsWith("/") ||
        params.sourceKey.includes("..") ||
        params.targetKey.includes("..")
    ) {
        throw new Error("Некорректный ключ S3-объекта");
    }

    const encodedSourceKey = params.sourceKey
        .split("/")
        .map(encodeURIComponent)
        .join("/");

    try {
        await s3.send(
            new CopyObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: params.targetKey,
                CopySource: `${S3_PRIVATE_BUCKET}/${encodedSourceKey}`,
            }),
        );
    } catch (error) {
        console.error(
            "[s3] Private CopyObject failed:",
            describeS3Error(error),
        );

        throw error;
    }

    return `/private-files/${params.targetKey}`;
}

/**
 * Удаляет объект из приватного S3-бакета.
 */
export async function deletePrivateS3Object(key: string): Promise<void> {
    if (!key || key.startsWith("/") || key.includes("..")) {
        throw new Error("Некорректный ключ S3-объекта");
    }

    await s3.send(
        new DeleteObjectCommand({
            Bucket: S3_PRIVATE_BUCKET,
            Key: key,
        }),
    );
}
