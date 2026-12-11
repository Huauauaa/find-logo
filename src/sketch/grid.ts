// 手绘草图与车标模板共用的栅格化与特征提取。
// 核心思路参考 Huauauaa/find-word：固定网格、笔画走向、双向倒角距离与封闭区域。
import type { Point } from '../types.ts';

export const GRID = 48;
export const AREA = GRID * GRID;
export const MAX_DISTANCE = 12;
export const MARGIN = 3;
export const CELL = 6;
export const CELLS = (GRID / CELL) ** 2;

const AROUND = [-GRID - 1, -GRID, -GRID + 1, -1, 1, GRID - 1, GRID, GRID + 1];
const AROUND_AND_SELF = [0, ...AROUND];

/** 靠近网格中心的像素权重略高，减少边缘噪声影响。 */
export const weightOf = (pixel: number) => 2 - Math.abs(((pixel % GRID) / (GRID - 1)) * 2 - 1);

/** 两遍倒角变换：近似欧氏距离并封顶为 max。 */
function distanceField(sources: Iterable<number>, size = GRID, max = MAX_DISTANCE) {
  const field = new Float32Array(size * size).fill(max);
  for (const pixel of sources) field[pixel] = 0;

  const diagonal = Math.SQRT2;
  const last = size - 1;
  let pixel = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++, pixel++) {
      let best = field[pixel];
      if (best === 0) continue;
      let candidate;
      if (x > 0 && (candidate = field[pixel - 1] + 1) < best) best = candidate;
      if (y > 0) {
        if ((candidate = field[pixel - size] + 1) < best) best = candidate;
        if (x > 0 && (candidate = field[pixel - size - 1] + diagonal) < best) best = candidate;
        if (x < last && (candidate = field[pixel - size + 1] + diagonal) < best) best = candidate;
      }
      field[pixel] = best;
    }
  }

  pixel = field.length - 1;
  for (let y = last; y >= 0; y--) {
    for (let x = last; x >= 0; x--, pixel--) {
      let best = field[pixel];
      if (best === 0) continue;
      let candidate;
      if (x < last && (candidate = field[pixel + 1] + 1) < best) best = candidate;
      if (y < last) {
        if ((candidate = field[pixel + size] + 1) < best) best = candidate;
        if (x < last && (candidate = field[pixel + size + 1] + diagonal) < best) best = candidate;
        if (x > 0 && (candidate = field[pixel + size - 1] + diagonal) < best) best = candidate;
      }
      field[pixel] = best;
    }
  }
  return field;
}

