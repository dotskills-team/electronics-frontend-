"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGetCustomerQuery, useListCustomersQuery } from "@/features/customer/api/customer.api";

const RESULT_LIMIT = 20;

interface CustomerPickerProps {
  companyId: string;
  /** Selected customer id, or "" for none. */
  value: string;
  onChange: (customerId: string) => void;
  /** Shown when nothing is selected. */
  placeholder?: string;
  className?: string;
}

/**
 * Searchable customer selector. Asks the server for at most 20 matches per
 * keystroke (debounced) instead of loading every customer into a dropdown,
 * so it stays fast with tens of thousands of customers.
 */
export function CustomerPicker({ companyId, value, onChange, placeholder, className }: CustomerPickerProps) {
  const t = useTranslations("customers.picker");
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const search = useDebouncedValue(text.trim(), 300);

  const { data: selected } = useGetCustomerQuery({ companyId, id: value }, { skip: !companyId || !value });
  const { data, isFetching } = useListCustomersQuery(
    { companyId, search, limit: RESULT_LIMIT },
    { skip: !companyId || !open },
  );
  const results = data?.items ?? [];

  if (value) {
    return (
      <div
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-md border border-input px-3 text-xs",
          className,
        )}
      >
        <span className="truncate">
          {selected ? (
            <>
              {selected.name}
              {selected.phone && <span className="text-muted-foreground"> · {selected.phone}</span>}
            </>
          ) : (
            "…"
          )}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label={t("clear")}
          onClick={() => {
            onChange("");
            setText("");
          }}
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("relative w-full", className)}>
      <Input
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => setOpen(true)}
        // Delay so a click on a result registers before the list closes.
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder ?? t("searchPlaceholder")}
        className="text-xs"
        autoComplete="off"
      />
      {open && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-border bg-popover text-sm shadow-md">
          {results.map((customer) => (
            <button
              key={customer.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange(customer.id);
                setOpen(false);
                setText("");
              }}
              className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-accent"
            >
              <span className="truncate">{customer.name}</span>
              <span className="tabular-nums text-muted-foreground">{customer.phone ?? ""}</span>
            </button>
          ))}
          {results.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">{isFetching ? t("loading") : t("noResults")}</p>
          )}
          {data?.meta && data.meta.total > results.length && (
            <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">
              {t("moreResults", { shown: results.length, total: data.meta.total })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
