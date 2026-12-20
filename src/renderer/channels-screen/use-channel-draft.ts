import { useMemo, useState } from "react";
import type { Channel, Source } from "@shared/channels/channel";

/** A channel being edited, with the ways the editor changes it; nothing is saved until the user says so. */
export interface ChannelDraft {
  channel: Channel;
  changeChannel: (changes: Partial<Channel>) => void;
  /** Adds a source at the end of the channel's order; a channel without a name takes the source's. */
  addSource: (source: Source) => void;
  changeSource: (sourceId: string, changes: Partial<Source>) => void;
  /** Moves a source one place up (-1) or down (1) in the channel's order. */
  moveSource: (sourceId: string, offset: -1 | 1) => void;
  removeSource: (sourceId: string) => void;
}

/** Keeps a channel while it is edited, starting from the given one. */
export function useChannelDraft(initialChannel: Channel): ChannelDraft {
  const [channel, setChannel] = useState(initialChannel);
  const changes = useMemo(() => {
    const changeSources = (change: (sources: Source[]) => Source[]) =>
      setChannel((current) => ({ ...current, sources: change(current.sources) }));
    return {
      changeChannel: (channelChanges: Partial<Channel>) =>
        setChannel((current) => ({ ...current, ...channelChanges })),
      addSource: (source: Source) =>
        setChannel((current) => ({
          ...current,
          name: current.name.trim() === "" ? source.name : current.name,
          sources: [...current.sources, source],
        })),
      changeSource: (sourceId: string, sourceChanges: Partial<Source>) =>
        changeSources((sources) =>
          sources.map((source) =>
            source.id === sourceId ? { ...source, ...sourceChanges } : source,
          ),
        ),
      moveSource: (sourceId: string, offset: -1 | 1) =>
        changeSources((sources) => moveEntry(sources, sourceId, offset)),
      removeSource: (sourceId: string) =>
        changeSources((sources) => sources.filter((source) => source.id !== sourceId)),
    };
  }, []);
  return { channel, ...changes };
}

/** Returns the list with one entry moved by the offset; unchanged when that would take it off the list. */
function moveEntry<TEntry extends { id: string }>(
  entries: readonly TEntry[],
  entryId: string,
  offset: number,
): TEntry[] {
  const fromIndex = entries.findIndex((entry) => entry.id === entryId);
  const toIndex = fromIndex + offset;
  const movedEntry = entries[fromIndex];
  if (movedEntry === undefined || toIndex < 0 || toIndex >= entries.length) {
    return [...entries];
  }
  const otherEntries = entries.filter((entry) => entry.id !== entryId);
  return [...otherEntries.slice(0, toIndex), movedEntry, ...otherEntries.slice(toIndex)];
}
