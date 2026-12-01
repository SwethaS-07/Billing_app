import type { CSSProperties } from "react";
import type { ImageAsset } from "@/lib/types";

/** Crops around the focal point chosen in the admin media library (CSS object-position). */
export const focal = (img?: Pick<ImageAsset, "focal"> | null): CSSProperties | undefined =>
  img?.focal && img.focal !== "50% 50%" ? { objectPosition: img.focal } : undefined;
