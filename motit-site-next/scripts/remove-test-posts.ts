import { prisma } from "../src/lib/prisma";

async function main() {
    const result = await prisma.posts.deleteMany({
        where: {
            slug: {
                startsWith: "pagination-test-",
            },
            title: {
                startsWith: "[ТЕСТ ПАГИНАЦИИ]",
            },
        },
    });

    console.log(`Удалено тестовых публикаций: ${result.count}`);
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
