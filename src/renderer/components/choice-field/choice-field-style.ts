// The look of everything that opens a choice: the drop-down lists (`SelectTrigger`) and the choice
// fields (`ChoiceField`) share these classes, so they look and behave the same.

/**
 * The field's frame: a softly filled box with a thin edge, both brighter under the mouse and while its
 * choice is open (`aria-expanded`, set by the list or panel it opens), with the keyboard focus ring; dimmed
 * while unavailable. `group/choice-field` lets the chevron inside follow the field's state.
 */
export const CHOICE_FIELD_FRAME_CLASS_NAME =
  "group/choice-field rounded-md border border-input bg-input/30 shadow-xs transition-[color,background-color,border-color,box-shadow] duration-quick outline-none enabled:hover:border-white/25 enabled:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:border-white/25 aria-expanded:bg-input/50 disabled:opacity-50";

/** The chevron at the field's end: dim at rest, bright under the mouse and while the choice is open. */
export const CHOICE_FIELD_CHEVRON_CLASS_NAME =
  "pointer-events-none size-4 shrink-0 text-muted-foreground transition-[color,rotate] duration-quick group-hover/choice-field:text-foreground group-aria-expanded/choice-field:text-foreground";

/** Added to a downward chevron: it turns up while the list is open. */
export const CHOICE_FIELD_OPEN_LIST_CHEVRON_CLASS_NAME =
  "group-aria-expanded/choice-field:rotate-180";
