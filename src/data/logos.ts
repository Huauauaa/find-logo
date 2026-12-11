// 汽车品牌车标的简化线稿模板：构建阶段生成形状索引，运行时用于示例载入，匹配逻辑不读取坐标。
// 结果卡展示 public/logos/ 下的真实商标图片，来源 vehiclespecs/brand-logos（商标归各品牌所有）。
import type { Point } from '../types.ts';

export type BrandCategory = '德系' | '日韩' | '美系' | '中国品牌' | '其他';

export interface LogoTemplate {
  id: string;
  name: string;
  en: string;
  category: BrandCategory;
  strokes: Point[][];
  /** 真实商标图片扩展名；缺省为 svg。 */
  artExt?: 'png';
}

const TAU = Math.PI * 2;

const circle = (cx: number, cy: number, r: number, start = 0, end = TAU, steps = 48): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = start + ((end - start) * i) / steps;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  });

const ellipse = (cx: number, cy: number, rx: number, ry: number, steps = 48): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (TAU * i) / steps;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });

const line = (x1: number, y1: number, x2: number, y2: number, steps = 8): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  });

/** 折线路径；close=true 时补上首尾闭合段。 */
const path = (points: Point[], close = false, steps = 6): Point[] => {
  const source = close ? [...points, points[0]] : points;
  const output: Point[] = [source[0]];
  for (let i = 1; i < source.length; i++) {
    const [x0, y0] = source[i - 1];
    const [x1, y1] = source[i];
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      output.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
  }
  return output;
};

const roundRect = (cx: number, cy: number, width: number, height: number, radius: number, steps = 5): Point[] => {
  const left = cx - width / 2;
  const right = cx + width / 2;
  const top = cy - height / 2;
  const bottom = cy + height / 2;
  const corners: [number, number, number, number][] = [
    [right - radius, bottom - radius, 0, Math.PI / 2],
    [left + radius, bottom - radius, Math.PI / 2, Math.PI],
    [left + radius, top + radius, Math.PI, (3 * Math.PI) / 2],
    [right - radius, top + radius, (3 * Math.PI) / 2, TAU],
  ];
  const points: Point[] = [];
  for (const [x, y, start, end] of corners) {
    for (let step = 0; step <= steps; step++) {
      const angle = start + ((end - start) * step) / steps;
      points.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)]);
    }
  }
  points.push(points[0]);
  return points;
};

const spokes = (cx: number, cy: number, radius: number, count: number, start = -Math.PI / 2): Point[][] =>
  Array.from({ length: count }, (_, i) => {
    const angle = start + (i * TAU) / count;
    return line(cx, cy, cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), 5);
  });

