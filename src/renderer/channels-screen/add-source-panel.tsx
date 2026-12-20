import type { Source } from "@shared/channels/channel";
import type { SourcePreview } from "@shared/channels/channels-ipc";
import { LinkLookupBox } from "@/components/link-lookup-box";
import { useLinkLookup } from "@/hooks/use-link-lookup";
import { previewSource } from "@/platform/channels";
import { FoundSourceCard } from "./found-source-card";

/** Props of `AddSourcePanel`. */
interface AddSourcePanelProps {
  /** The sources the channel has already (none is added twice). */
  existingSources: readonly Source[];
  /** Adds the found source to the channel. */
  onAdd: (preview: SourcePreview) => void;
}

/**
 * Where a source is added: a box for its link and a Find button; the source that the link leads to then
 * shows with its name, picture, and latest episodes, to be added once it is seen to be the right one.
 */
export function AddSourcePanel({ existingSources, onAdd }: AddSourcePanelProps) {
  const lookup = useLinkLookup(previewSource);
  const foundPreview = lookup.state.step === "found" ? lookup.state.found : null;

  return (
    <div className="flex flex-col gap-2">
      <LinkLookupBox
        lookup={lookup}
        label="The link of a source to add"
        placeholder="Paste a link: a YouTube channel, a show on Apple Podcasts or Podcast Addict, or a podcast feed"
      />
      {foundPreview && (
        <FoundSourceCard
          preview={foundPreview}
          isOnChannelAlready={existingSources.some((source) =>
            isSameSource(source, foundPreview.source),
          )}
          onAdd={() => {
            onAdd(foundPreview);
            lookup.reset();
          }}
        />
      )}
    </div>
  );
}

/** True when two sources are the same place: one kind and one link. */
function isSameSource(first: Source, second: Source): boolean {
  return first.kindId === second.kindId && first.link === second.link;
}
