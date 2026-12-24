import { useState } from "react";
import { cn } from "cn";

/**
 * What a row's fill stands for: a file going out to the MP3 library (blue), one arriving in it (green), or
 * one being downloaded (grey).
 */
type RowFillTone = "outgoing" | "arriving" | "download";

/** What fills a row, and how far it is (0 to 1). */
export interface RowFilling {
  /** Tells one filling of the row apart from the next, e.g. the row key of the file being copied. */
  key: string;
  fraction: number;
}

/** The fill's color by its tone. */
const TONE_CLASSES: Record<RowFillTone, string> = {
  outgoing: "border-sky-300 bg-sky-400/45",
  arriving: "border-emerald-300 bg-emerald-400/45",
  download: "border-zinc-300 bg-zinc-400/45",
};

/** How long the glow at the fill's end takes: an outgoing row leaves meanwhile (see `FileListRow`). */
const GLOW_DURATION_CLASSES: Record<RowFillTone, string> = {
  outgoing: "duration-slow",
  arriving: "duration-automatic",
  download: "duration-automatic",
};

/** Props of `RowFill`. */
interface RowFillProps {
  tone: RowFillTone;
  /** What fills the row now; null while nothing does. */
  filling: RowFilling | null;
  /**
   * Tells whether a filling that is over ended well (the file was sent, the download finished): its fill
   * then ends with a glow; another's is taken back.
   */
  hasEndedWell: (fillingKey: string) => boolean;
}

/**
 * A soft tint behind a row's content that fills the row from the left as a file is copied or downloaded,
 * with a brighter line at its front. When that ended well, the whole fill glows for a moment and fades away
 * (to the soft green a row in the MP3 library keeps, see `FileListRow`); when it didn't, the fill is taken
 * back. Give the row `relative`; the fill isn't drawn while there is none.
 */
export function RowFill({ tone, filling, hasEndedWell }: RowFillProps) {
  const [lastFillingKey, setLastFillingKey] = useState<string | null>(null);
  if (filling && filling.key !== lastFillingKey) {
    // Kept from this drawing for later ones: React draws again at once, before showing anything
    setLastFillingKey(filling.key);
  }
  if (lastFillingKey === null) {
    return null;
  }
  const isEndingWell = filling === null && hasEndedWell(lastFillingKey);
  const isTakenBack = filling === null && !isEndingWell;
  const percent = filling
    ? Math.min(1, Math.max(0, filling.fraction)) * 100
    : isEndingWell
      ? 100
      : 0;
  const forgetFill = () => {
    if (filling === null) {
      setLastFillingKey(null);
    }
  };
  return (
    <span
      aria-hidden
      onAnimationEnd={forgetFill}
      onTransitionEnd={isTakenBack ? forgetFill : undefined}
      className={cn(
        "pointer-events-none absolute inset-y-0 left-0 border-r-2 transition-[width,opacity] ease-linear",
        TONE_CLASSES[tone],
        // How far it is comes a few times a second: the fill moves evenly from one to the next
        filling && "opacity-45 duration-standard",
        isEndingWell && ["animate-row-fill-glow", GLOW_DURATION_CLASSES[tone]],
        isTakenBack && "opacity-0 duration-standard",
      )}
      style={{ width: `${percent}%` }}
    />
  );
}
