"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ChangeEvent,
    type FormEvent,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Upload, X, Loader2, Search, ChevronDown, Check } from "lucide-react";

const PRIORITIES = [
    { code: "LOW", label: "Низкий" },
    { code: "NORMAL", label: "Обычный" },
    { code: "HIGH", label: "Высокий" },
    { code: "URGENT", label: "Срочный" },
];

const ACCEPT = [
    "image/*",
    "text/*",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/json",
    "application/xml",
].join(",");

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

interface OrganizationOption {
    uuid: string;
    name: string;
    inn: string | null;
    isPrimary: boolean;
}

interface CategoryOption {
    uuid: string;
    name: string;
    icon?: string | null;
}

interface ClientOption {
    uuid: string;
    name: string;
    email: string;
    phone?: string | null;
    organizationUuid?: string | null;
}

interface UploadedFile {
    id: number;
    uuid: string;
    name: string;
    url: string;
    mime: string | null;
    size: number | null;
}

interface Props {
    mode?: "client" | "admin";
    defaultFullName?: string;
    defaultEmail?: string;
    defaultPhone?: string;
    organizations?: OrganizationOption[];
    categories?: CategoryOption[];
    clients?: ClientOption[];
    categoryUuid?: string;
    clientUuid?: string;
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
}

interface CustomDropdownProps {
    value: string;
    options: DropdownOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
    ariaLabel: string;
    placeholder?: string;
}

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

        return options.filter(
            (option) =>
                option.label.toLocaleLowerCase().includes(normalizedSearch) ||
                option.description
                    ?.toLocaleLowerCase()
                    .includes(normalizedSearch),
        );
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

        setPosition({ top, left, width, maxHeight });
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

