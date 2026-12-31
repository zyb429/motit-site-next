
import type { ComponentData, PuckAction } from "@puckeditor/core";

export type PuckBlockSelector = {
    index: number;
    zone: string;
};

export type PuckBlockData<
    TProps extends Record<string, unknown> = Record<string, unknown>,
> = ComponentData & {
    props: TProps & {
        id?: string;
    };
};

export type PuckBlockId = string;

export type UpdateBlockOptions = {
    recordHistory?: boolean;
};

export type UpdateBlockResult = {
    updated: boolean;
    reason?: "not-found";
};

export type PuckDispatchAction = PuckAction;
