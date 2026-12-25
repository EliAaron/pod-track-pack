import type { LinkedFile } from "@shared/single-link/linked-file";
import { useLatestDownload } from "@/downloads/downloads-status";
import { OWN_FILE_ICONS } from "@/downloads/own-file-icons";
import { useAppFolders } from "@/folders/app-folders";
import { formatSize } from "@/format/formats";
import { downloadLinkedFile } from "@/platform/single-link";
import { DownloadButtonRow } from "./download-button-row";
import { LinkCard } from "./link-card";
import { QueueRequestNote } from "./queue-request-note";
import { useQueueRequest } from "./use-queue-request";

/** Props of `LinkedFileCard`. */
interface LinkedFileCardProps {
  file: LinkedFile;
}

/**
 * The file of any type a pasted link leads to: its name, type, and size, where it is saved, the Download
 * button, and how the download goes.
 */
export function LinkedFileCard({ file }: LinkedFileCardProps) {
  const { state, ask } = useQueueRequest();
  const download = useLatestDownload({
    form: "linkedFile",
    episodeKey: file.key,
    channelId: null,
  });
  const filesFolderPath = useAppFolders()?.filesFolderPath;
  return (
    <LinkCard
      picture={<FilePicture />}
      title={file.name}
      titleDirection="ltr"
      facts={describeFacts(file)}
      link={file.link}
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">
          Saved to {filesFolderPath ?? "the files folder"}
        </p>
        <DownloadButtonRow
          label="Download file"
          isDisabled={state.step === "asking"}
          estimatedSizeBytes={null}
          onClick={() => ask(() => downloadLinkedFile(file.link))}
        />
        <QueueRequestNote state={state} download={download} />
      </div>
    </LinkCard>
  );
}

/** A file's icon, in the place and size of an episode's picture. */
function FilePicture() {
  const Icon = OWN_FILE_ICONS.linkedFile;
  return (
    <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-white/5">
      <Icon aria-hidden className="size-1/2 text-muted-foreground/40" />
    </span>
  );
}

/** Writes what is known of a file besides its name, e.g. "ZIP, 72.4 MB". */
function describeFacts({ typeLabel, sizeBytes }: LinkedFile): string {
  return [
    typeLabel ?? "Type unknown",
    sizeBytes === null ? "size unknown" : formatSize(sizeBytes),
  ].join(", ");
}
