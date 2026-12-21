import { publicAr } from "./public-ar";
import { adminAr } from "./admin-ar";
import type { en } from "./resources-en";

export const ar: Record<keyof typeof en, string> = { ...publicAr, ...adminAr };
