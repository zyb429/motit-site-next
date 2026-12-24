
"use client";

import { createUsePuck } from "@puckeditor/core";
import { useMemo } from "react";

import type {
    PuckBlockData,
    PuckBlockSelector,
} from "../types";

const usePuck = createUsePuck();

export type PuckSelection = {
    selectedItem: PuckBlockData | null;
    selector: PuckBlockSelector | null;
    selectedId: string | null;
    isSelected: boolean;
};

export function usePuckSelection(): PuckSelection {
    const selectedItem = usePuck((state) => state.selectedItem);

    const getSelectorForId = usePuck(
        (state) => state.getSelectorForId,
    );

    const selectedId =
        typeof selectedItem?.props.id === "string"
            ? selectedItem.props.id
            : null;

    const selector = useMemo(() => {
        if (!selectedId) {
            return null;
        }

        return getSelectorForId(selectedId) ?? null;
    }, [selectedId, getSelectorForId]);

    return {
        selectedItem: selectedItem as PuckBlockData | null,
        selector,
        selectedId,
        isSelected: selectedItem !== null,
    };
}