/** 按外接框等比缩放、居中，忽略用户画在哪里、画多大。 */
export function plotStrokes(strokes: Point[][]) {
  const pixels = new Set<number>();
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;

  for (const stroke of strokes) {
    for (const [x, y] of stroke) {
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (!Number.isFinite(left)) return pixels;

  const span = GRID - 1 - MARGIN * 2;
  const width = right - left;
  const height = bottom - top;
  const scale = span / Math.max(width, height, 1);
  const offsetX = (GRID - 1 - width * scale) / 2 - left * scale;
  const offsetY = (GRID - 1 - height * scale) / 2 - top * scale;
  const clamp = (value: number) => Math.min(GRID - 1 - MARGIN, Math.max(MARGIN, value));
  const plot = (x: number, y: number) => pixels.add(Math.round(y) * GRID + Math.round(x));

  for (const stroke of strokes) {
    let lastX = NaN;
    let lastY = NaN;
    for (const [x, y] of stroke) {
      const currentX = clamp(x * scale + offsetX);
      const currentY = clamp(y * scale + offsetY);
      if (!Number.isNaN(lastX)) {
        const steps = Math.ceil(Math.hypot(currentX - lastX, currentY - lastY));
        for (let step = 1; step < steps; step++) {
          plot(lastX + ((currentX - lastX) * step) / steps, lastY + ((currentY - lastY) * step) / steps);
        }
      }
      plot(currentX, currentY);
      lastX = currentX;
      lastY = currentY;
    }
  }
  return pixels;
}

const cellOf = (pixel: number) => Math.floor(pixel / GRID / CELL) * (GRID / CELL) + Math.floor((pixel % GRID) / CELL);

/** 8×8 粗网格上的相对墨量，用来区分左右 / 上下结构。 */
export function densityOf(pixels: Iterable<number>) {
  const counts = new Float32Array(CELLS);
  let total = 0;
  for (const pixel of pixels) {
    counts[cellOf(pixel)]++;
    total++;
  }
  if (!total) return new Uint8Array(CELLS);
  let max = 0;
  for (const count of counts) max = Math.max(max, count / total);
  if (!max) return new Uint8Array(CELLS);
  return Uint8Array.from({ length: CELLS }, (_, cell) => Math.round((counts[cell] / total / max) * 255));
}

function bridgeLooseEnds(mask: Uint8Array, pixels: number[]) {
  const ends = pixels.filter((pixel) => AROUND.filter((offset) => mask[pixel + offset]).length === 1);
  const partner = ends.map((from) => {
    let best = -1;
    let reach = 6;
    for (const to of ends) {
      if (to === from) continue;
      const gap = Math.hypot((from % GRID) - (to % GRID), Math.floor(from / GRID) - Math.floor(to / GRID));
      if (gap < reach) {
        reach = gap;
        best = to;
      }
    }
    return best;
  });

  ends.forEach((from, index) => {
    const to = partner[index];
    if (to <= from || partner[ends.indexOf(to)] !== from) return;
    const x = from % GRID;
    const y = Math.floor(from / GRID);
    const dx = (to % GRID) - x;
    const dy = Math.floor(to / GRID) - y;
    const steps = Math.ceil(Math.hypot(dx, dy));
    for (let step = 1; step < steps; step++) {
      mask[Math.round(y + (dy * step) / steps) * GRID + Math.round(x + (dx * step) / steps)] = 1;
    }
  });
}

function sealNarrowGaps(mask: Uint8Array) {
  const grown = new Uint8Array(AREA);
  const sealed = new Uint8Array(AREA);
  const passes = [
    [mask, grown, false],
    [grown, sealed, true],
  ] as const;
  for (const [from, to, every] of passes) {
    for (let y = 1; y < GRID - 1; y++) {
      for (let x = 1; x < GRID - 1; x++) {
        const pixel = y * GRID + x;
        const hit = (offset: number) => from[pixel + offset] === 1;
        to[pixel] = Number(every ? AROUND_AND_SELF.every(hit) : AROUND_AND_SELF.some(hit));
      }
    }
  }
  return sealed;
}

function countEnclosed(mask: Uint8Array) {
  const queue = new Uint16Array(AREA);
  let enclosed = 0;
  for (let start = 0; start < AREA; start++) {
    if (mask[start]) continue;
    let tail = 1;
    queue[0] = start;
    mask[start] = 1;
    for (let head = 0; head < tail; head++) {
      const pixel = queue[head];
      const x = pixel % GRID;
      const visit = (next: number) => {
        if (!mask[next]) {
          mask[next] = 1;
          queue[tail++] = next;
        }
      };
      if (x > 0) visit(pixel - 1);
      if (x < GRID - 1) visit(pixel + 1);
      if (pixel >= GRID) visit(pixel - GRID);
      if (pixel < AREA - GRID) visit(pixel + GRID);
    }
    if (start !== 0 && tail > 4) enclosed++;
  }
  return enclosed;
}

/** 统计被笔画围住的区域，先补小缺口以容忍手绘未闭合。 */
export function analyzeLayout(pixels: number[]) {
  const mask = new Uint8Array(AREA);
  for (const pixel of pixels) mask[pixel] = 1;
  bridgeLooseEnds(mask, pixels);
  return countEnclosed(sealNarrowGaps(mask));
}

const DIRECTIONS: Point[] = [
  [5, 0],
  [4, 4],
  [0, 5],
  [-4, 4],
];
export const HEADINGS = DIRECTIONS.length;

function probe(mask: Uint8Array, x: number, y: number, dx: number, dy: number) {
  const px = x + dx;
  const py = y + dy;
  if (px < 1 || px >= GRID - 1 || py < 1 || py >= GRID - 1) return 0;
  const pixel = py * GRID + px;
  const side = Math.sign(dx) * GRID - Math.sign(dy);
  return mask[pixel] * 2 + mask[pixel - side] + mask[pixel + side];
}

const strength = new Float32Array(HEADINGS);

/** 为每个笔画像素标出走向，并累计四种走向的占比。 */
function findHeadings(mask: Uint8Array, pixels: ArrayLike<number>, bits: Uint8Array, share: Float32Array) {
  for (let k = 0; k < pixels.length; k++) {
    const pixel = pixels[k];
    const x = pixel % GRID;
    const y = (pixel - x) / GRID;
    let strongest = 0;
    for (let direction = 0; direction < HEADINGS; direction++) {
      const [dx, dy] = DIRECTIONS[direction];
      const value = probe(mask, x, y, dx, dy) + probe(mask, x, y, -dx, -dy);
      strength[direction] = value;
      if (value > strongest) strongest = value;
    }
    let ties = 0;
    let heading = 0;
    for (let direction = 0; direction < HEADINGS; direction++) {
      if (strength[direction] === strongest) {
        ties++;
        heading |= 1 << direction;
      }
    }
    bits[k] = heading;
    for (let direction = 0; direction < HEADINGS; direction++) {
      if (heading & (1 << direction)) share[direction] += 1 / (ties * pixels.length);
    }
  }
}

export interface Features {
  pixels: Uint16Array;
  headingAt: Uint8Array;
  share: Float32Array;
  distance: Float32Array;
  directed: Float32Array[];
  density: Uint8Array;
}

export function featuresOf(pixelSet: Iterable<number>): Features {
  const pixels = Uint16Array.from(pixelSet);
  const mask = new Uint8Array(AREA);
  for (const pixel of pixels) mask[pixel] = 1;

  const bits = new Uint8Array(pixels.length);
  const share = new Float32Array(HEADINGS);
  findHeadings(mask, pixels, bits, share);

  const headingAt = new Uint8Array(AREA);
  const byHeading = DIRECTIONS.map(() => [] as number[]);
  pixels.forEach((pixel, k) => {
    headingAt[pixel] = bits[k];
    for (let direction = 0; direction < HEADINGS; direction++) {
      if (bits[k] & (1 << direction)) byHeading[direction].push(pixel);
    }
  });

  return {
    pixels,
    headingAt,
    share,
    distance: distanceField(pixels),
    directed: byHeading.map((list) => distanceField(list)),
    density: densityOf(pixels),
  };
}

export interface Sketch extends Features {
  enclosed: number;
}

export function buildSketch(strokes: Point[][]): Sketch | undefined {
  const pixels = [...plotStrokes(strokes)];
  if (pixels.length < 2) return undefined;
  return { ...featuresOf(pixels), enclosed: analyzeLayout(pixels) };
}
