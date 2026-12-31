type LogLevel = "debug" | "info" | "warn" | "error";

type LogContext = Record<string, unknown>;

const LEVELS: Record<LogLevel, number> = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
};

function getCurrentLevel(): LogLevel {
    const configured = process.env.LOG_LEVEL?.toLowerCase();

    if (
        configured === "debug" ||
        configured === "info" ||
        configured === "warn" ||
        configured === "error"
    ) {
        return configured;
    }

    return process.env.NODE_ENV === "production" ? "info" : "debug";
}

function shouldLog(level: LogLevel) {
    return LEVELS[level] >= LEVELS[getCurrentLevel()];
}

function serializeError(error: unknown) {
    if (error instanceof Error) {
        return {
            name: error.name,
            message: error.message,
            stack: error.stack,
        };
    }

    return { message: String(error) };
}

function write(level: LogLevel, message: string, context?: LogContext) {
    if (!shouldLog(level)) return;

    const entry = {
        ...context,
        timestamp: new Date().toISOString(),
        level,
        message,
    };

    const line = JSON.stringify(entry);

    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
}

export const logger = {
    debug: (msg: string, ctx?: LogContext) => write("debug", msg, ctx),

    info: (msg: string, ctx?: LogContext) => write("info", msg, ctx),

    warn: (msg: string, ctx?: LogContext) => write("warn", msg, ctx),

    error: (msg: string, ctx?: LogContext) => {
        const { error, ...rest } = ctx ?? {};

        write("error", msg, {
            ...rest,
            ...(error !== undefined ? { error: serializeError(error) } : {}),
        });
    },
};
