import { LinkLookupBox } from "@/components/link-lookup-box";
import { ScreenPage } from "@/components/screen-page";
import { useLinkLookup } from "@/hooks/use-link-lookup";
import { describeLink } from "@/platform/single-link";
import { LinkedItemCard } from "./linked-item-card";

/**
 * The Single link screen: downloads one episode or video from its pasted link, without adding a source.
 * The item shows with its title, length, and estimated size; the user chooses its album, or (for a
 * video) to save the video itself.
 */
export function SingleLinkScreen() {
  const lookup = useLinkLookup(describeLink);
  return (
    <ScreenPage
      title="Single link"
      subtitle="Download one episode or video without adding a channel"
      contentClassName="gap-4 overflow-y-auto pr-1"
    >
      <div className="max-w-2xl">
        <LinkLookupBox
          lookup={lookup}
          label="Episode or video link"
          placeholder="Paste a YouTube video, Apple Podcasts episode, or Podcast Addict episode link"
        />
      </div>
      {lookup.state.step === "found" && (
        // A newly found item starts afresh: its own album and choices
        <LinkedItemCard key={lookup.state.found.link} item={lookup.state.found} />
      )}
    </ScreenPage>
  );
}
