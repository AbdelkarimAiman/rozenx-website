import { z } from "zod";

/**
 * Client-side mirror of GAP-W3-01 (site_settings link fields) and
 * GAP-W3-02 (nav_links href) DB triggers/constraints.
 * Allowed: empty string, single-slash root-relative path (/x), or https:// URL.
 * Rejects: javascript:, data:, http://, protocol-relative //evil, whitespace/backslash smuggling.
 */
export function isSafeHref(value: string): boolean {
  if (value === "") return true;
  if (/[\s\\]/.test(value)) return false;
  if (/^(javascript|data|vbscript|file):/i.test(value)) return false;
  if (value.startsWith("//")) return false;
  if (value.startsWith("/")) return true;
  if (value.startsWith("https://")) {
    try {
      const u = new URL(value);
      return u.protocol === "https:" && u.hostname.length > 0;
    } catch {
      return false;
    }
  }
  return false;
}

export const safeHrefSchema = z
  .string()
  .refine((v) => isSafeHref(v), { message: "URL must be a path (/...) or https:// URL" });

export const safeUrlSchema = z
  .union([z.literal(""), safeHrefSchema])
  .refine((v) => v === "" || isSafeHref(v), { message: "Invalid URL" });
