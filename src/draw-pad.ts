// 手绘板：用 Pointer Events 统一采集鼠标 / 触摸 / 触控笔，坐标映射到 100×100 空间。
import type { Point } from './types.ts';

export const FRAME = 100;

export class DrawPad {
  strokes: Point[][] = [];
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private onChange: () => void;
  private active: Point[] | null = null;

  constructor(canvas: HTMLCanvasElement, onChange: () => void) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d')!;
    this.onChange = onChange;

    canvas.addEventListener('pointerdown', (event) => this.begin(event));
    canvas.addEventListener('pointermove', (event) => this.extend(event));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      canvas.addEventListener(type, () => this.finish());
    }
    new ResizeObserver(() => this.redraw()).observe(canvas);
  }

  private locate(event: PointerEvent): Point {
    const box = this.canvas.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * FRAME, ((event.clientY - box.top) / box.height) * FRAME];
  }

  private begin(event: PointerEvent) {
    if (event.button !== 0 || this.active) return;
    event.preventDefault();
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // 个别环境不支持指针捕获，不影响绘制。
    }
    this.active = [this.locate(event)];
    this.strokes.push(this.active);
    this.changed();
  }

  private extend(event: PointerEvent) {
    if (!this.active) return;
    const events = event.getCoalescedEvents?.() ?? [];
    for (const item of events.length ? events : [event]) {
      const point = this.locate(item);
      const [lastX, lastY] = this.active[this.active.length - 1];
      if (Math.hypot(point[0] - lastX, point[1] - lastY) >= 0.6) this.active.push(point);
    }
    this.changed();
  }

  private finish() {
    if (!this.active) return;
    this.active = null;
    this.changed();
  }

  undo() {
    this.active = null;
    this.strokes.pop();
    this.changed();
  }

  clear() {
    this.active = null;
    this.strokes = [];
    this.changed();
  }

  loadStrokes(strokes: Point[][]) {
    this.active = null;
    this.strokes = strokes.map((stroke) => stroke.map(([x, y]) => [x, y] as Point));
    this.changed();
  }

  private changed() {
    this.redraw();
    this.onChange();
  }

  private redraw() {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(box.width * dpr));
    const height = Math.max(1, Math.round(box.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    const ctx = this.context;
    const styles = getComputedStyle(this.canvas);
    ctx.setTransform(width / FRAME, 0, 0, height / FRAME, 0, 0);
    ctx.clearRect(0, 0, FRAME, FRAME);

    // 极淡参考线，仅保留三等分坐标，不干扰笔迹。
    ctx.lineWidth = (0.5 * FRAME) / box.width;
    ctx.strokeStyle = styles.getPropertyValue('--grid').trim() || '#f1f0ed';
    ctx.beginPath();
    for (const unit of [25, 50, 75]) {
      ctx.moveTo(unit, 8);
      ctx.lineTo(unit, 92);
      ctx.moveTo(8, unit);
      ctx.lineTo(92, unit);
    }
    ctx.stroke();

    const ink = styles.color || '#111111';
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = (5.5 * FRAME) / box.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of this.strokes) {
      if (!stroke.length) continue;
      ctx.beginPath();
      if (stroke.length === 1) {
        ctx.arc(stroke[0][0], stroke[0][1], ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      stroke.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  }
}
