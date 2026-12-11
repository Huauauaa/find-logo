import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LOGOS } from '../../src/data/logos.ts';
import { decodeShapes } from '../../src/sketch/format.ts';
import { buildIndex, searchBySketch } from '../../src/sketch/match.ts';

const file = readFileSync(new URL('../../public/data/logo-fit.bin', import.meta.url));
const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const index = buildIndex(decodeShapes(bytes));

function rng(seed) {
  let state = seed >>> 0;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 0x100000000);
}

/** 模拟真人手绘：邻域抖动、非等比缩放、旋转与稀疏采样。 */
function perturb(strokes, seed, { wobble = 0, sx = 1, sy = 1, rotate = 0, thin = 1 } = {}) {
  const random = rng(seed);
  const radians = (rotate * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return strokes.map((stroke) => {
    const kept = thin === 1 ? stroke : stroke.filter((_, index) => index % thin === 0 || index === stroke.length - 1);
    return kept.map(([x, y]) => {
      const dx = (x - 50) * sx;
      const dy = y - 50;
      return [
        dx * cos - dy * sin + 50 + (random() - 0.5) * 2 * wobble,
        dx * sin + dy * cos + 50 + (random() - 0.5) * 2 * wobble,
      ];
    });
  });
}

function accuracy(options, seeds = 8) {
  let hits = 0;
  let total = 0;
  for (let i = 0; i < LOGOS.length; i++) {
    for (let s = 0; s < seeds; s++) {
      const strokes = perturb(LOGOS[i].strokes, i * 101 + s * 17 + 7, options);
      const { matches } = searchBySketch(index, strokes);
      if (matches[0]?.index === i) hits++;
      total++;
    }
  }
  return hits / total;
}

test('索引包含全部车标', () => {
  assert.equal(index.length, LOGOS.length);
});

test('每个模板都能匹配到自身', () => {
  for (let i = 0; i < LOGOS.length; i++) {
    const { matches } = searchBySketch(index, LOGOS[i].strokes);
    assert.equal(matches[0]?.index, i, `${LOGOS[i].name} 未能匹配到自身`);
  }
});

test('轻微抖动的笔迹仍能匹配到正确车标', () => {
  assert.ok(accuracy({ wobble: 3 }) >= 0.98, '±3 抖动的 Top-1 准确率不足 98%');
});

test('中等抖动与宽高比偏差下保持可用', () => {
  const jitter = accuracy({ wobble: 6 });
  const aspect = accuracy({ wobble: 4, sx: 1.15, sy: 0.85 });
  assert.ok(jitter >= 0.88, `±6 抖动准确率 ${(jitter * 100).toFixed(1)}% 低于 88%`);
  assert.ok(aspect >= 0.88, `宽高比偏差准确率 ${(aspect * 100).toFixed(1)}% 低于 88%`);
});

test('旋转与组合扰动下仍能给出合理排序', () => {
  const rotation = accuracy({ wobble: 4, rotate: 12 });
  const combined = accuracy({ wobble: 6, sx: 1.1, sy: 0.9, rotate: 8, thin: 2 });
  assert.ok(rotation >= 0.92, `旋转 12° 准确率 ${(rotation * 100).toFixed(1)}% 低于 92%`);
  assert.ok(combined >= 0.7, `组合扰动准确率 ${(combined * 100).toFixed(1)}% 低于 70%`);
});
