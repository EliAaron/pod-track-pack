import { useState, type DOMAttributes, type KeyboardEvent, type PointerEvent } from "react";
import {
  TRAFFIC_HISTORY_MILLISECONDS,
  type TrafficHistory,
} from "@shared/network-traffic/network-traffic-ipc";
import { formatSpeed } from "@/format/formats";
import { useIsWindowVisible } from "@/hooks/use-is-window-visible";
import { GRAPH_DELAY_MILLISECONDS, MovingTrafficCanvas } from "./moving-traffic-canvas";
import { chooseSpeedScale } from "./speed-scale";
import { TRAFFIC_COLORS } from "./traffic-graph-drawing";
import { readTrafficSample, type TrafficSample } from "./traffic-samples";
import { useTrafficHistory } from "./use-traffic-history";

const MILLISECONDS_PER_SECOND = 1000;
const HISTORY_SECONDS = TRAFFIC_HISTORY_MILLISECONDS / MILLISECONDS_PER_SECOND;

/** Props of `TrafficGraph`. */
interface TrafficGraphProps {
  /** Whether the graph's screen is shown: the traffic is followed only while it is. */
  isShown: boolean;
}

/**
 * The network traffic of the last two minutes: how fast the downloads and the whole computer receive
 * now, and a graph of both that moves on evenly. Pointing at the graph (or focusing it and using the
 * arrow keys) shows the speeds of that moment instead.
 */
export function TrafficGraph({ isShown }: TrafficGraphProps) {
  const isFollowed = useIsWindowVisible() && isShown;
  const history = useTrafficHistory(isFollowed);
  const [pointedSecondsAgo, setPointedSecondsAgo] = useState<number | null>(null);
  const scale = chooseSpeedScale([
    ...history.downloadsBytesPerSecond,
    ...history.totalBytesPerSecond,
  ]);

  return (
    <section
      aria-label="Network traffic"
      className="flex shrink-0 gap-4 rounded-lg border border-white/10 px-3 py-2"
    >
      <TrafficReadout
        sample={readShownSample(history, pointedSecondsAgo)}
        secondsAgo={pointedSecondsAgo}
      />
      <div className="flex min-w-0 flex-1 gap-2 text-[0.6875rem] leading-none text-muted-foreground">
        <span className="flex h-16 w-12 flex-col justify-between text-right whitespace-nowrap tabular-nums">
          <span>{scale.label}</span>
          <span>0</span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div
            role="img"
            aria-label={`Network traffic over the last two minutes, on a scale up to ${scale.label}`}
            tabIndex={0}
            className="relative h-16 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-300/50"
            {...createPointingHandlers(pointedSecondsAgo, setPointedSecondsAgo)}
          >
            <MovingTrafficCanvas
              history={history}
              topBytesPerSecond={scale.topBytesPerSecond}
              pointedAgoMilliseconds={
                pointedSecondsAgo === null ? null : pointedSecondsAgo * MILLISECONDS_PER_SECOND
              }
              isMoving={isFollowed}
            />
          </div>
          <span className="flex justify-between">
            <span>2 min ago</span>
            <span>Now</span>
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Returns the sample the readout shows: of the moment pointed at, or of the last whole second, so its
 * numbers change once a second, not with every sample.
 */
function readShownSample(
  history: TrafficHistory,
  pointedSecondsAgo: number | null,
): TrafficSample | undefined {
  const { latestAtMilliseconds } = history;
  const atMilliseconds =
    pointedSecondsAgo === null
      ? Math.floor(latestAtMilliseconds / MILLISECONDS_PER_SECOND) * MILLISECONDS_PER_SECOND
      : Date.now() - GRAPH_DELAY_MILLISECONDS - pointedSecondsAgo * MILLISECONDS_PER_SECOND;
  return readTrafficSample(history, atMilliseconds);
}

/**
 * What picks a moment: the pointer moving over the graph, and the arrow keys while it has the focus
 * (from the latest second); leaving it picks none.
 */
function createPointingHandlers(
  pointedSecondsAgo: number | null,
  onPointedSecondsAgoChange: (secondsAgo: number | null) => void,
): DOMAttributes<HTMLDivElement> {
  return {
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const placeFraction = (event.clientX - box.left) / box.width;
      onPointedSecondsAgoChange(limitSecondsAgo((1 - placeFraction) * HISTORY_SECONDS));
    },
    onPointerLeave: () => onPointedSecondsAgoChange(null),
    onBlur: () => onPointedSecondsAgoChange(null),
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      const step = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
      if (step !== undefined) {
        event.preventDefault();
        onPointedSecondsAgoChange(limitSecondsAgo((pointedSecondsAgo ?? 0) + step));
      }
    },
  };
}

function limitSecondsAgo(secondsAgo: number): number {
  return Math.min(HISTORY_SECONDS, Math.max(0, Math.round(secondsAgo)));
}

/** Props of `TrafficReadout`. */
interface TrafficReadoutProps {
  /** Undefined until the traffic was measured. */
  sample: TrafficSample | undefined;
  /** How long ago the shown moment was; null for now. */
  secondsAgo: number | null;
}

/** The speeds of one moment, each with its color in the graph: the graph's legend too. */
function TrafficReadout({ sample, secondsAgo }: TrafficReadoutProps) {
  return (
    <div className="flex w-40 shrink-0 flex-col justify-center gap-1 text-xs">
      <TrafficReadoutLine
        color={TRAFFIC_COLORS.downloads}
        label="Downloads"
        bytesPerSecond={sample?.downloadsBytesPerSecond ?? null}
      />
      <TrafficReadoutLine
        color={TRAFFIC_COLORS.total}
        label="Total"
        bytesPerSecond={sample?.totalBytesPerSecond ?? null}
      />
      <span className="text-muted-foreground tabular-nums">
        {secondsAgo === null ? "Incoming traffic" : `${secondsAgo} s ago`}
      </span>
    </div>
  );
}

/** Props of `TrafficReadoutLine`. */
interface TrafficReadoutLineProps {
  color: string;
  label: string;
  /** Null while not measured. */
  bytesPerSecond: number | null;
}

/** One of the graph's lines: its color, name, and speed. */
function TrafficReadoutLine({ color, label, bytesPerSecond }: TrafficReadoutLineProps) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto text-foreground tabular-nums">
        {bytesPerSecond === null ? "-" : formatSpeed(bytesPerSecond)}
      </span>
    </span>
  );
}
