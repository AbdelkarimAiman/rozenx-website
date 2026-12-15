import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function MediaPicker({
  label,
  value,
  onChange,
  preview,
  disabled,
  readOnly,
  id,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  preview?: boolean;
  /** Disables the URL input (and the file input when present). */
  disabled?: boolean;
  readOnly?: boolean;
  /** Defaults to `label` for backward compatibility. */
  id?: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const fieldId = id ?? label;
  return (
    <div className="space-y-2">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input
        id={fieldId}
        dir="ltr"
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
      />
      {value ? (
        <div className="flex items-center gap-3">
          <img src={value} alt="" className="size-16 rounded object-cover" />
          {preview ? (
            <img src={value} alt="" className="size-16 rounded object-cover opacity-50" />
          ) : null}
          <input
            ref={ref}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
            disabled={disabled || readOnly}
          />
        </div>
      ) : null}
    </div>
  );
}
