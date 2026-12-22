import { useMemo } from "react";
import { getChannelTagName, type Channel } from "@shared/channels/channel";
import { useChannelOverviews } from "@/channels/channels-status";

/**
 * Returns a way to find the channel an album in the MP3 library belongs to: the one whose album name (the tag
 * its episodes get) it carries, letter case aside. Undefined for an album of no channel.
 */
export function useAlbumChannels(): (albumName: string) => Channel | undefined {
  const overviews = useChannelOverviews();
  return useMemo(() => {
    const channelsByAlbumKey = new Map<string, Channel>();
    for (const { channel } of overviews) {
      const key = toAlbumKey(getChannelTagName(channel));
      if (!channelsByAlbumKey.has(key)) {
        channelsByAlbumKey.set(key, channel);
      }
    }
    return (albumName: string) => channelsByAlbumKey.get(toAlbumKey(albumName));
  }, [overviews]);
}

function toAlbumKey(albumName: string): string {
  return albumName.normalize("NFC").trim().toLowerCase();
}
