import {
  TRAFFIC_HISTORY_MILLISECONDS,
  TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS,
  type TrafficHistory,
} from "@shared/network-traffic/network-traffic-ipc";
import { APP_DARK_COLOR } from "@shared/styles/app-colors";
import { readTrafficSample } from "./traffic-samples";

/** The colors of the graph's two series: the computer's gray stays behind the downloads' blue. */
export const TRAFFIC_COLORS = { downloads: "#338ced", total: "#8f8f8f" } as const;

const GRID_COLOR = "rgb(255 255 255 / 10%)";
const POINTED_LINE_COLOR = "rgb(255 255 255 / 40%)";
const LINE_WIDTH_PIXELS = 1;
const DOT_EDGE_WIDTH_PIXELS = 2;

/** How strong the fill under the downloads' line is at the graph's top; it fades out to the baseline. */
const FILL_TOP_OPACITY = 0.55;
const POINTED_DOT_RADIUS_PIXELS = 4;

/** Room above and below the lines, so neither they nor a dot on them is cut off. */
const MARGIN_PIXELS = 5;

/** What a picture of the graph shows. */
interface TrafficPicture {
  history: TrafficHistory;
  /** The moment at the graph's right edge (milliseconds since 1970). */
  rightEdgeAtMilliseconds: number;
  /** The speed at the graph's top. */
  topBytesPerSecond: number;
  /** The moment pointed at; null for none. */
  pointedAtMilliseconds: number | null;
}

/** Where the graph's moments and speeds are drawn, in pixels. */
interface GraphPlacement {
  widthPixels: number;
  baselineY: number;
  placeTime: (atMilliseconds: number) => number;
  placeSpeed: (bytesPerSecond: number) => number;
}

/** A place on the graph. */
interface GraphPoint {
  x: number;
  y: number;
}

/**
 * Draws the graph of the network traffic: the computer's as a thin gray line, and before it the
 * downloads' as a blue one with a soft fill under it, both on one scale; and what is pointed at, a line
 * down the graph with a dot on each.
 */
export function drawTrafficGraph(
  context: CanvasRenderingContext2D,
  size: { widthPixels: number; heightPixels: number },
  picture: TrafficPicture,
): void {
  const placement = createPlacement(size, picture);
  const { history } = picture;
  context.clearRect(0, 0, size.widthPixels, size.heightPixels);
  drawGridLine(context, placement, MARGIN_PIXELS);
  drawGridLine(context, placement, (MARGIN_PIXELS + placement.baselineY) / 2);
  for (const points of placeMeasuredStretches(placement, history, history.totalBytesPerSecond)) {
    strokeLine(context, points, TRAFFIC_COLORS.total);
  }
  for (const points of placeMeasuredStretches(
    placement,
    history,
    history.downloadsBytesPerSecond,
  )) {
    fillUnderLine(context, points, placement.baselineY, TRAFFIC_COLORS.downloads);
    strokeLine(context, points, TRAFFIC_COLORS.downloads);
  }
  drawGridLine(context, placement, placement.baselineY);
  if (picture.pointedAtMilliseconds !== null) {
    drawPointedMoment(context, placement, history, picture.pointedAtMilliseconds);
  }
}

function createPlacement(
  { widthPixels, heightPixels }: { widthPixels: number; heightPixels: number },
  { rightEdgeAtMilliseconds, topBytesPerSecond }: TrafficPicture,
): GraphPlacement {
  const baselineY = heightPixels - MARGIN_PIXELS;
  const drawnHeightPixels = baselineY - MARGIN_PIXELS;
  return {
    widthPixels,
    baselineY,
    placeTime: (atMilliseconds) =>
      widthPixels * (1 - (rightEdgeAtMilliseconds - atMilliseconds) / TRAFFIC_HISTORY_MILLISECONDS),
    placeSpeed: (bytesPerSecond) =>
      baselineY - (bytesPerSecond / topBytesPerSecond) * drawnHeightPixels,
  };
}

function drawGridLine(
  context: CanvasRenderingContext2D,
  { widthPixels }: GraphPlacement,
  atY: number,
): void {
  context.fillStyle = GRID_COLOR;
  context.fillRect(0, Math.round(atY), widthPixels, 1);
}

