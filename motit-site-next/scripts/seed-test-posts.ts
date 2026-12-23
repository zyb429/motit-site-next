import { prisma } from "../src/lib/prisma";
import { Prisma } from "../generated/prisma";

const COUNT = 50;
const PREFIX = "pagination-test-";

async function main() {
    const now = new Date();

    const posts = Array.from({ length: COUNT }, (_, index) => {
        const number = index + 1;
        const slug = `${PREFIX}${number}-${now.getTime()}`;

        return {
            document_id: crypto.randomUUID(),
            title: `[ТЕСТ ПАГИНАЦИИ] Публикация №${number}`,
            slug,
            excerpt: `Тестовая публикация №${number} для проверки отображения пагинации.`,
            content: Prisma.DbNull,
            post_status: "published",
            is_featured: false,
            views: 0,
            published_at: new Date(now.getTime() - index * 60_000),
            created_at: new Date(now.getTime() - index * 60_000),
            updated_at: now,
        };
    });

    const result = await prisma.posts.createMany({
        data: posts,
    });

    console.log(`Создано тестовых публикаций: ${result.count}`);
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