export const LOGOS: LogoTemplate[] = [
  {
    id: 'mercedes-benz',
    name: '奔驰',
    en: 'Mercedes-Benz',
    category: '德系',
    strokes: [circle(50, 50, 34), line(50, 50, 50, 16), line(50, 50, 20, 67), line(50, 50, 80, 67)],
  },
  {
    id: 'bmw',
    name: '宝马',
    en: 'BMW',
    category: '德系',
    strokes: [circle(50, 50, 36), circle(50, 50, 24), line(50, 26, 50, 74), line(26, 50, 74, 50)],
  },
  {
    id: 'audi',
    name: '奥迪',
    en: 'Audi',
    category: '德系',
    strokes: [circle(20, 50, 17), circle(40, 50, 17), circle(60, 50, 17), circle(80, 50, 17)],
  },
  {
    id: 'volkswagen',
    name: '大众',
    en: 'Volkswagen',
    category: '德系',
    strokes: [circle(50, 50, 36), path([[30, 30], [50, 60], [70, 30]]), path([[22, 48], [34, 74], [50, 50], [66, 74], [78, 48]])],
  },
  {
    id: 'porsche',
    name: '保时捷',
    en: 'Porsche',
    category: '德系',
    strokes: [
      path([[50, 10], [78, 18], [78, 48], [68, 72], [50, 88], [32, 72], [22, 48], [22, 18]], true),
      line(50, 18, 50, 80),
      line(30, 44, 70, 44),
    ],
  },
  {
    id: 'opel',
    name: '欧宝',
    en: 'Opel',
    category: '德系',
    strokes: [circle(50, 50, 34), path([[56, 24], [38, 50], [54, 50], [42, 76], [66, 44], [50, 44], [62, 24]], true)],
  },
  {
    id: 'toyota',
    name: '丰田',
    en: 'Toyota',
    category: '日韩',
    strokes: [ellipse(50, 50, 38, 26), ellipse(38, 50, 15, 30), ellipse(62, 50, 15, 30)],
  },
  {
    id: 'honda',
    artExt: 'png',
    name: '本田',
    en: 'Honda',
    category: '日韩',
    strokes: [roundRect(50, 50, 74, 58, 13), line(32, 32, 32, 68), line(68, 32, 68, 68), line(32, 48, 68, 48)],
  },
  {
    id: 'hyundai',
    name: '现代',
    en: 'Hyundai',
    category: '日韩',
    strokes: [ellipse(50, 50, 38, 28), line(34, 30, 34, 70), line(66, 30, 66, 70), line(34, 57, 66, 43)],
  },
  {
    id: 'nissan',
    name: '日产',
    en: 'Nissan',
    category: '日韩',
    strokes: [circle(50, 50, 30), roundRect(50, 50, 74, 12, 3)],
  },
  {
    id: 'mazda',
    name: '马自达',
    en: 'Mazda',
    category: '日韩',
    strokes: [
      ellipse(50, 54, 38, 23),
      line(50, 68, 34, 44),
      line(50, 68, 66, 44),
      path([[18, 54], [27, 46], [36, 43], [45, 46]]),
      path([[82, 54], [73, 46], [64, 43], [55, 46]]),
    ],
  },
  {
    id: 'mitsubishi',
    name: '三菱',
    en: 'Mitsubishi',
    category: '日韩',
    strokes: [
      path([[50, 8], [62, 24], [50, 40], [38, 24]], true),
      path([[30, 42], [43, 58], [30, 74], [17, 58]], true),
      path([[70, 42], [83, 58], [70, 74], [57, 58]], true),
    ],
  },
  {
    id: 'subaru',
    artExt: 'png',
    name: '斯巴鲁',
    en: 'Subaru',
    category: '日韩',
    strokes: [ellipse(50, 50, 40, 28), ...spokes(50, 50, 16, 6)],
  },
  {
    id: 'lexus',
    artExt: 'png',
    name: '雷克萨斯',
    en: 'Lexus',
    category: '日韩',
    strokes: [ellipse(50, 50, 38, 27), line(44, 33, 48, 66), line(48, 66, 67, 66)],
  },
  {
    id: 'infiniti',
    name: '英菲尼迪',
    en: 'Infiniti',
    category: '日韩',
    strokes: [circle(50, 50, 32, -Math.PI / 2 + 0.35, -Math.PI / 2 + TAU - 0.35), path([[50, 32], [65, 60], [35, 60]], true)],
  },
  {
    id: 'acura',
    name: '讴歌',
    en: 'Acura',
    category: '日韩',
    strokes: [path([[28, 76], [30, 52], [38, 34], [50, 28], [62, 34], [70, 52], [72, 76]]), line(30, 52, 70, 52)],
  },
  {
    id: 'kia',
    name: '起亚',
    en: 'Kia',
    category: '日韩',
    strokes: [
      ellipse(50, 50, 42, 26),
      line(26, 34, 26, 66),
      line(44, 34, 44, 66),
      line(56, 34, 44, 50),
      line(56, 66, 44, 50),
      line(62, 34, 62, 66),
      path([[70, 66], [78, 34], [86, 66]]),
      line(73, 55, 83, 55),
    ],
  },
  {
    id: 'ford',
    artExt: 'png',
    name: '福特',
    en: 'Ford',
    category: '美系',
    strokes: [ellipse(50, 50, 40, 24), line(36, 34, 36, 66), line(36, 36, 64, 36), line(36, 50, 57, 50)],
  },
  {
    id: 'chevrolet',
    artExt: 'png',
    name: '雪佛兰',
    en: 'Chevrolet',
    category: '美系',
    strokes: [
      path(
        [[12, 38], [34, 38], [44, 30], [56, 30], [66, 38], [88, 38], [88, 62], [66, 62], [56, 70], [44, 70], [34, 62], [12, 62]],
        true,
        6,
      ),
      line(34, 38, 34, 62),
      line(66, 38, 66, 62),
    ],
  },
  {
    id: 'tesla',
    name: '特斯拉',
    en: 'Tesla',
    category: '美系',
    strokes: [line(50, 32, 50, 78), line(28, 32, 72, 32), line(40, 23, 60, 23), line(50, 23, 50, 32)],
  },
  {
    id: 'buick',
    artExt: 'png',
    name: '别克',
    en: 'Buick',
    category: '美系',
    strokes: [
      circle(50, 50, 34),
      line(34, 38, 34, 62),
      line(34, 38, 50, 30),
      line(50, 30, 66, 38),
      line(66, 38, 66, 62),
    ],
  },
  {
    id: 'chery',
    artExt: 'png',
    name: '奇瑞',
    en: 'Chery',
    category: '中国品牌',
    strokes: [ellipse(50, 50, 38, 28), path([[34, 66], [50, 32], [66, 66]]), line(40, 54, 60, 54)],
  },
  {
    id: 'geely',
    name: '吉利',
    en: 'Geely',
    category: '中国品牌',
    strokes: [
      path([[50, 10], [78, 26], [74, 62], [50, 88], [26, 62], [22, 26]], true),
      line(30, 40, 70, 40),
      line(32, 54, 68, 54),
      line(50, 26, 50, 76),
    ],
  },
  {
    id: 'changan',
    artExt: 'png',
    name: '长安',
    en: 'Changan',
    category: '中国品牌',
    strokes: [ellipse(50, 50, 36, 28), path([[30, 34], [50, 68], [70, 34]])],
  },
  {
    id: 'great-wall',
    artExt: 'png',
    name: '长城',
    en: 'Great Wall',
    category: '中国品牌',
    strokes: [
      ellipse(50, 50, 36, 28),
      path(
        [[38, 68], [38, 46], [42, 46], [42, 38], [46, 38], [46, 32], [54, 32], [54, 38], [58, 38], [58, 46], [62, 46], [62, 68]],
        true,
        5,
      ),
      line(38, 56, 62, 56),
    ],
  },
  {
    id: 'renault',
    name: '雷诺',
    en: 'Renault',
    category: '其他',
    strokes: [path([[50, 10], [80, 50], [50, 90], [20, 50]], true)],
  },
  {
    id: 'volvo',
    name: '沃尔沃',
    en: 'Volvo',
    category: '其他',
    strokes: [circle(50, 52, 32), line(70, 32, 86, 16), path([[78, 16], [86, 16], [86, 24]])],
  },
  {
    id: 'skoda',
    name: '斯柯达',
    en: 'Škoda',
    category: '其他',
    strokes: [circle(50, 52, 30), line(50, 30, 78, 30), path([[70, 22], [78, 30], [70, 38]])],
  },
  {
    id: 'maserati',
    artExt: 'png',
    name: '玛莎拉蒂',
    en: 'Maserati',
    category: '其他',
    strokes: [
      ellipse(50, 50, 40, 28),
      line(50, 22, 50, 74),
      path([[40, 34], [50, 22], [60, 34]]),
      line(40, 34, 40, 42),
      line(60, 34, 60, 42),
    ],
  },
  {
    id: 'tata',
    artExt: 'png',
    name: '塔塔',
    en: 'Tata',
    category: '其他',
    strokes: [circle(50, 50, 32), line(30, 38, 70, 38), line(50, 38, 50, 68), line(42, 68, 58, 68)],
  },
  {
    id: 'mini',
    name: 'MINI',
    en: 'MINI',
    category: '其他',
    strokes: [
      circle(50, 50, 28),
      line(12, 50, 88, 50),
      path([[12, 42], [22, 50], [12, 58]]),
      path([[88, 42], [78, 50], [88, 58]]),
    ],
  },
];
