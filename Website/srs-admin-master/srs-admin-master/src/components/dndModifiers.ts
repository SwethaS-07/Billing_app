import type { Modifier } from "@dnd-kit/core";

/** Lists only move up/down (avoids sideways jitter while dragging). */
export const restrictToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });
