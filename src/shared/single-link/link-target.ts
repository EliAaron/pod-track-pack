import type { LinkedFile } from "./linked-file";
import type { LinkedItem } from "./linked-item";

/** What a pasted link leads to: one episode or video of a kind of source, or a file of any type. */
export type LinkTarget = { kind: "item"; item: LinkedItem } | { kind: "file"; file: LinkedFile };
