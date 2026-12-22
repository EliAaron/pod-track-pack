import type { DOMAttributes, KeyboardEvent, PointerEvent } from "react";
import { formatSpeed } from "@/format/formats";

const WIDTH_PIXELS = 120;
const HEIGHT_PIXELS = 28;
/** Room above and below the line, so its 2-pixel stroke is never cut off. */
const MARGIN_PIXELS = 2;

/** Props of `TrafficSparkline`. */
interface TrafficSparklineProps {
  /** The bytes fetched in each second, the oldest first. */
  bytesBySecond: readonly number[];
  /** The second pointed at (its index), shown by a line across the graph; null for none. */
  pointedIndex: number | null;
  /** Called as the pointer or the arrow keys move from second to second, and with null as they leave. */
  onPointedIndexChange: (index: number | null) => void;
}

/**
 * A small graph of how much was fetched in each second, its highest second at the top: a line with a
 * soft fill under it, which moves smoothly as the seconds go by. Pointing at it (or focusing it and using
 * the arrow keys) picks a second.
 */
export function TrafficSparkline({
  bytesBySecond,
  pointedIndex,
  onPointedIndexChange,
}: TrafficSparklineProps) {
  const points = placePoints(bytesBySecond);
  const pointedPoint = pointedIndex === null ? undefined : points[pointedIndex];
  return (
    <svg
      role="img"
      aria-label={describeTraffic(bytesBySecond)}
      tabIndex={0}
      width={WIDTH_PIXELS}
      height={HEIGHT_PIXELS}
      viewBox={`0 0 ${WIDTH_PIXELS} ${HEIGHT_PIXELS}`}
      className="shrink-0 overflow-visible rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-300/50"
      {...createPointingHandlers(points.length, pointedIndex, onPointedIndexChange)}
    >
      <line
        x1={0}
        y1={HEIGHT_PIXELS - 0.5}
        x2={WIDTH_PIXELS}
        y2={HEIGHT_PIXELS - 0.5}
        className="stroke-white/10"
        strokeWidth={1}
      />
      {points.length > 1 && <TrafficLine points={points} />}
      {pointedPoint && <PointedSecondMark point={pointedPoint} />}
    </svg>
  );
}

/** Where one second sits in the graph, in pixels. */
interface GraphPoint {
  x: number;
  y: number;
}

/** Places the seconds across the graph's width, their bytes up its height (the highest at the top). */
function placePoints(bytesBySecond: readonly number[]): GraphPoint[] {
  const highestBytes = Math.max(1, ...bytesBySecond);
  const stepPixels = WIDTH_PIXELS / Math.max(1, bytesBySecond.length - 1);
  const drawnHeightPixels = HEIGHT_PIXELS - 2 * MARGIN_PIXELS;
  return bytesBySecond.map((bytes, index) => ({
    x: index * stepPixels,
    y: HEIGHT_PIXELS - MARGIN_PIXELS - (bytes / highestBytes) * drawnHeightPixels,
  }));
}

/**
 * What picks a second: the pointer moving over the graph, and the arrow keys while it has the focus
 * (from the latest second); leaving it picks none.
 */
function createPointingHandlers(
  pointCount: number,
  pointedIndex: number | null,
  onPointedIndexChange: (index: number | null) => void,
): DOMAttributes<SVGSVGElement> {
  const lastIndex = pointCount - 1;
  return {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      onPointedIndexChange(findNearestIndex((event.clientX - box.left) / box.width, pointCount));
    },
    onPointerLeave: () => onPointedIndexChange(null),
    onFocus: () => onPointedIndexChange(lastIndex >= 0 ? lastIndex : null),
    onBlur: () => onPointedIndexChange(null),
    onKeyDown: (event: KeyboardEvent<SVGSVGElement>) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (step !== undefined && lastIndex >= 0) {
        event.preventDefault();
        onPointedIndexChange(Math.min(lastIndex, Math.max(0, (pointedIndex ?? lastIndex) + step)));
      }
    },
  };
}

/** Returns the index of the second nearest to a place across the graph (0 at its left, 1 at its right). */
function findNearestIndex(placeFraction: number, pointCount: number): number | null {
  if (pointCount === 0) {
    return null;
  }
  const index = Math.round(placeFraction * (pointCount - 1));
  return Math.min(pointCount - 1, Math.max(0, index));
}

/** The line through the seconds, with a soft fill under it; both move smoothly to new seconds. */
function TrafficLine({ points }: { points: readonly GraphPoint[] }) {
  const linePath = writeLinePath(points);
  const lastX = points.at(-1)?.x ?? 0;
  return (
    <>
      <path
        d={`${linePath} L${lastX.toFixed(1)},${HEIGHT_PIXELS} L0,${HEIGHT_PIXELS} Z`}
        className="fill-sky-500/20 transition-[d] duration-standard"
      />
      <path
        d={linePath}
        className="fill-none stroke-sky-500 transition-[d] duration-standard"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  );
}

function writeLinePath(points: readonly GraphPoint[]): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ");
}

/** A thin line down the graph at the second pointed at, and a dot on the line there. */
function PointedSecondMark({ point }: { point: GraphPoint }) {
  return (
    <>
      <line
        x1={point.x}
        y1={0}
        x2={point.x}
        y2={HEIGHT_PIXELS}
        className="stroke-white/40"
        strokeWidth={1}
      />
      <circle
        cx={point.x}
        cy={point.y}
        r={3}
        className="fill-sky-500 stroke-(--app-dark)"
        strokeWidth={2}
      />
    </>
  );
}

/** The graph in words, for screen readers. */
function describeTraffic(bytesBySecond: readonly number[]): string {
  const highestBytes = Math.max(0, ...bytesBySecond);
  return highestBytes === 0
    ? "Nothing was downloaded in the last minute."
    : `Download speed over the last minute, at most ${formatSpeed(highestBytes)}.`;
}
