import type { Config } from "@puckeditor/core";

import { createFooterConfig } from "@/lib/puck/footerConfig";
import { createHeaderConfig } from "@/lib/puck/headerConfig";
import { createHomeConfig } from "@/lib/puck/homeConfig";
import type { SocialOption } from "@/lib/social-options";

export type PuckEditorType =
    | "puck_home"
    | "puck_header"
    | "puck_footer";

export function createPuckConfig(
    socialOptions: SocialOption[],
    editorType: PuckEditorType = "puck_home",
): Config {
    const home = createHomeConfig();
    const header = createHeaderConfig();
    const footer = createFooterConfig(socialOptions);

    const components = {
        ...home.components,
        ...header.components,
        ...footer.components,
    };

    const categories = {
        main: {
            title: "Основные",
            components: ["Hero", "CallToAction"],
            visible: editorType === "puck_home",
            defaultExpanded: true,
        },
        about: {
            title: "О компании",
            components: [
                "About",
                "WhyChooseUs",
                "Advantages",
                "Stats",
            ],
            visible: editorType === "puck_home",
            defaultExpanded: true,
        },
        services: {
            title: "Услуги",
            components: ["Directions", "KeyServices"],
            visible: editorType === "puck_home",
            defaultExpanded: true,
        },
        content: {
            title: "Контент",
            components: ["Partners", "FAQ", "Testimonials"],
            visible: editorType === "puck_home",
            defaultExpanded: true,
        },
        information: {
            title: "Контакты и документы",
            components: ["Contact", "QualityManagement"],
            visible: editorType === "puck_home",
            defaultExpanded: true,
        },
        header: {
            title: "Шапка",
            components: ["Header"],
            visible: editorType === "puck_header",
            defaultExpanded: true,
        },
        footer: {
            title: "Подвал",
            components: ["Footer"],
            visible: editorType === "puck_footer",
            defaultExpanded: true,
        },
    };

    return {
        components,
        categories,
    } as Config;
}
