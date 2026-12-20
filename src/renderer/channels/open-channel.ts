import { create } from "zustand";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";

/** Which channel's page the Channels screen shows; null while it shows the list of channels. */
const useOpenChannelStore = create<{ openChannelId: string | null }>(() => ({
  openChannelId: null,
}));

/** Returns the id of the channel whose page shows; null while the list of channels shows. */
export function useOpenChannelId(): string | null {
  return useOpenChannelStore((state) => state.openChannelId);
}

/** Shows a channel's page, from anywhere: the Channels screen comes to the front with it. */
export function openChannelPage(channelId: string): void {
  useOpenChannelStore.setState({ openChannelId: channelId });
  showMainWindowScreen("channels");
}

/** Goes back from a channel's page to the list of channels. */
export function closeChannelPage(): void {
  useOpenChannelStore.setState({ openChannelId: null });
}
