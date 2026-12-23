import { useEffect, useRef } from "react";
import type { TrafficHistory } from "@shared/network-traffic/network-traffic-ipc";
import { drawTrafficGraph } from "./traffic-graph-drawing";

/**
 * How long before now the graph's right edge is: a little before the latest sample that has arrived, so
 * the lines always reach the edge as they move.
 */
export const GRAPH_DELAY_MILLISECONDS = 850;

/** How quickly the graph's top follows a change of scale: about two thirds of the way in this time. */
const SCALE_EASING_MILLISECONDS = 150;

/** Props of `MovingTrafficCanvas`. */
interface MovingTrafficCanvasProps {
  history: TrafficHistory;
  /** The speed at the graph's top. */
  topBytesPerSecond: number;
  /** How long before the graph's right edge the moment pointed at is; null for none. */
  pointedAgoMilliseconds: number | null;
  /** False while the graph isn't seen: it then stands still. */
  isMoving: boolean;
}

/**
 * The picture of the traffic graph, drawn anew for every frame of the screen, so it moves on evenly with
 * the time, and a change of its scale eases in. It fills its container.
 */
export function MovingTrafficCanvas({ isMoving, ...picture }: MovingTrafficCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pictureRef = useRef(picture);
  useEffect(() => {
    pictureRef.current = picture;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !isMoving) {
      return undefined;
    }
    let shownTop = pictureRef.current.topBytesPerSecond;
    let drawnAt = performance.now();
    const drawFrame = (frameAt: number) => {
      const { history, topBytesPerSecond, pointedAgoMilliseconds } = pictureRef.current;
      shownTop = easeTowards(shownTop, topBytesPerSecond, frameAt - drawnAt);
      drawnAt = frameAt;
      const rightEdgeAtMilliseconds = Date.now() - GRAPH_DELAY_MILLISECONDS;
      drawTrafficGraph(context, fitToContainer(canvas, context), {
        history,
        rightEdgeAtMilliseconds,
        topBytesPerSecond: shownTop,
        pointedAtMilliseconds:
          pointedAgoMilliseconds === null ? null : rightEdgeAtMilliseconds - pointedAgoMilliseconds,
      });
      frameRequest = requestAnimationFrame(drawFrame);
    };
    let frameRequest = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(frameRequest);
  }, [isMoving]);

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />;
}

/** Moves a value towards its target by as much as the passed time makes. */
function easeTowards(value: number, target: number, passedMilliseconds: number): number {
  const passedShare = 1 - Math.exp(-Math.max(0, passedMilliseconds) / SCALE_EASING_MILLISECONDS);
  return value + (target - value) * passedShare;
}

/** Gives the canvas as many dots as its place on the screen has, and returns its size in CSS pixels. */
function fitToContainer(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
): { widthPixels: number; heightPixels: number } {
  const { clientWidth, clientHeight } = canvas;
  const dotsPerPixel = window.devicePixelRatio;
  const widthDots = Math.round(clientWidth * dotsPerPixel);
  const heightDots = Math.round(clientHeight * dotsPerPixel);
  if (canvas.width !== widthDots || canvas.height !== heightDots) {
    canvas.width = widthDots;
    canvas.height = heightDots;
  }
  context.setTransform(dotsPerPixel, 0, 0, dotsPerPixel, 0, 0);
  return { widthPixels: clientWidth, heightPixels: clientHeight };
}
