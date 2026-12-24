
"use client";

import { createUsePuck } from "@puckeditor/core";
import { useCallback } from "react";

const usePuck = createUsePuck();

export type UsePuckHistoryResult = {
    canUndo: boolean;
    canRedo: boolean;
    undo: () => void;
    redo: () => void;
};

export function usePuckHistory(): UsePuckHistoryResult {
    const history = usePuck((state) => state.history);

    const canUndo = history.hasPast;
    const canRedo = history.hasFuture;

    const undo = useCallback(() => {
        if (canUndo) {
            history.back();
        }
    }, [canUndo, history]);

    const redo = useCallback(() => {
        if (canRedo) {
            history.forward();
        }
    }, [canRedo, history]);

    return {
        canUndo,
        canRedo,
        undo,
        redo,
    };
}