/** Places a series' samples, as one list of points for each stretch measured without a break. */
function placeMeasuredStretches(
  { placeTime, placeSpeed }: GraphPlacement,
  { latestAtMilliseconds }: TrafficHistory,
  speedsBytesPerSecond: readonly (number | null)[],
): GraphPoint[][] {
  const lastIndex = speedsBytesPerSecond.length - 1;
  const stretches: GraphPoint[][] = [];
  let currentStretch: GraphPoint[] | null = null;
  speedsBytesPerSecond.forEach((speed, index) => {
    if (speed === null) {
      currentStretch = null;
      return;
    }
    if (currentStretch === null) {
      currentStretch = [];
      stretches.push(currentStretch);
    }
    const atMilliseconds =
      latestAtMilliseconds - (lastIndex - index) * TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS;
    currentStretch.push({ x: placeTime(atMilliseconds), y: placeSpeed(speed) });
  });
  return stretches;
}

/** Fills what lies under a line with its color, fading out from the graph's top to the baseline. */
function fillUnderLine(
  context: CanvasRenderingContext2D,
  points: readonly GraphPoint[],
  baselineY: number,
  color: string,
): void {
  const firstPoint = points[0];
  const lastPoint = points.at(-1);
  if (!firstPoint || !lastPoint) {
    return;
  }
  const fading = context.createLinearGradient(0, MARGIN_PIXELS, 0, baselineY);
  fading.addColorStop(0, color);
  fading.addColorStop(1, "transparent");
  context.beginPath();
  context.moveTo(firstPoint.x, baselineY);
  context.lineTo(firstPoint.x, firstPoint.y);
  traceSmoothLine(context, points);
  context.lineTo(lastPoint.x, baselineY);
  context.closePath();
  context.globalAlpha = FILL_TOP_OPACITY;
  context.fillStyle = fading;
  context.fill();
  context.globalAlpha = 1;
}

function strokeLine(
  context: CanvasRenderingContext2D,
  points: readonly GraphPoint[],
  color: string,
): void {
  const firstPoint = points[0];
  if (!firstPoint) {
    return;
  }
  context.beginPath();
  context.moveTo(firstPoint.x, firstPoint.y);
  traceSmoothLine(context, points);
  context.strokeStyle = color;
  context.lineWidth = LINE_WIDTH_PIXELS;
  context.lineJoin = "round";
  context.stroke();
}

/**
 * Continues the path from the first point through the others, rounding every corner: each point bends a
 * curve that runs between the middles of the stretches beside it.
 */
function traceSmoothLine(context: CanvasRenderingContext2D, points: readonly GraphPoint[]): void {
  const lastPoint = points.at(-1);
  points.slice(1, -1).forEach((point, index) => {
    const nextPoint = points[index + 2] ?? point;
    context.quadraticCurveTo(
      point.x,
      point.y,
      (point.x + nextPoint.x) / 2,
      (point.y + nextPoint.y) / 2,
    );
  });
  if (lastPoint) {
    context.lineTo(lastPoint.x, lastPoint.y);
  }
}

/** Draws a line down the graph at the moment pointed at, and a dot on each series there. */
function drawPointedMoment(
  context: CanvasRenderingContext2D,
  { placeTime, placeSpeed, baselineY }: GraphPlacement,
  history: TrafficHistory,
  atMilliseconds: number,
): void {
  const pointedX = placeTime(atMilliseconds);
  context.fillStyle = POINTED_LINE_COLOR;
  context.fillRect(pointedX, MARGIN_PIXELS, 1, baselineY - MARGIN_PIXELS);
  const sample = readTrafficSample(history, atMilliseconds);
  if (!sample) {
    return;
  }
  if (sample.totalBytesPerSecond !== null) {
    const totalY = placeSpeed(sample.totalBytesPerSecond);
    drawDot(context, { x: pointedX, y: totalY }, TRAFFIC_COLORS.total);
  }
  const downloadsY = placeSpeed(sample.downloadsBytesPerSecond);
  drawDot(context, { x: pointedX, y: downloadsY }, TRAFFIC_COLORS.downloads);
}

/** Draws a dot with an edge in the page's color, so it stands out from the lines. */
function drawDot(context: CanvasRenderingContext2D, { x, y }: GraphPoint, color: string): void {
  context.beginPath();
  context.arc(x, y, POINTED_DOT_RADIUS_PIXELS, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = APP_DARK_COLOR;
  context.lineWidth = DOT_EDGE_WIDTH_PIXELS;
  context.stroke();
}
