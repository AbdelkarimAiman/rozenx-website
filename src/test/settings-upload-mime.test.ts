// Phase 3.5 (REBEL blocker 4 / FM-W3-07): brand-asset MIME gate unit tests.
// The supabase client is mocked (no network, no live DB -- enforcement cells stay
// NOT CLAIMED); these assert only the pure client-side gate behaviour.
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  upload: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: h.upload,
        getPublicUrl: () => ({ data: { publicUrl: "https://example.com/media/x.png" } }),
      }),
    },
  },
}));

import {
  BRAND_ASSET_MIME_TYPES,
  isAllowedBrandAssetMime,
  uploadBrandAsset,
} from "@/services/admin/settings.service";

describe("brand-asset MIME allowlist (unit)", () => {
  it("allows exactly the raster image types", () => {
    expect([...BRAND_ASSET_MIME_TYPES].sort()).toEqual(
      ["image/avif", "image/gif", "image/jpeg", "image/png", "image/webp"].sort(),
    );
    for (const mime of BRAND_ASSET_MIME_TYPES) expect(isAllowedBrandAssetMime(mime)).toBe(true);
  });

  it("rejects SVG and other non-raster types", () => {
    for (const mime of [
      "image/svg+xml",
      "text/html",
      "application/pdf",
      "image/svg",
      "",
      "IMAGE/PNG",
    ]) {
      expect(isAllowedBrandAssetMime(mime), mime).toBe(false);
    }
  });

  it("uploadBrandAsset rejects an SVG before any storage upload", async () => {
    const svg = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
    await expect(uploadBrandAsset(svg, "brand")).rejects.toThrow(/Unsupported brand asset type/);
    expect(h.upload).not.toHaveBeenCalled();
  });

  it("uploadBrandAsset uploads an allowed PNG and returns its public URL", async () => {
    const png = new File(["bytes"], "logo.png", { type: "image/png" });
    await expect(uploadBrandAsset(png, "brand")).resolves.toContain("example.com/media/");
    expect(h.upload).toHaveBeenCalledTimes(1);
  });
});
