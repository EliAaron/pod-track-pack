import { useCallback, useState } from "react";

/** Which albums of the Player screen's list are collapsed (their files hidden), with a way to change it. */
interface CollapsedAlbums {
  /** The names of the collapsed albums. */
  collapsedNames: ReadonlySet<string>;
  /** Collapses an open album, or opens a collapsed one. */
  toggleAlbum: (albumName: string) => void;
}

/** Keeps which albums are collapsed while the screen shows; every album starts open. */
export function useCollapsedAlbums(): CollapsedAlbums {
  const [collapsedNames, setCollapsedNames] = useState<ReadonlySet<string>>(() => new Set());
  const toggleAlbum = useCallback((albumName: string) => {
    setCollapsedNames((names) => {
      const changedNames = new Set(names);
      if (!changedNames.delete(albumName)) {
        changedNames.add(albumName);
      }
      return changedNames;
    });
  }, []);
  return { collapsedNames, toggleAlbum };
}
