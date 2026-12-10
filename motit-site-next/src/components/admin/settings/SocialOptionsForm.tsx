"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, AlertCircle } from "lucide-react";
import { updateSocialOptions } from "@/app/(admin)/admin/settings/actions";
import { ImageUploadInput } from "@/components/puck/ImageUploadField";

type Option = { label: string; value: string; icon?: string };

const inputCls =
  "px-3 py-2 rounded border border-(--border) bg-(--bg-primary) text-(--text-primary) text-sm";

const RESERVED_VALUE = "__custom__";

export function SocialOptionsForm({
  siteId,
  initial,
}: {
  siteId: number;
  initial: Option[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<Option[]>(initial);
  const [newLabel, setNewLabel] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newIcon, setNewIcon] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedValue = newValue.trim();
    const trimmedLabel = newLabel.trim();

    if (trimmedValue === RESERVED_VALUE) {
      setError(`Ключ «${RESERVED_VALUE}» зарезервирован`);
      return;
    }

    const fd = new FormData();
    fd.append("id", String(siteId));
    fd.append("items", JSON.stringify(items));

    if (trimmedLabel && trimmedValue) {
      fd.append(
        "newItem",
        JSON.stringify({
          label: trimmedLabel,
          value: trimmedValue,
          icon: newIcon.trim() || undefined,
        }),
      );
    }

    startTransition(async () => {
      const result = await updateSocialOptions(fd);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setNewLabel("");
      setNewValue("");
      setNewIcon("");
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-lg border border-(--border) p-4"
    >
      <input type="hidden" name="id" value={siteId} />

      {error && (
        <div className="flex items-start gap-2 rounded border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-400">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-(--text-muted)">
          Дополнительных сетей нет. Добавьте, чтобы они появились в редакторе.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((o, idx) => (
            <div key={idx} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                <input
                  value={o.label}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx ? { ...it, label: e.target.value } : it,
                      ),
                    )
                  }
                  placeholder="Название (например, Дзен)"
                  className={inputCls}
                />
                <input
                  value={o.value}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) =>
                        i === idx ? { ...it, value: e.target.value } : it,
                      ),
                    )
                  }
                  placeholder="Ключ (например, dzen)"
                  className={`${inputCls} font-mono`}
                />
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="px-2 py-2 rounded border border-red-500/30 text-red-400 text-sm hover:bg-red-500/10"
                  aria-label="Удалить"
                >
                  <X size={14} />
                </button>
              </div>
              <ImageUploadInput
                value={o.icon ?? ""}
                onChange={(url) =>
                  setItems((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, icon: url } : it)),
                  )
                }
                accept="image/svg+xml,image/png,image/webp"
                placeholder="URL иконки"
              />
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr] gap-2 pt-3 border-t border-(--border)">
        <input
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Новая сеть: название"
          className={inputCls}
        />
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Новая сеть: ключ"
          className={`${inputCls} font-mono`}
        />
      </div>

      <ImageUploadInput
        value={newIcon}
        onChange={setNewIcon}
        accept="image/svg+xml,image/png,image/webp"
        placeholder="URL иконки новой сети"
      />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-(--accent) text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
      >
        <Plus size={14} />
        {pending ? "Сохранение…" : "Сохранить"}
      </button>
    </form>
  );
}
