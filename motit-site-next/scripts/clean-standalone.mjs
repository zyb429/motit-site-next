import { readdir, rm } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(".next/standalone");

const excludedFile = (name, relativePath) => {
    if (
        /^\.env(?:\..*)?$/.test(name) ||
        /\.(?:tar\.gz|sql\.gz|sql|dump|bak)$/.test(name) ||
        /^package-lock(?:\..*)?$/.test(name) ||
        /^.*\.tsbuildinfo$/.test(name) ||
        /^(?:AGENTS|CLAUDE)\.md$/.test(name) ||
        /^(?:changes\.txt|project_structure\.txt|check-s3\.mjs|fix-migration-history\.sql)$/.test(name)
    ) {
        // Миграции Prisma сохраняем: они нужны контейнеру migrate.
        if (
            name.endsWith(".sql") &&
            relativePath.startsWith(`prisma${path.sep}migrations${path.sep}`)
        ) {
            return false;
        }

        return true;
    }

    return false;
};

async function clean(directory) {
    const entries = await readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        const relativePath = path.relative(root, fullPath);

        if (entry.isDirectory()) {
            await clean(fullPath);
            continue;
        }

        if (entry.isFile() && excludedFile(entry.name, relativePath)) {
            await rm(fullPath, { force: true });
            console.log(`[standalone-clean] removed: ${relativePath}`);
        }
    }
}

await clean(root);
console.log("[standalone-clean] recursive cleanup complete");