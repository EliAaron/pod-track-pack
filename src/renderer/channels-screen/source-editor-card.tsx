import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import type { Channel, Source } from "@shared/channels/channel";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";
import { CoverPicture } from "@/components/cover-picture";
import { RowRemoveButton } from "@/components/data-table/row-action-buttons";
import { IconButton } from "@/components/icon-button";
import { SourceFilterEditor } from "./source-filter-editor";
import { describeTitleFilter } from "./title-filter-summary";

/** Props of `SourceEditorCard`. */
interface SourceEditorCardProps {
  /** The source as it is being edited. */
  source: Source;
  /** The channel as it is being edited. */
  channel: Channel;
  /** The episodes the source's preview gave, when it was only just added. */
  previewedEpisodes: readonly ListedEpisode[] | undefined;
  /** True while the source's filters show under its row. */
  isOpen: boolean;
  onToggleOpen: () => void;
  onChange: (changes: Partial<Source>) => void;
  /** Moves the source one place up (-1) or down (1) in the channel's order. */
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}

/**
 * One source of the channel being edited: its place in the order, picture, name, kind, and filters in a
 * few words, with buttons to show its filters, move it up or down, and remove it.
 */
export function SourceEditorCard(props: SourceEditorCardProps) {
  const { source, channel, previewedEpisodes, isOpen, onChange } = props;
  return (
    <li className="overflow-hidden rounded-lg border border-white/10 bg-white/5">
      <SourceRow {...props} />
      {isOpen && (
        <SourceFilterEditor
          source={source}
          channel={channel}
          previewedEpisodes={previewedEpisodes}
          onChange={onChange}
        />
      )}
    </li>
  );
}

/** The source's row: what it is at the left, its buttons at the right. */
function SourceRow({
  source,
  channel,
  isOpen,
  onToggleOpen,
  onMove,
  onRemove,
}: SourceEditorCardProps) {
  const placeIndex = channel.sources.findIndex((candidate) => candidate.id === source.id);
  return (
    <div className="flex items-center gap-3 p-2">
      <span className="w-4 shrink-0 text-center text-xs text-muted-foreground tabular-nums">
        {placeIndex + 1}
      </span>
      <CoverPicture pictureUrl={source.pictureUrl} className="size-9 rounded-md" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span dir="auto" className="truncate">
          {source.name}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {SOURCE_KINDS[source.kindId].label}, {describeTitleFilter(source.titleFilter)}
        </span>
      </span>
      <IconButton
        label={isOpen ? "Hide this source's filters" : "Show this source's filters"}
        isPressed={isOpen}
        onClick={onToggleOpen}
      >
        <SlidersHorizontal />
      </IconButton>
      <IconButton label="Move up" isDisabled={placeIndex === 0} onClick={() => onMove(-1)}>
        <ArrowUp />
      </IconButton>
      <IconButton
        label="Move down"
        isDisabled={placeIndex === channel.sources.length - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown />
      </IconButton>
      <RowRemoveButton
        label="Remove this source"
        confirmationText="Click again to remove this source"
        onConfirm={onRemove}
      />
    </div>
  );
}
