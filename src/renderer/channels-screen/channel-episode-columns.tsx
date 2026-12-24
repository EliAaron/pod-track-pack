import type { ColumnDef } from "@tanstack/react-table";
import type { ChannelEpisode } from "@shared/episodes/channel-episode";
import type { TableFitting } from "@/components/data-table/column-layout";
import {
  EpisodeDate,
  EpisodeLength,
  EpisodeSize,
  EpisodeSources,
  EpisodeState,
  LinkedEpisodeTitle,
} from "@/episodes/episode-cells";
import { HeaderTickBox, RowTickBox } from "./episode-tick-boxes";

/** The columns of a channel's episodes table. */
export const CHANNEL_EPISODE_COLUMNS: ColumnDef<ChannelEpisode>[] = [
  {
    id: "tick",
    header: () => <HeaderTickBox />,
    cell: ({ row }) => <RowTickBox episodeKey={row.original.key} />,
    size: 34,
    enableResizing: false,
  },
  {
    id: "title",
    header: "Title",
    cell: ({ row }) => (
      <LinkedEpisodeTitle title={row.original.title} pageUrl={row.original.pageUrl} />
    ),
    size: 260,
    minSize: 140,
  },
  {
    id: "date",
    header: "Date",
    cell: ({ row }) => (
      <EpisodeDate
        publishedAt={row.original.publishedAt}
        isApproximate={row.original.isPublishedAtApproximate}
      />
    ),
    size: 130,
  },
  {
    id: "length",
    header: "Length",
    cell: ({ row }) => <EpisodeLength lengthSeconds={row.original.lengthSeconds} />,
    size: 100,
  },
  {
    id: "size",
    header: "Size",
    cell: ({ row }) => <EpisodeSize sizeBytes={row.original.estimatedSizeBytes} />,
    size: 70,
  },
  {
    id: "state",
    header: "State",
    cell: ({ row }) => <EpisodeState episode={row.original} />,
    size: 184,
  },
  {
    id: "sources",
    header: "Sources",
    cell: ({ row }) => <EpisodeSources episode={row.original} />,
    size: 180,
  },
];

/** How the table fits its area: the tick box and the title stay in view, the sources narrow first. */
export const CHANNEL_EPISODES_FITTING: TableFitting = {
  pinnedColumnIds: ["tick", "title"],
  shrinkingColumns: [
    { columnId: "sources", minimumPixels: 90 },
    { columnId: "state", minimumPixels: 170 },
  ],
};
