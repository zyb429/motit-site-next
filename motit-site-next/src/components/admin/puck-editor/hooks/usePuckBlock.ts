
"use client";

import {
    createUsePuck,
    type ComponentData,
} from "@puckeditor/core";
import {
    useCallback,
    useMemo,
} from "react";

import type {
    PuckBlockData,
    PuckBlockId,
    PuckBlockSelector,
    UpdateBlockOptions,
    UpdateBlockResult,
} from "../types";

const usePuck = createUsePuck();

export type UsePuckBlockResult<
    TProps extends Record<string, unknown>,
> = {
    block: PuckBlockData<TProps> | null;
    selector: PuckBlockSelector | null;
    exists: boolean;

    updateProps: (
        partial: Partial<TProps>,
        options?: UpdateBlockOptions,
    ) => UpdateBlockResult;

    replaceBlock: (
        nextBlock: PuckBlockData<TProps>,
        options?: UpdateBlockOptions,
    ) => UpdateBlockResult;
};

export function usePuckBlock<
    TProps extends Record<string, unknown>,
>(
    blockId: PuckBlockId | null | undefined,
): UsePuckBlockResult<TProps> {
    const getItemById = usePuck(
        (state) => state.getItemById,
    );

    const getSelectorForId = usePuck(
        (state) => state.getSelectorForId,
    );

    const getItemBySelector = usePuck(
        (state) => state.getItemBySelector,
    );

    const dispatch = usePuck(
        (state) => state.dispatch,
    );

    const selector = useMemo(() => {
        if (!blockId) {
            return null;
        }

        return getSelectorForId(blockId) ?? null;
    }, [blockId, getSelectorForId]);

    const block = useMemo(() => {
        if (!blockId) {
            return null;
        }

        const item = getItemById(blockId);

        return item
            ? (item as PuckBlockData<TProps>)
            : null;
    }, [blockId, getItemById]);

    const updateProps = useCallback(
        (
            partial: Partial<TProps>,
            options: UpdateBlockOptions = {},
        ): UpdateBlockResult => {
            if (!blockId) {
                return {
                    updated: false,
                    reason: "not-found",
                };
            }

            const currentSelector =
                getSelectorForId(blockId);

            if (!currentSelector) {
                return {
                    updated: false,
                    reason: "not-found",
                };
            }

            const currentBlock =
                getItemBySelector(currentSelector);

            if (!currentBlock) {
                return {
                    updated: false,
                    reason: "not-found",
                };
            }

            const nextBlock: ComponentData = {
                ...currentBlock,
                props: {
                    ...currentBlock.props,
                    ...partial,
                },
            };

            dispatch({
                type: "replace",
                destinationIndex: currentSelector.index,
                destinationZone: currentSelector.zone,
                data: nextBlock,
                recordHistory: options.recordHistory ?? true,
            });

            return {
                updated: true,
            };
        },
        [
            blockId,
            dispatch,
            getItemBySelector,
            getSelectorForId,
        ],
    );

    const replaceBlock = useCallback(
        (
            nextBlock: PuckBlockData<TProps>,
            options: UpdateBlockOptions = {},
        ): UpdateBlockResult => {
            if (!blockId) {
                return {
                    updated: false,
                    reason: "not-found",
                };
            }

            const currentSelector =
                getSelectorForId(blockId);

            if (!currentSelector) {
                return {
                    updated: false,
                    reason: "not-found",
                };
            }

            const currentBlock =
                getItemBySelector(currentSelector);

            if (!currentBlock) {
                return {
                    updated: false,
                    reason: "not-found",
                };
            }

            const normalizedBlock: ComponentData = {
                ...nextBlock,
                props: {
                    ...nextBlock.props,
                    id: currentBlock.props.id,
                },
            };

            dispatch({
                type: "replace",
                destinationIndex: currentSelector.index,
                destinationZone: currentSelector.zone,
                data: normalizedBlock,
                recordHistory: options.recordHistory ?? true,
            });

            return {
                updated: true,
            };
        },
        [
            blockId,
            dispatch,
            getItemBySelector,
            getSelectorForId,
        ],
    );

    return {
        block,
        selector,
        exists: block !== null,
        updateProps,
        replaceBlock,
    };
}
