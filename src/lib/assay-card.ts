/** Client-safe assay card types. Overlay copy only; no prices. */

import type { AssayLiveStatus, AssayOverlay } from "./assay-records";

export type AssayCardView = {
  sku: string;
  status: AssayLiveStatus;
  paused: boolean;
  pillClosed: string;
  pillOpen: string;
  overlay: AssayOverlay;
  stamp: string;
  assayPath: string;
  ctaPaused: string;
};
