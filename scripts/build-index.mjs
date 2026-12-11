// 构建时把所有车标模板压成二进制形状索引；页面运行时只读取这份索引。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOGOS } from '../src/data/logos.ts';
import { encodeShapes } from '../src/sketch/format.ts';
import { packStrokes } from '../src/sketch/pack.ts';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outputDir = join(root, 'public', 'data');
const shapes = LOGOS.map((logo) => packStrokes(logo.strokes));
const bytes = encodeShapes(shapes);
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'logo-fit.bin'), bytes);
console.log(`[find-logo] 已索引 ${shapes.length} 个车标，索引 ${bytes.length} 字节`);
