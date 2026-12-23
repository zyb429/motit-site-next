export const AUDIENCE_BY_ROLE: Record<string, string[]> = {
    admin: ["admin", "worker", "client", "statistics"],
    worker: ["worker"],
    client: ["client"],
    statistics: ["statistics"],
};

export function getAudiencesForRole(role: string | null | undefined) {
    return AUDIENCE_BY_ROLE[role ?? "client"] ?? ["client"];
}

export function buildAudienceConditions(roles: string[]) {
    return [
        { audience: "all" },
        ...roles.flatMap((role) => [
            { audience: role },
            { audience: { startsWith: `${role},` } },
            { audience: { contains: `,${role},` } },
            { audience: { endsWith: `,${role}` } },
        ]),
    ];
}
