import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LOGOS } from '../../src/data/logos.ts';
import { decodeShapes } from '../../src/sketch/format.ts';
import { buildIndex, searchBySketch } from '../../src/sketch/match.ts';

const file = readFileSync(new URL('../../public/data/logo-fit.bin', import.meta.url));
const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const index = buildIndex(decodeShapes(bytes));

/** 固定种子的伪随机抖动，保证测试可复现。 */
function jitter(strokes, seed) {
  let state = seed >>> 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  return strokes.map((stroke) =>
    stroke.map(([x, y]) => [x + (random() - 0.5) * 5, y + (random() - 0.5) * 5]),
  );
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
  for (const seed of [7, 19, 31, 53, 71]) {
    for (let i = 0; i < LOGOS.length; i++) {
      const strokes = jitter(LOGOS[i].strokes, i + seed);
      const { matches } = searchBySketch(index, strokes);
      assert.equal(matches[0]?.index, i, `${LOGOS[i].name} 在种子 ${seed} 的抖动下匹配失败`);
    }
  }
});
