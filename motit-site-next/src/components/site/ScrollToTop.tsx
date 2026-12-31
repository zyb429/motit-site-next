"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export default function ScrollToTop() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setVisible(window.scrollY > 300);
        };

        handleScroll();

        window.addEventListener("scroll", handleScroll, { passive: true });

        return () => {
            window.removeEventListener("scroll", handleScroll);
        };
    }, []);

    if (!visible) return null;

    return (
        <button
            type="button"
            onClick={() =>
                window.scrollTo({
                    top: 0,
                    behavior: "smooth",
                })
            }
            aria-label="Наверх"
            title="Наверх"
            className="
        fixed bottom-6 right-7 z-[60]
        flex h-12 w-12 items-center justify-center
        rounded-full
        bg-(--accent)
        text-(--scroll-to-top-icon)
        shadow-lg
        transition-all duration-300
        hover:bg-(--accent-hover)
        hover:-translate-y-1
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-(--accent)
        focus-visible:ring-offset-2
      "
        >
            <ArrowUp size={22} strokeWidth={2.5} />
        </button>
    );
}
