// Run once to refresh the bundled map. Follows the OSM tile usage policy:
// identifying User-Agent, a handful of tiles, sequential requests.
// A rejected client still gets HTTP 200 with an "Access blocked" image, so check the output visually.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mapConfig, tileRange } from '../app/demo/8terrace/map-config.js';

const { zoom } = mapConfig;
const { x0, y0, cols, rows } = tileRange(mapConfig);
if (cols * rows > 20) throw new Error(`Too many tiles (${cols * rows}). Narrow the bounds.`);

const dir = resolve('public' + mapConfig.tileDir);
await mkdir(dir, { recursive: true });
for (let y = y0; y < y0 + rows; y++) {
  for (let x = x0; x < x0 + cols; x++) {
    const response = await fetch(`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`, {
      headers: {
        'User-Agent': 'KIKU-app/1.0 (+https://github.com/TannaiTomoya/KIKU-app)',
        Referer: 'https://kiku-interview-companion.tomobou5912.workers.dev/',
      },
    });
    if (!response.ok) throw new Error(`${x}/${y}: HTTP ${response.status}`);
    await writeFile(`${dir}/${zoom}_${x}_${y}.png`, Buffer.from(await response.arrayBuffer()));
    console.log(`saved ${zoom}_${x}_${y}.png`);
    await new Promise((done) => setTimeout(done, 500));
  }
}
console.log(`zoom ${zoom}, x ${x0}-${x0 + cols - 1}, y ${y0}-${y0 + rows - 1}`);
