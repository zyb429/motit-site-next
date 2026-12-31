"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    useTransition,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";

interface Option {
    code: string;
    name: string;
}

interface Agent {
    uuid: string;
    name: string;
}

interface Props {
    ticketUuid: string;
    currentStatus: string | null;
    currentPriority: string | null;
    currentAssigneeUuid: string | null;
    statuses: Option[];
    priorities: Option[];
    agents: Agent[];
    canAssign?: boolean;
}

interface DropdownOption {
    value: string;
    label: string;
    description?: string;
}

interface DropdownPosition {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: "top" | "bottom";
}

interface CustomDropdownProps {
    value: string;
    options: DropdownOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
    ariaLabel: string;
    placeholder?: string;
}

const MOBILE_QUERY = "(max-width: 1023px)";

const subscribeMounted = () => () => {};

const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

const getMobileMediaQuery = () => window.matchMedia(MOBILE_QUERY);

const subscribeMobile = (callback: () => void) => {
    const media = getMobileMediaQuery();

    media.addEventListener("change", callback);

    return () => media.removeEventListener("change", callback);
};

const getMobileSnapshot = () => getMobileMediaQuery().matches;
const getServerMobileSnapshot = () => false;

function CustomDropdown({
    value,
    options,
    onChange,
    disabled = false,
    ariaLabel,
    placeholder = "Выберите значение",
}: CustomDropdownProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [position, setPosition] = useState<DropdownPosition | null>(null);

    const mounted = useSyncExternalStore(
        subscribeMounted,
        getMountedSnapshot,
        getServerMountedSnapshot,
    );

    const isMobile = useSyncExternalStore(
        subscribeMobile,
        getMobileSnapshot,
        getServerMobileSnapshot,
    );

    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const selectedOption = options.find((option) => option.value === value);

    const filteredOptions = useMemo(() => {
        const normalizedSearch = search.trim().toLocaleLowerCase();

        if (!normalizedSearch) return options;

        return options.filter((option) => {
            return (
                option.label.toLocaleLowerCase().includes(normalizedSearch) ||
                option.description
                    ?.toLocaleLowerCase()
                    .includes(normalizedSearch)
            );
        });
    }, [options, search]);

    const closeDropdown = useCallback(() => {
        setIsOpen(false);
        setSearch("");
        setPosition(null);
    }, []);

    const updatePosition = useCallback(() => {
        if (isMobile || !triggerRef.current) return;

        const rect = triggerRef.current.getBoundingClientRect();

        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;

        const spacing = 8;
        const edgeSpacing = 12;
        const preferredHeight = 280;

        const spaceBelow = viewportHeight - rect.bottom - spacing - edgeSpacing;
        const spaceAbove = rect.top - spacing - edgeSpacing;

        const placement =
            spaceBelow >= Math.min(preferredHeight, 180) ||
            spaceBelow >= spaceAbove
                ? "bottom"
                : "top";

        const availableHeight = Math.max(
            120,
            placement === "bottom" ? spaceBelow : spaceAbove,
        );

        const maxHeight = Math.min(preferredHeight, availableHeight);

        const width = Math.max(
            rect.width,
            Math.min(320, viewportWidth - edgeSpacing * 2),
        );

        const left = Math.max(
            edgeSpacing,
            Math.min(rect.left, viewportWidth - width - edgeSpacing),
        );

        const top =
            placement === "bottom"
                ? Math.min(
                      rect.bottom + spacing,
                      viewportHeight - maxHeight - edgeSpacing,
                  )
                : Math.max(edgeSpacing, rect.top - spacing - maxHeight);

        setPosition({
            top,
            left,
            width,
            maxHeight,
            placement,
        });
    }, [isMobile]);

    const openDropdown = useCallback(() => {
        if (disabled) return;

        setSearch("");
        setIsOpen(true);
    }, [disabled]);

    useEffect(() => {
        if (!isOpen) return;

        const frame = requestAnimationFrame(() => {
            updatePosition();
            searchRef.current?.focus();
        });

        return () => cancelAnimationFrame(frame);
    }, [isOpen, updatePosition]);

    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target as Node;

            if (rootRef.current?.contains(target)) return;
            if (menuRef.current?.contains(target)) return;

            closeDropdown();
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeDropdown();
                triggerRef.current?.focus();
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, closeDropdown]);

    useEffect(() => {
        if (!isOpen || isMobile) return;

        const handleReposition = () => updatePosition();

        window.addEventListener("resize", handleReposition);
        window.addEventListener("scroll", handleReposition, true);

        return () => {
            window.removeEventListener("resize", handleReposition);
            window.removeEventListener("scroll", handleReposition, true);
        };
    }, [isOpen, isMobile, updatePosition]);

    useEffect(() => {
        if (!isOpen || !isMobile) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [isOpen, isMobile]);

    const handleSelect = (optionValue: string) => {
        if (optionValue !== value) {
            onChange(optionValue);
        }

        closeDropdown();
    };

    const dropdownContent =
        isOpen && mounted
            ? createPortal(
                  isMobile ? (
                      <div className="fixed inset-0 z-[1000] flex items-end justify-center">
                          <button
                              type="button"
                              aria-label="Закрыть список"
                              onClick={closeDropdown}
                              className="absolute inset-0 bg-black/55 backdrop-blur-[2px] animate-in fade-in duration-200"
                          />

                          <div
                              ref={menuRef}
                              role="dialog"
                              aria-label={ariaLabel}
                              aria-modal="true"
                              className="relative z-10 flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[24px] border border-(--border) bg-(--bg-card) shadow-2xl animate-in slide-in-from-bottom duration-200"
                          >
                              <div className="flex justify-center pb-2 pt-3">
                                  <div className="h-1 w-10 rounded-full bg-(--text-muted)/30" />
                              </div>

                              <div className="flex items-center justify-between gap-3 px-5 pb-3">
                                  <div className="min-w-0">
                                      <h3 className="text-base font-semibold text-(--text-primary)">
                                          {ariaLabel}
                                      </h3>
                                      <p className="mt-0.5 text-xs text-(--text-muted)">
                                          Выберите подходящий вариант
                                      </p>
                                  </div>

                                  <button
                                      type="button"
                                      onClick={closeDropdown}
                                      aria-label="Закрыть"
                                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--bg-secondary) text-(--text-muted) transition-colors hover:text-(--text-primary)"
                                  >
                                      <X size={17} />
                                  </button>
                              </div>

                              <div className="px-4 pb-3">
                                  <div className="relative">
                                      <Search
                                          size={16}
                                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--text-muted)"
                                      />
                                      <input
                                          ref={searchRef}
                                          type="text"
                                          value={search}
                                          onChange={(event) =>
                                              setSearch(event.target.value)
                                          }
                                          placeholder="Поиск..."
                                          className="w-full rounded-xl border border-(--border) bg-(--bg-secondary) py-3 pl-10 pr-4 text-sm text-(--text-primary) outline-none transition-all placeholder:text-(--text-muted) focus:border-(--accent) focus:ring-2 focus:ring-(--accent-dim)"
                                      />
                                  </div>
                              </div>

                              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
                                  {filteredOptions.length > 0 ? (
                                      <div className="space-y-1">
                                          {filteredOptions.map((option) => {
                                              const isSelected =
                                                  option.value === value;

                                              return (
                                                  <button
                                                      key={option.value}
                                                      type="button"
                                                      onClick={() =>
                                                          handleSelect(
                                                              option.value,
                                                          )
                                                      }
                                                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left transition-colors ${
                                                          isSelected
                                                              ? "bg-(--accent)/10 text-(--accent)"
                                                              : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                                      }`}
                                                  >
                                                      <span className="min-w-0">
                                                          <span className="block truncate text-sm font-medium">
                                                              {option.label}
                                                          </span>
                                                          {option.description && (
                                                              <span className="mt-0.5 block truncate text-xs text-(--text-muted)">
                                                                  {
                                                                      option.description
                                                                  }
                                                              </span>
                                                          )}
                                                      </span>

                                                      {isSelected && (
                                                          <Check
                                                              size={17}
                                                              className="shrink-0 text-(--accent)"
                                                          />
                                                      )}
                                                  </button>
                                              );
                                          })}
                                      </div>
                                  ) : (
                                      <div className="px-3 py-8 text-center text-sm text-(--text-muted)">
                                          Ничего не найдено
                                      </div>
                                  )}
                              </div>

                              <div className="border-t border-(--border) bg-(--bg-card) p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
                                  <button
                                      type="button"
                                      onClick={closeDropdown}
                                      className="w-full rounded-xl bg-(--accent) px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                                  >
                                      Готово
                                  </button>
                              </div>
                          </div>
                      </div>
                  ) : position ? (
                      <div
                          ref={menuRef}
                          role="listbox"
                          aria-label={ariaLabel}
                          style={{
                              position: "fixed",
                              top: position.top,
                              left: position.left,
                              width: position.width,
                              maxHeight: position.maxHeight,
                          }}
                          className="z-[1000] flex flex-col overflow-hidden rounded-xl border border-(--border) bg-(--bg-card) shadow-xl animate-in fade-in zoom-in-[0.98] duration-150"
                      >
                          <div className="shrink-0 border-b border-(--border) p-2">
                              <div className="relative">
                                  <Search
                                      size={15}
                                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-(--text-muted)"
                                  />
                                  <input
                                      ref={searchRef}
                                      type="text"
                                      value={search}
                                      onChange={(event) =>
                                          setSearch(event.target.value)
                                      }
                                      placeholder="Поиск..."
                                      className="w-full rounded-lg bg-(--bg-secondary) py-2 pl-9 pr-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) focus:ring-1 focus:ring-(--accent)"
                                  />
                              </div>
                          </div>

                          <div className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
                              {filteredOptions.length > 0 ? (
                                  filteredOptions.map((option) => {
                                      const isSelected = option.value === value;

                                      return (
                                          <button
                                              key={option.value}
                                              type="button"
                                              role="option"
                                              aria-selected={isSelected}
                                              onClick={() =>
                                                  handleSelect(option.value)
                                              }
                                              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                                                  isSelected
                                                      ? "bg-(--accent)/10 text-(--accent)"
                                                      : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                              }`}
                                          >
                                              <span className="min-w-0">
                                                  <span className="block truncate font-medium">
                                                      {option.label}
                                                  </span>
                                                  {option.description && (
                                                      <span className="mt-0.5 block truncate text-xs text-(--text-muted)">
                                                          {option.description}
                                                      </span>
                                                  )}
                                              </span>

                                              {isSelected && (
                                                  <Check
                                                      size={16}
                                                      className="shrink-0 text-(--accent)"
                                                  />
                                              )}
                                          </button>
                                      );
                                  })
                              ) : (
                                  <div className="px-3 py-6 text-center text-xs text-(--text-muted)">
                                      Ничего не найдено
                                  </div>
                              )}
                          </div>
                      </div>
                  ) : null,
                  document.body,
              )
            : null;

    return (
        <div ref={rootRef} className="relative min-w-0">
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                aria-label={ariaLabel}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => (isOpen ? closeDropdown() : openDropdown())}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border border-(--border) bg-(--bg-secondary) px-3.5 py-2.5 text-left text-sm text-(--text-primary) outline-none transition-all focus:border-(--accent) focus:ring-2 focus:ring-(--accent-dim) disabled:cursor-not-allowed disabled:opacity-50 ${
                    isOpen ? "border-(--accent) ring-2 ring-(--accent-dim)" : ""
                }`}
            >
                <span className="min-w-0 truncate">
                    {selectedOption?.label ?? placeholder}
                </span>

                <ChevronDown
                    size={16}
                    className={`shrink-0 text-(--text-muted) transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                    }`}
                />
            </button>

            {dropdownContent}
        </div>
    );
}

export function TicketControls({
    ticketUuid,
    currentStatus,
    currentPriority,
    currentAssigneeUuid,
    statuses,
    priorities,
    agents,
    canAssign = true,
}: Props) {
    const router = useRouter();
    const [, startTransition] = useTransition();

    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function patch(data: Record<string, unknown>) {
        if (isSaving) return;

        setError(null);
        setIsSaving(true);

        try {
            const res = await fetch(`/api/tickets/${ticketUuid}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(data),
            });

            const responseData = await res.json().catch(() => ({}));

            if (res.status === 403) {
                setError(
                    typeof responseData.error === "string"
                        ? responseData.error
                        : "Недостаточно прав для этого действия",
                );
                return;
            }

            if (!res.ok) {
                setError(
                    typeof responseData.error === "string"
                        ? responseData.error
                        : "Не удалось сохранить",
                );
                return;
            }

            startTransition(() => {
                router.refresh();
            });
        } catch {
            setError("Не удалось связаться с сервером. Попробуйте ещё раз.");
        } finally {
            setIsSaving(false);
        }
    }

    const statusOptions: DropdownOption[] = statuses.map((status) => ({
        value: status.code,
        label: status.name,
    }));

    const priorityOptions: DropdownOption[] = priorities.map((priority) => ({
        value: priority.code,
        label: priority.name,
    }));

    const agentOptions: DropdownOption[] = [
        {
            value: "",
            label: "— не назначен —",
        },
        ...agents.map((agent) => ({
            value: agent.uuid,
            label: agent.name,
        })),
    ];

    return (
        <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-(--border) bg-(--bg-card) p-5 md:grid-cols-3">
            <Field label="Статус">
                <CustomDropdown
                    value={currentStatus ?? ""}
                    options={statusOptions}
                    disabled={isSaving}
                    ariaLabel="Статус"
                    placeholder="Выберите статус"
                    onChange={(value) => patch({ statusCode: value })}
                />
            </Field>

            <Field label="Приоритет">
                <CustomDropdown
                    value={currentPriority ?? ""}
                    options={priorityOptions}
                    disabled={isSaving}
                    ariaLabel="Приоритет"
                    placeholder="Выберите приоритет"
                    onChange={(value) => patch({ priorityCode: value })}
                />
            </Field>

            <Field label="Исполнитель">
                <CustomDropdown
                    value={currentAssigneeUuid ?? ""}
                    options={agentOptions}
                    disabled={isSaving || !canAssign}
                    ariaLabel="Исполнитель"
                    placeholder="Выберите исполнителя"
                    onChange={(value) => patch({ assigneeUuid: value || null })}
                />

                {!canAssign && (
                    <p className="mt-1.5 text-xs text-(--text-muted)">
                        Только администратор может менять исполнителя
                    </p>
                )}
            </Field>

            {isSaving && (
                <div className="flex items-center gap-2 text-xs text-(--text-muted) md:col-span-3">
                    <Loader2 size={13} className="animate-spin" />
                    Сохранение…
                </div>
            )}

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-500/20 bg-red-500/5 px-3.5 py-2.5 text-sm text-red-400 md:col-span-3"
                >
                    {error}
                </div>
            )}
        </div>
    );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
                {label}
            </label>
            {children}
        </div>
    );
}
