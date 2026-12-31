import Link from "next/link";

export const metadata = {
    title: "Страница не найдена",
};

export default function NotFound() {
    return (
        <main className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-(--bg-primary) px-6 text-center text-(--text-primary)">
            <div className="hero-glow" aria-hidden="true" />
            <div className="relative z-[2] flex max-w-xl flex-col items-center">
                <span className="section-label mb-4">Ошибка 404</span>
                <p
                    className="gradient-text font-extrabold leading-none tracking-[-0.04em]"
                    style={{ fontSize: "clamp(5rem, 18vw, 9rem)" }}
                >
                    404
                </p>
                <h1 className="mt-4 text-2xl font-bold md:text-3xl">
                    Страница не найдена
                </h1>
                <p className="mt-4 text-base leading-relaxed text-(--text-muted)">
                    Возможно, страница была перемещена или удалена. Проверьте
                    адрес или вернитесь на главную.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-4">
                    <Link href="/" className="btn-primary">
                        На главную
                    </Link>
                    <Link href="/#contact" className="btn-secondary">
                        Связаться с нами
                    </Link>
                </div>
            </div>
        </main>
    );
}
