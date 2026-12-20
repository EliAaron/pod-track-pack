import { findChannelPictureUrl, type Channel } from "@shared/channels/channel";
import { CoverPicture } from "@/components/cover-picture";

/** Props of `ChannelPicture`. */
interface ChannelPictureProps {
  /** The channel; undefined while it isn't known (the stand-in icon shows). */
  channel: Pick<Channel, "sources"> | undefined;
  /** Its size and rounding, e.g. "size-12 rounded-md". */
  className?: string;
}

/** A channel's picture: that of its first source that has one. */
export function ChannelPicture({ channel, className }: ChannelPictureProps) {
  return (
    <CoverPicture
      pictureUrl={channel ? findChannelPictureUrl(channel) : null}
      className={className}
    />
  );
}
