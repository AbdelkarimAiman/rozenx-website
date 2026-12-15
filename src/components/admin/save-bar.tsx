import * as React from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Lock } from "lucide-react";

export function SaveBar({
  dirty,
  saving,
  lastSaved,
  onSave,
  onDiscard,
  readOnly,
  readOnlyNote,
  disabled,
  disabledReason,
}: {
  dirty: boolean;
  saving?: boolean;
  lastSaved?: string;
  onSave: () => void;
  onDiscard: () => void;
  readOnly?: boolean;
  /** Explicit note wins; defaults to the keyed `adminSaveBarReadOnly` string. */
  readOnlyNote?: string;
  /** Disables both buttons (e.g. invalid form); reason renders visibly beside them. */
  disabled?: boolean;
  disabledReason?: string;
}) {
  const { t } = useTranslation();
  // defaultValue fallbacks keep bare renders (no i18n provider, e.g. legacy
  // unit harnesses) readable; with an initialized instance the keyed
  // EN/AR strings above always win.
  if (readOnly) {
    return (
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t bg-background/95 px-4 py-2 text-sm text-muted-foreground backdrop-blur">
        <Lock aria-hidden="true" className="size-4 shrink-0" />
        <span>
          {readOnlyNote ?? t("adminSaveBarReadOnly", { defaultValue: "Read-only for your role" })}
        </span>
      </div>
    );
  }
  const inactive = Boolean(disabled || saving);
  return (
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t bg-background/95 px-4 py-2 backdrop-blur">
      <Button
        onClick={onSave}
        disabled={!dirty || inactive}
        aria-describedby={disabledReason ? "save-bar-disabled-reason" : undefined}
      >
        {saving
          ? t("adminSaving", { defaultValue: "Saving…" })
          : t("adminSave", { defaultValue: "Save" })}
      </Button>
      <Button
        variant="outline"
        onClick={onDiscard}
        disabled={!dirty || inactive}
        aria-describedby={disabledReason ? "save-bar-disabled-reason" : undefined}
      >
        {t("adminDiscard", { defaultValue: "Discard" })}
      </Button>
      {disabledReason ? (
        <span
          id="save-bar-disabled-reason"
          className="flex items-center gap-1 text-xs text-muted-foreground"
        >
          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
          {disabledReason}
        </span>
      ) : null}
      <Separator orientation="vertical" className="mx-1 h-5" />
      {lastSaved ? (
        <span className="text-xs text-muted-foreground">
          {t("adminLastSaved", {
            value: lastSaved,
            defaultValue: "Last saved {{value}}",
          })}
        </span>
      ) : null}
    </div>
  );
}
