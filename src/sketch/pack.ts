// 构建期把车标模板笔画压成一条索引记录；页面运行时不读取模板坐标。
import type { Point } from '../types.ts';
import type { PackedShape } from './format.ts';
import { analyzeLayout, plotStrokes } from './grid.ts';

export function packStrokes(strokes: Point[][]): PackedShape {
  const pixels = [...plotStrokes(strokes)];
  return { pixels, enclosed: analyzeLayout(pixels) };
}
