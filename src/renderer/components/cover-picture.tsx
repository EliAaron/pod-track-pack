import { useState } from "react";
import { Podcast } from "lucide-react";
import { cn } from "cn";
import { createPictureAddress } from "@shared/pictures/picture-address";

/** Props of `CoverPicture`. */
interface CoverPictureProps {
  /** The picture's web address; null when there is none. */
  pictureUrl: string | null;
  /** Its size and rounding, e.g. "size-12 rounded-md". */
  className?: string;
}

/**
 * The square picture of a show or channel, fading in once it has loaded. A quiet icon stands in while
 * there is none, it is still loading, or it can't be shown.
 */
export function CoverPicture({ pictureUrl, className }: CoverPictureProps) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const hasPicture = pictureUrl !== null && failedUrl !== pictureUrl;

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden bg-white/5",
        className,
      )}
    >
      <Podcast className="size-1/2 text-muted-foreground/40" />
      {hasPicture && (
        <img
          src={createPictureAddress(pictureUrl)}
          alt=""
          draggable={false}
          loading="lazy"
          onLoad={() => setLoadedUrl(pictureUrl)}
          onError={() => setFailedUrl(pictureUrl)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-standard",
            loadedUrl === pictureUrl ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </span>
  );
}
