import { useState } from "react";
import { AudioLines, FileMusic, Headphones, Library, Video } from "lucide-react";
import type { LinkedItem } from "@shared/single-link/linked-item";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { CoverPicture } from "@/components/cover-picture";
import { SegmentedChoice } from "@/components/segmented-choice";
import { formatDate, formatLength } from "@/format/formats";
import type { SettingOption } from "@/settings/setting-options";
import { Mp3FileDownloadPanel } from "./mp3-file-download-panel";
import { OriginalAudioDownloadPanel } from "./original-audio-download-panel";
import { SoundDownloadPanel } from "./sound-download-panel";
import { VideoDownloadPanel } from "./video-download-panel";

/** What a linked item is saved as. */
type SavedMedium = "audio" | "video";

/** How a linked item's audio is saved. */
type AudioWay = "mp3Library" | "mp3File" | "originalAudio";

const SAVED_MEDIUM_OPTIONS: readonly SettingOption<SavedMedium>[] = [
  { value: "audio", label: "Audio", icon: Headphones },
  { value: "video", label: "Video", icon: Video },
];

const AUDIO_WAY_OPTIONS: readonly SettingOption<AudioWay>[] = [
  { value: "mp3Library", label: "For MP3 library", icon: Library },
  { value: "mp3File", label: "MP3 file", icon: FileMusic },
  { value: "originalAudio", label: "Original audio", icon: AudioLines },
];

/** Props of `LinkedItemCard` and its parts. */
interface LinkedItemCardProps {
  item: LinkedItem;
}

/**
 * The one episode or video a pasted link is of: its picture, title, its show's name, date and length,
 * then how to save it. Its audio is saved for the MP3 library, as an MP3 file of its own with tags of
 * the user's, or as the source has it; an item that has video can be saved as a video file instead.
 */
export function LinkedItemCard({ item }: LinkedItemCardProps) {
  const [medium, setMedium] = useState<SavedMedium>("audio");
  const [audioWay, setAudioWay] = useState<AudioWay>("mp3Library");
  const hasVideo = item.videoQualities.length > 0;
  const isVideoSaved = hasVideo && medium === "video";
  const audioWayOptions = AUDIO_WAY_OPTIONS.filter(
    (option) => option.value !== "originalAudio" || item.audioFormats.length > 0,
  );
  const shownAudioWay = audioWayOptions.some((option) => option.value === audioWay)
    ? audioWay
    : "mp3Library";
  return (
    <div className="flex max-w-2xl animate-in flex-col gap-4 rounded-lg border border-white/10 bg-white/5 p-4 text-sm duration-standard fade-in">
      <LinkedItemHeader item={item} />
      <div className="flex flex-col items-start gap-2">
        {hasVideo && (
          <SegmentedChoice
            label="Save as"
            value={medium}
            options={SAVED_MEDIUM_OPTIONS}
            onChange={setMedium}
          />
        )}
        {!isVideoSaved && (
          <SegmentedChoice
            label="Audio format"
            value={shownAudioWay}
            options={audioWayOptions}
            onChange={setAudioWay}
            isCompact
          />
        )}
      </div>
      {isVideoSaved ? (
        <VideoDownloadPanel item={item} />
      ) : (
        <AudioDownloadPanel item={item} way={shownAudioWay} />
      )}
    </div>
  );
}

/** The item's picture, title, and what is known of it. */
function LinkedItemHeader({ item }: LinkedItemCardProps) {
  return (
    <div className="flex items-center gap-4">
      <CoverPicture pictureUrl={item.pictureUrl} className="size-20 rounded-lg" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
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
      <span className="self-start">
        <PageLinkButtons url={item.link} />
      </span>
    </div>
  );
}

/** The panel that saves the item's audio in the chosen way. */
function AudioDownloadPanel({ item, way }: LinkedItemCardProps & { way: AudioWay }) {
  switch (way) {
    case "mp3Library":
      return <SoundDownloadPanel item={item} />;
    case "mp3File":
      return <Mp3FileDownloadPanel item={item} />;
    case "originalAudio":
      return <OriginalAudioDownloadPanel item={item} />;
  }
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
