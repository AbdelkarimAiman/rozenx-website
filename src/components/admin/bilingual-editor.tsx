import * as React from "react";
import { useTranslation } from "react-i18next";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type BilingualValue = { en: string; ar: string };

export function BilingualEditor({
  label,
  value,
  onChange,
  enMax,
  arMax,
  enDir = "ltr",
  arDir = "rtl",
  rows = 4,
  counter,
  disabled,
  readOnly,
  requiredEn,
  enError,
  arError,
  id,
  warnRatio = 0.85,
}: {
  label: string;
  value: BilingualValue;
  onChange: (v: BilingualValue) => void;
  enMax?: number;
  arMax?: number;
  enDir?: "ltr" | "rtl";
  arDir?: "ltr" | "rtl";
  rows?: number;
  counter?: boolean;
  /** Threads to every tab trigger and textarea (read-only roles). */
  disabled?: boolean;
  /** Same threading as `disabled`, but keeps fields focusable-readable. */
  readOnly?: boolean;
  /** When true, an empty EN value shows an inline required error. */
  requiredEn?: boolean;
  /** Explicit EN error text (wins over the derived required-EN message). */
  enError?: string;
  /** Explicit AR error text. */
  arError?: string;
  /** Base id: EN field is `${id}-en`, AR field is `${id}-ar`. Defaults to a slug of `label`. */
  id?: string;
  /** Counter turns amber at this ratio of max (default 0.85); never truncates input. */
  warnRatio?: number;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = React.useState<"en" | "ar">("en");
  const enMissing = !value.ar.trim() && !!value.en.trim();
  const inactive = Boolean(disabled || readOnly);
  const baseId =
    id ??
    `bilingual-${label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}`;
  const enId = `${baseId}-en`;
  const arId = `${baseId}-ar`;
  const enErr =
    enError ?? (requiredEn && !value.en.trim() ? t("adminBilingualRequiredEn") : undefined);
  const arErr = arError;
  const enErrorId = `${enId}-error`;
  const arErrorId = `${arId}-error`;
  const enCounterId = `${enId}-counter`;
  const arCounterId = `${arId}-counter`;
  const enWarn = Boolean(enMax && value.en.length >= enMax * warnRatio);
  const arWarn = Boolean(arMax && value.ar.length >= arMax * warnRatio);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={enId}>
          {label}
          {requiredEn ? <span aria-hidden="true"> *</span> : null}
          {requiredEn ? <span className="sr-only"> ({t("adminRequired")})</span> : null}
        </Label>
        {enMissing ? (
          <span className="text-xs text-amber-600">{t("adminBilingualArMissing")}</span>
        ) : null}
      </div>
      <Tabs value={tab} onValueChange={(v) => setTab(v as "en" | "ar")}>
        <TabsList>
          <TabsTrigger value="en" disabled={disabled}>
            EN
          </TabsTrigger>
          <TabsTrigger value="ar" disabled={disabled}>
            AR
          </TabsTrigger>
        </TabsList>
        <TabsContent value="en" className="mt-2">
          <Textarea
            id={enId}
            dir={enDir}
            rows={rows}
            value={value.en}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={enErr ? true : undefined}
            aria-describedby={
              [enErr ? enErrorId : undefined, counter && enMax ? enCounterId : undefined]
                .filter(Boolean)
                .join(" ") || undefined
            }
            onChange={(e) => onChange({ ...value, en: e.target.value })}
          />
          {enErr ? (
            <p id={enErrorId} role="alert" className="mt-1 text-xs text-destructive">
              {enErr}
            </p>
          ) : null}
          {counter && enMax ? (
            <p
              id={enCounterId}
              className={cn("mt-1 text-xs", enWarn ? "text-amber-600" : "text-muted-foreground")}
              dir="ltr"
            >
              {value.en.length}/{enMax}
            </p>
          ) : null}
        </TabsContent>
        <TabsContent value="ar" className="mt-2">
          <Textarea
            id={arId}
            dir={arDir}
            lang="ar"
            rows={rows}
            value={value.ar}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={arErr ? true : undefined}
            aria-describedby={
              [arErr ? arErrorId : undefined, counter && arMax ? arCounterId : undefined]
                .filter(Boolean)
                .join(" ") || undefined
            }
            onChange={(e) => onChange({ ...value, ar: e.target.value })}
          />
          {arErr ? (
            <p id={arErrorId} role="alert" className="mt-1 text-xs text-destructive">
              {arErr}
            </p>
          ) : null}
          {counter && arMax ? (
            <p
              id={arCounterId}
              className={cn("mt-1 text-xs", arWarn ? "text-amber-600" : "text-muted-foreground")}
              dir="ltr"
            >
              {value.ar.length}/{arMax}
            </p>
          ) : null}
        </TabsContent>
      </Tabs>
      {inactive ? <span className="sr-only">{t("adminSaveBarReadOnly")}</span> : null}
    </div>
  );
}
