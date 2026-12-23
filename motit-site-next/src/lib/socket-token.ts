import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_SECONDS = 60;

type SocketTokenPayload = {
    sub: string;
    iat: number;
    exp: number;
};

function getSecret(): string {
    const secret = process.env.AUTH_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error("AUTH_SECRET must contain at least 32 characters");
    }

    return secret;
}

function sign(value: string): string {
    return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

export function createSocketToken(userUuid: string): string {
    const now = Math.floor(Date.now() / 1000);

    const payload: SocketTokenPayload = {
        sub: userUuid,
        iat: now,
        exp: now + TOKEN_TTL_SECONDS,
    };

    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");

    return `${encoded}.${sign(encoded)}`;
}

export function verifySocketToken(token: unknown): SocketTokenPayload | null {
    if (typeof token !== "string" || token.length > 2048) {
        return null;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
        return null;
    }

    const [encoded, receivedSignature] = parts;

    try {
        const expectedSignature = sign(encoded);

        const received = Buffer.from(receivedSignature, "base64url");

        const expected = Buffer.from(expectedSignature, "base64url");

        if (
            received.length !== expected.length ||
            !timingSafeEqual(received, expected)
        ) {
            return null;
        }

        const payload = JSON.parse(
            Buffer.from(encoded, "base64url").toString("utf8"),
        ) as Partial<SocketTokenPayload>;

        const now = Math.floor(Date.now() / 1000);

        if (
            typeof payload.sub !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                payload.sub,
            ) ||
            typeof payload.iat !== "number" ||
            typeof payload.exp !== "number" ||
            payload.exp <= now ||
            payload.iat > now + 30 ||
            payload.exp - payload.iat > TOKEN_TTL_SECONDS
        ) {
            return null;
        }

        return payload as SocketTokenPayload;
    } catch {
        return null;
    }
}
