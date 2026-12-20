import { useState } from "react";
import type { SourcePreview } from "@shared/channels/channels-ipc";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { AddSourcePanel } from "./add-source-panel";
import { SourceEditorCard } from "./source-editor-card";
import type { ChannelDraft } from "./use-channel-draft";

/** Props of `ChannelSourcesEditor`. */
interface ChannelSourcesEditorProps {
  draft: ChannelDraft;
}

/**
 * The sources of the channel being edited, in their order, each with its filters to show, and the place
 * where a new source is added by pasting its link.
 */
export function ChannelSourcesEditor({ draft }: ChannelSourcesEditorProps) {
  const { channel } = draft;
  const [openSourceId, setOpenSourceId] = useState<string | null>(null);
  const [previewedEpisodesBySourceId, setPreviewedEpisodesBySourceId] = useState<
    ReadonlyMap<string, readonly ListedEpisode[]>
  >(() => new Map());

  // A source just added shows its filters at once, with the episodes its preview gave
  const addPreviewedSource = ({ source, episodes }: SourcePreview) => {
    draft.addSource(source);
    setPreviewedEpisodesBySourceId((current) => new Map(current).set(source.id, episodes));
    setOpenSourceId(source.id);
  };

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs tracking-wider text-muted-foreground uppercase">Sources</h3>
      {channel.sources.length > 1 && (
        <p className="-mt-1.5 text-xs text-muted-foreground">
          An episode found on several sources shows once, and is downloaded from the first of them
          in this order.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {channel.sources.map((source) => (
          <SourceEditorCard
            key={source.id}
            source={source}
            channel={channel}
            previewedEpisodes={previewedEpisodesBySourceId.get(source.id)}
            isOpen={openSourceId === source.id}
            onToggleOpen={() => setOpenSourceId(openSourceId === source.id ? null : source.id)}
            onChange={(changes) => draft.changeSource(source.id, changes)}
            onMove={(offset) => draft.moveSource(source.id, offset)}
            onRemove={() => draft.removeSource(source.id)}
          />
        ))}
      </ul>
      <AddSourcePanel existingSources={channel.sources} onAdd={addPreviewedSource} />
    </section>
  );
}
