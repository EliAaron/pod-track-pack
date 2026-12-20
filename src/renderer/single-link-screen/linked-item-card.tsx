import { useState } from "react";
import { Headphones, Video } from "lucide-react";
import type { LinkedItem } from "@shared/single-link/linked-item";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";
import { CoverPicture } from "@/components/cover-picture";
import { SegmentedChoice } from "@/components/segmented-choice";
import { formatDate, formatLength } from "@/format/formats";
import type { SettingOption } from "@/settings/setting-options";
import { SoundDownloadPanel } from "./sound-download-panel";
import { VideoDownloadPanel } from "./video-download-panel";

/** What a linked item is saved as. */
type SavedForm = "sound" | "video";

const SAVED_FORM_OPTIONS: readonly SettingOption<SavedForm>[] = [
  { value: "sound", label: "Sound, for the player", icon: Headphones },
  { value: "video", label: "Video, on the computer", icon: Video },
];

/** Props of `LinkedItemCard`. */
interface LinkedItemCardProps {
  item: LinkedItem;
}

/**
 * The one episode or video a pasted link is of: its picture, title, its show's name, date and length,
 * then how to save it. An item that has video is saved as sound or as a video, by choice.
 */
export function LinkedItemCard({ item }: LinkedItemCardProps) {
  const [savedForm, setSavedForm] = useState<SavedForm>("sound");
  const hasVideo = item.videoQualities.length > 0;
  return (
    <div className="flex max-w-2xl animate-in flex-col gap-4 rounded-lg border border-white/10 bg-white/5 p-4 text-sm duration-standard fade-in">
      <div className="flex items-center gap-4">
        <CoverPicture pictureUrl={item.pictureUrl} className="size-20 rounded-lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <span dir="auto" className="font-medium">
            {item.title}
          </span>
          <span className="text-muted-foreground">
            {item.sourceName !== "" && (
              <>
                <bdi>{item.sourceName}</bdi>
                {", "}
              </>
            )}
            {describeFacts(item)}
          </span>
        </div>
      </div>
      {hasVideo && (
        <div className="flex">
          <SegmentedChoice
            label="Save as"
            value={savedForm}
            options={SAVED_FORM_OPTIONS}
            onChange={setSavedForm}
          />
        </div>
      )}
      {hasVideo && savedForm === "video" ? (
        <VideoDownloadPanel item={item} />
      ) : (
        <SoundDownloadPanel item={item} />
      )}
    </div>
  );
}

/** Writes what is known of an item after its show's name, e.g. "YouTube, 19.12.2026, 1:07:12". */
function describeFacts(item: LinkedItem): string {
  return [
    SOURCE_KINDS[item.kindId].label,
    item.publishedAt === null ? null : formatDate(item.publishedAt),
    item.lengthSeconds === null ? "length unknown" : formatLength(item.lengthSeconds),
  ]
    .filter((part) => part !== null)
    .join(", ");
}
