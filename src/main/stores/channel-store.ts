import { channelSchema, type Channel } from "@shared/channels/channel";
import { Listeners } from "../events/listeners";
import { JsonListFile } from "../storage/json-list-file";

/**
 * The user's channels: kept in memory, saved to their JSON file on every change, and announced to
 * whoever listens. The list's order is the order the channels show in.
 */
export class ChannelStore {
  private readonly file: JsonListFile<Channel>;
  private channels: Channel[];
  private readonly changeListeners = new Listeners();

  constructor(filePath: string) {
    this.file = new JsonListFile(filePath, "Channels", channelSchema);
    this.channels = this.file.load();
  }

  /** Calls the listener after every change of the channels. */
  readonly subscribe = this.changeListeners.subscribe;

  getChannels(): readonly Channel[] {
    return this.channels;
  }

  findChannel(channelId: string): Channel | undefined {
    return this.channels.find((channel) => channel.id === channelId);
  }

  /** Adds a channel, or replaces the one with the same id (keeping its place in the list). */
  saveChannel(channel: Channel): void {
    const isKnown = this.channels.some((existing) => existing.id === channel.id);
    this.replaceAll(
      isKnown
        ? this.channels.map((existing) => (existing.id === channel.id ? channel : existing))
        : [...this.channels, channel],
    );
  }

  removeChannel(channelId: string): void {
    this.replaceAll(this.channels.filter((channel) => channel.id !== channelId));
  }

  /** Replaces every channel (e.g. when a backup is brought back). */
  replaceAll(channels: readonly Channel[]): void {
    this.channels = [...channels];
    this.file.save(this.channels);
    this.changeListeners.notify();
  }
}
