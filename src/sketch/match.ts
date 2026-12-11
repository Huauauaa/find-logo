// 手绘草图与车标模板的打分：双向倒角距离 + 笔画走向占比 + 封闭区域 + 8×8 密度分布。
// 分数越低越相似。算法思路参考 Huauauaa/find-word。
import type { Match, Point, SearchTiming } from '../types.ts';
import { MASK_BYTES, type DecodedShapes } from './format.ts';
import {
  AREA,
  buildSketch,
  CELLS,
  featuresOf,
  HEADINGS,
  MAX_DISTANCE,
  weightOf,
  type Features,
  type Sketch,
} from './grid.ts';

const ROTATIONS = [0, -8, 8];
const ROTATION_PENALTY = 0.35;

interface LogoShape {
  features: Features;
  enclosed: number;
}

export type LogoIndex = LogoShape[];

export function buildIndex(data: DecodedShapes): LogoIndex {
  return Array.from({ length: data.count }, (_, index) => {
    const pixels: number[] = [];
    const base = index * MASK_BYTES;
    for (let pixel = 0; pixel < AREA; pixel++) {
      if (data.masks[base + (pixel >> 3)] & (1 << (pixel & 7))) pixels.push(pixel);
    }
    return { features: featuresOf(pixels), enclosed: data.enclosed[index] };
  });
}

/** 同向笔画距离与普通距离各占一半，避免只靠位置硬比。 */
function directedBlend(target: Features, pixel: number, heading: number) {
  let nearest = MAX_DISTANCE;
  for (let direction = 0; direction < HEADINGS; direction++) {
    if (heading & (1 << direction)) nearest = Math.min(nearest, target.directed[direction][pixel]);
  }
  return 0.5 * target.distance[pixel] + 0.5 * nearest;
}

function score(logo: LogoShape, sketch: Sketch) {
  let logoToSketch = 0;
  let logoWeight = 0;
  for (const pixel of logo.features.pixels) {
    const weight = weightOf(pixel);
    logoToSketch += weight * directedBlend(sketch, pixel, logo.features.headingAt[pixel]);
    logoWeight += weight;
  }
  logoToSketch /= logoWeight || 1;

  let sketchToLogo = 0;
  let sketchWeight = 0;
  for (const pixel of sketch.pixels) {
    const weight = weightOf(pixel);
    sketchToLogo += weight * directedBlend(logo.features, pixel, sketch.headingAt[pixel]);
    sketchWeight += weight;
  }
  sketchToLogo /= sketchWeight || 1;

  let headingDiff = 0;
  for (let direction = 0; direction < HEADINGS; direction++) {
    headingDiff += Math.abs(sketch.share[direction] - logo.features.share[direction]);
  }

  let densityDiff = 0;
  for (let cell = 0; cell < CELLS; cell++) {
    densityDiff += Math.abs(sketch.density[cell] - logo.features.density[cell]);
  }
  densityDiff /= 255 * CELLS;

  return (
    1.05 * (logoToSketch + sketchToLogo) +
    3 * headingDiff +
    0.3 * Math.abs(sketch.enclosed - logo.enclosed) +
    2.2 * densityDiff
  );
}

interface Variant {
  sketch: Sketch;
  penalty: number;
}

function variantsOf(strokes: Point[][]): Variant[] {
  const variants: Variant[] = [];
  for (const rotation of ROTATIONS) {
    if (rotation === 0) {
      const sketch = buildSketch(strokes);
      if (sketch) variants.push({ sketch, penalty: 0 });
      continue;
    }
    const radians = (rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const transformed = strokes.map((stroke) =>
      stroke.map(([x, y]): Point => {
        const dx = x - 50;
        const dy = y - 50;
        return [dx * cos - dy * sin + 50, dx * sin + dy * cos + 50];
      }),
    );
    const sketch = buildSketch(transformed);
    if (sketch) variants.push({ sketch, penalty: ROTATION_PENALTY });
  }
  return variants;
}

export function searchBySketch(index: LogoIndex, strokes: Point[][]) {
  const started = performance.now();
  const variants = variantsOf(strokes);
  const matches: Match[] = [];

  if (variants.length) {
    for (let i = 0; i < index.length; i++) {
      let best = Infinity;
      for (const variant of variants) {
        best = Math.min(best, score(index[i], variant.sketch) + variant.penalty);
      }
      matches.push({ index: i, score: best });
    }
    matches.sort((a, b) => a.score - b.score || a.index - b.index);
  }

  const timing: SearchTiming = { ms: performance.now() - started, candidates: index.length };
  return { matches: matches.slice(0, 12), timing };
}
