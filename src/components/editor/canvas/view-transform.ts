export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;

/** The canvas is drawn with `scale(zoom) translate(panX, panY)` about its center. */
export interface View { zoom: number; panX: number; panY: number }
export interface Point { x: number; y: number }

/**
 * Two-finger pinch: scales by how far the fingers spread and keeps the spot
 * that was between them under them. Points are relative to the canvas's
 * untransformed center.
 */
export function pinchView(start: View, from: [Point, Point], to: [Point, Point]): View {
  const spread = (p: [Point, Point]) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  const middle = (p: [Point, Point]) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 });

  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, start.zoom * (spread(to) / Math.max(1, spread(from)))));
  const a = middle(from);
  const b = middle(to);
  return {
    zoom,
    panX: b.x / zoom - (a.x / start.zoom - start.panX),
    panY: b.y / zoom - (a.y / start.zoom - start.panY),
  };
}
