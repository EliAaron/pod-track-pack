/** The file of any type that a pasted link leads to, as the Single link screen shows it. */
export interface LinkedFile {
  /** The link, in its tidy form. */
  link: string;
  /** The key its download is known by (in the place of an episode's key). */
  key: string;
  /** The name it is saved with, its extension included. */
  name: string;
  /** What it is by its extension, e.g. "ZIP"; null when it has none. */
  typeLabel: string | null;
  /** Null when its server doesn't say. */
  sizeBytes: number | null;
}
