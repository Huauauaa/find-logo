// 车标形状索引：每个车标一张 48×48 位图（288 字节）+ 封闭区域数。
// ponytail: 密度图由位图在 Worker 内重算，不再落盘，少一段数据也少一条解码路径。
import { AREA } from './grid.ts';

const MAGIC = 0x31474c46; // "FLG1"
export const MASK_BYTES = AREA / 8;
const padded = (bytes: number) => Math.ceil(bytes / 4) * 4;

export interface PackedShape {
  pixels: number[];
  enclosed: number;
}

export interface DecodedShapes {
  count: number;
  enclosed: Uint8Array;
  masks: Uint8Array;
}

export function encodeShapes(shapes: PackedShape[]) {
  const count = shapes.length;
  const maskAt = 8 + padded(count);
  const bytes = new Uint8Array(maskAt + count * MASK_BYTES);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, count, true);

  shapes.forEach((shape, index) => {
    bytes[8 + index] = Math.min(255, shape.enclosed);
    for (const pixel of shape.pixels) {
      bytes[maskAt + index * MASK_BYTES + (pixel >> 3)] |= 1 << (pixel & 7);
    }
  });
  return bytes;
}

export function decodeShapes(buffer: ArrayBuffer): DecodedShapes {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('车标索引文件格式不对');
  const count = view.getUint32(4, true);
  return {
    count,
    enclosed: new Uint8Array(buffer, 8, count),
    masks: new Uint8Array(buffer, 8 + padded(count), count * MASK_BYTES),
  };
}
