import type { LinkTarget } from "@shared/single-link/link-target";
import { nameItemLinks } from "@shared/sources/link-names";
import { LinkLookupBox } from "@/components/link-lookup-box";
import { ScreenPage } from "@/components/screen-page";
import { useLinkLookup } from "@/hooks/use-link-lookup";
import { describeLink } from "@/platform/single-link";
import { LinkedFileCard } from "./linked-file-card";
import { LinkedItemCard } from "./linked-item-card";

/**
 * The Single link screen: downloads what one pasted link leads to, without adding a source. An episode or
 * video shows with its title, length, and estimated size, and the ways to save it; any other file with its
 * name, type, and size.
 */
export function SingleLinkScreen() {
  const lookup = useLinkLookup(describeLink);
  return (
    <ScreenPage
      title="Single link"
      subtitle="Download one episode, video, or file"
      contentClassName="gap-4 overflow-y-auto pr-1"
    >
      <div className="max-w-2xl">
        <LinkLookupBox
          lookup={lookup}
          label="Episode, video, or file link"
          placeholder={`Paste a link: ${nameItemLinks()}`}
        />
      </div>
      {lookup.state.step === "found" && <LinkTargetCard target={lookup.state.found} />}
    </ScreenPage>
  );
}

/** What a link leads to. Each link's card is a new one, with its own choices (e.g. the album). */
function LinkTargetCard({ target }: { target: LinkTarget }) {
  switch (target.kind) {
    case "item":
      return <LinkedItemCard key={target.item.link} item={target.item} />;
    case "file":
      return <LinkedFileCard key={target.file.link} file={target.file} />;
  }
}
