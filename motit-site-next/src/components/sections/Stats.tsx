"use client";

export type StatsProps = {
    label: string;
    title: string;
    items: Array<{ value: string; label: string }>;
};

export default function Stats({ label, title, items }: StatsProps) {
    return (
        <section className="section-padding bg-(--bg-primary) transition-colors duration-300">
            <div className="content-container">
                <div className="text-center mb-10 md:mb-14">
                    <span className="section-label block mb-3">{label}</span>
                    <h2 className="section-title text-(--text-primary)">
                        {title}
                    </h2>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10">
                    {(items ?? []).map((item, i) => (
                        <div
                            key={i}
                            className="text-center lg:text-left lg:border-l lg:border-(--border) lg:pl-8 lg:first:border-l-0 lg:first:pl-0"
                        >
                            <div className="stat-value mb-3">{item.value}</div>
                            <p className="text-sm md:text-base leading-relaxed text-(--text-secondary)">
                                {item.label}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