export function NewTicketForm({
    mode = "client",
    defaultFullName = "",
    defaultEmail = "",
    defaultPhone = "",
    organizations = [],
    categories = [],
    clients = [],
    categoryUuid,
    clientUuid,
}: Props) {
    const router = useRouter();
    const isAdmin = mode === "admin";

    const [selectedClientUuid, setSelectedClientUuid] = useState<string | null>(
        isAdmin ? (clientUuid ?? clients[0]?.uuid ?? null) : null,
    );

    const [selectedCategoryUuid, setSelectedCategoryUuid] = useState<
        string | null
    >(categoryUuid ?? categories[0]?.uuid ?? null);

    const [customContactName, setCustomContactName] = useState<string | null>(
        null,
    );
    const [customContactEmail, setCustomContactEmail] = useState<string | null>(
        null,
    );
    const [customContactPhone, setCustomContactPhone] = useState<string | null>(
        null,
    );
    const [customOrganizationUuid, setCustomOrganizationUuid] = useState<
        string | null
    >(null);

    const [priorityCode, setPriorityCode] = useState("NORMAL");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const selectedClient = isAdmin
        ? (clients.find((client) => client.uuid === selectedClientUuid) ?? null)
        : null;

    const contactName =
        customContactName ??
        (isAdmin && selectedClient ? selectedClient.name : null) ??
        defaultFullName;

    const contactEmail =
        customContactEmail ??
        (isAdmin && selectedClient ? selectedClient.email : null) ??
        defaultEmail;

    const contactPhone =
        customContactPhone ??
        (isAdmin && selectedClient ? (selectedClient.phone ?? "") : null) ??
        defaultPhone;

    const organizationUuid =
        customOrganizationUuid ??
        (isAdmin ? selectedClient?.organizationUuid : undefined) ??
        organizations.find((organization) => organization.isPrimary)?.uuid ??
        organizations[0]?.uuid ??
        null;

    const clientOptions: DropdownOption[] = clients.map((client) => ({
        value: client.uuid,
        label: client.name,
        description: client.email || undefined,
    }));

    const categoryOptions: DropdownOption[] = categories.map((category) => ({
        value: category.uuid,
        label: `${category.icon ? `${category.icon} ` : ""}${category.name}`,
    }));

    const organizationOptions: DropdownOption[] = organizations.map(
        (organization) => ({
            value: organization.uuid,
            label: organization.name,
            description: organization.inn
                ? `ИНН ${organization.inn}`
                : undefined,
        }),
    );

    const priorityOptions: DropdownOption[] = PRIORITIES.map((priority) => ({
        value: priority.code,
        label: priority.label,
    }));

    function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
        const picked = Array.from(event.target.files ?? []);

        setFiles((previous) => [...previous, ...picked].slice(0, 5));
        event.target.value = "";
    }

    function removeFile(index: number) {
        setFiles((previous) => previous.filter((_, idx) => idx !== index));
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);

        if (saving) return;

        if (isAdmin && !selectedClientUuid) {
            return setError("Выберите клиента");
        }

        if (contactName.trim().length < 1) {
            return setError("Укажите ФИО");
        }

        if (!contactEmail.includes("@")) {
            return setError("Некорректный email");
        }

        if (title.trim().length < 3) {
            return setError("Тема — минимум 3 символа");
        }

        if (description.trim().length < 10) {
            return setError("Сообщение — минимум 10 символов");
        }

        setSaving(true);

        try {
            let attachmentFileIds: number[] = [];

            if (files.length > 0) {
                setUploading(true);

                const formData = new FormData();
                files.forEach((file) => formData.append("files", file));

                const uploadResponse = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });

                if (!uploadResponse.ok) {
                    const data = await uploadResponse.json().catch(() => ({}));
                    throw new Error(data.error ?? "Не удалось загрузить файлы");
                }

                const uploaded: UploadedFile[] = await uploadResponse.json();

                attachmentFileIds = uploaded.map((file) => file.id);
                setUploading(false);
            }

            const response = await fetch("/api/tickets", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    title,
                    description,
                    priorityCode,
                    contactName,
                    contactEmail,
                    contactPhone,
                    organizationUuid,
                    categoryUuid: selectedCategoryUuid,
                    attachmentFileIds,
                    ...(isAdmin && selectedClientUuid
                        ? { clientUuid: selectedClientUuid }
                        : {}),
                }),
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));

                throw new Error(
                    typeof data.error === "string"
                        ? data.error
                        : "Не удалось создать заявку",
                );
            }

            const data = await response.json();
            const base = isAdmin ? "/admin/tickets" : "/cabinet/tickets";

            router.push(`${base}/${data.data.uuid}`);
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Ошибка");
        } finally {
            setSaving(false);
            setUploading(false);
        }
    }

    const inputClass =
        "w-full rounded-xl border border-(--border) bg-(--bg-secondary) px-3.5 py-2.5 text-sm text-(--text-primary) placeholder:text-(--text-muted) outline-none transition-all focus:border-(--accent) focus:ring-2 focus:ring-(--accent-dim)";

    return (
        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {isAdmin && (
                <div className="space-y-4 rounded-xl border border-(--border) bg-(--bg-card) p-4">
                    <Field label="Клиент *">
                        <CustomDropdown
                            value={selectedClientUuid ?? ""}
                            options={clientOptions}
                            onChange={(value) =>
                                setSelectedClientUuid(value || null)
                            }
                            disabled={saving}
                            ariaLabel="Клиент"
                            placeholder="Выберите клиента"
                        />
                    </Field>

                    {categories.length > 0 && (
                        <Field label="Категория">
                            <CustomDropdown
                                value={selectedCategoryUuid ?? ""}
                                options={categoryOptions}
                                onChange={(value) =>
                                    setSelectedCategoryUuid(value || null)
                                }
                                disabled={saving}
                                ariaLabel="Категория"
                                placeholder="Выберите категорию"
                            />
                        </Field>
                    )}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="ФИО">
                    <input
                        value={contactName}
                        onChange={(event) =>
                            setCustomContactName(event.target.value)
                        }
                        disabled={saving}
                        className={inputClass}
                    />
                </Field>

                <Field label="E-mail">
                    <input
                        type="email"
                        value={contactEmail}
                        onChange={(event) =>
                            setCustomContactEmail(event.target.value)
                        }
                        disabled={saving}
                        className={inputClass}
                    />
                </Field>

                <Field label="Телефон">
                    <input
                        value={contactPhone}
                        onChange={(event) =>
                            setCustomContactPhone(event.target.value)
                        }
                        disabled={saving}
                        className={inputClass}
                    />
                </Field>

                {!isAdmin && organizations.length > 0 && (
                    <Field label="Предприятие">
                        <CustomDropdown
                            value={organizationUuid ?? ""}
                            options={organizationOptions}
                            onChange={(value) =>
                                setCustomOrganizationUuid(value || null)
                            }
                            disabled={saving}
                            ariaLabel="Предприятие"
                            placeholder="Выберите предприятие"
                        />
                    </Field>
                )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Приоритет">
                    <CustomDropdown
                        value={priorityCode}
                        options={priorityOptions}
                        onChange={setPriorityCode}
                        disabled={saving}
                        ariaLabel="Приоритет"
                        placeholder="Выберите приоритет"
                    />
                </Field>

                <Field label="Тема">
                    <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        maxLength={255}
                        disabled={saving}
                        className={inputClass}
                    />
                </Field>
            </div>

            <Field label="Сообщение">
                <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={6}
                    maxLength={10_000}
                    disabled={saving}
                    className={`${inputClass} resize-y`}
                />
            </Field>

            <Field label="Вложения">
                <div className="rounded-xl border-2 border-dashed border-(--border) p-4 transition-colors hover:border-(--accent)/50">
                    {files.length === 0 ? (
                        <p className="text-center text-sm text-(--text-muted)">
                            Перетащите файлы или нажмите «Добавить»
                        </p>
                    ) : (
                        <ul className="mb-3 space-y-2">
                            {files.map((file, index) => (
                                <li
                                    key={`${file.name}-${index}`}
                                    className="flex items-center justify-between gap-3 rounded-lg bg-(--bg-secondary) p-2 text-sm"
                                >
                                    <span className="truncate text-(--text-primary)">
                                        {file.name}
                                    </span>

                                    <div className="flex shrink-0 items-center gap-2">
                                        <span className="text-xs text-(--text-muted)">
                                            {(file.size / 1024 / 1024).toFixed(
                                                2,
                                            )}{" "}
                                            МБ
                                        </span>

                                        <button
                                            type="button"
                                            onClick={() => removeFile(index)}
                                            disabled={saving}
                                            aria-label={`Удалить файл ${file.name}`}
                                            className="p-1 text-red-400 transition-colors hover:text-red-300 disabled:opacity-50"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}

                    <label
                        className={`mt-2 inline-flex items-center gap-2 rounded-lg border border-(--border) px-3 py-1.5 text-sm text-(--accent) transition-colors ${
                            files.length >= 5 || saving
                                ? "cursor-not-allowed opacity-50"
                                : "cursor-pointer hover:bg-(--accent-dim)"
                        }`}
                    >
                        <Upload size={14} />
                        Добавить файл
                        <input
                            type="file"
                            multiple
                            accept={ACCEPT}
                            onChange={handleFileSelect}
                            className="hidden"
                            disabled={files.length >= 5 || saving}
                        />
                    </label>

                    <p className="mt-2 text-xs text-(--text-muted)">
                        Можно прикрепить не более 5 файлов.
                    </p>
                </div>
            </Field>

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
                >
                    {error}
                </div>
            )}

            <button
                type="submit"
                disabled={saving || uploading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-(--accent) px-6 py-3 text-sm font-semibold text-(--bg-primary) shadow-sm transition-all hover:bg-(--accent-hover) disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
                {uploading ? (
                    <>
                        <Loader2 size={16} className="animate-spin" />
                        Загрузка файлов…
                    </>
                ) : saving ? (
                    <>
                        <Loader2 size={16} className="animate-spin" />
                        Отправка…
                    </>
                ) : (
                    "Создать обращение"
                )}
            </button>
        </form>
    );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <label className="mb-1.5 block text-sm font-medium text-(--text-secondary)">
                {label}
            </label>
            {children}
        </div>
    );
}
