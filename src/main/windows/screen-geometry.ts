import { screen, type Rectangle } from "electron";

/**
 * Returns true if the rectangle's center lies in the work area of a connected monitor (e.g. not on one
 * that was unplugged since).
 */
export function isCenterOnAnyDisplay(rectangle: Rectangle): boolean {
  const center = {
    x: Math.round(rectangle.x + rectangle.width / 2),
    y: Math.round(rectangle.y + rectangle.height / 2),
  };
  const { workArea } = screen.getDisplayNearestPoint(center);
  return (
    center.x >= workArea.x &&
    center.x < workArea.x + workArea.width &&
    center.y >= workArea.y &&
    center.y < workArea.y + workArea.height
  );
}

/**
 * Returns the rectangle moved (and if needed made smaller) to lie within the work area of the monitor it
 * is mostly on: not under the taskbar, nor past a screen's edge.
 */
export function fitIntoWorkArea(rectangle: Rectangle): Rectangle {
  const { workArea } = screen.getDisplayMatching(rectangle);
  const width = Math.min(rectangle.width, workArea.width);
  const height = Math.min(rectangle.height, workArea.height);
  return {
    x: Math.min(Math.max(rectangle.x, workArea.x), workArea.x + workArea.width - width),
    y: Math.min(Math.max(rectangle.y, workArea.y), workArea.y + workArea.height - height),
    width,
    height,
  };
}

/** Returns true if the two rectangles have the same position and size. */
export function areRectanglesEqual(first: Rectangle, second: Rectangle): boolean {
  return (
    first.x === second.x &&
    first.y === second.y &&
    first.width === second.width &&
    first.height === second.height
  );
}
