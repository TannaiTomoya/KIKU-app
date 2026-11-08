export const mapConfig = {
  zoom: 13,
  bounds: { north: 39.975, south: 39.905, west: 141.085, east: 141.235 },
  tileDir: '/demo/8terrace/tiles',
  capturedAt: '2026年11月',
};

export function tileRange({ zoom, bounds }) {
  const x0 = Math.floor(lonToTileX(bounds.west, zoom));
  const x1 = Math.floor(lonToTileX(bounds.east, zoom));
  const y0 = Math.floor(latToTileY(bounds.north, zoom));
  const y1 = Math.floor(latToTileY(bounds.south, zoom));
  return { x0, y0, cols: x1 - x0 + 1, rows: y1 - y0 + 1 };
}

export function lonToTileX(lon, zoom) {
  return ((lon + 180) / 360) * 2 ** zoom;
}

export function latToTileY(lat, zoom) {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom;
}
