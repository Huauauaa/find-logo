// 页面侧的搜索调度：管理 Worker，连续绘制时只保留最新一次请求。
import type { Match, Point, SearchTiming, WorkerResponse } from '../types.ts';

interface Handlers {
  onReady(count: number, ms: number): void;
  onResult(matches: Match[], timing: SearchTiming): void;
  onError(message: string): void;
}

export class SketchSearch {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private ready = false;
  private busy = false;
  private pending: Point[][] | null = null;
  private requestId = 0;

  constructor(base: string, version: string, handlers: Handlers) {
    this.worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.type === 'ready') {
        this.ready = true;
        handlers.onReady(data.count, data.ms);
      } else if (data.type === 'error') {
        this.busy = false;
        handlers.onError(data.message);
      } else {
        this.busy = false;
        if (data.requestId === this.requestId) handlers.onResult(data.matches, data.timing);
      }
      this.flush();
    };
    this.worker.onerror = (event) => {
      this.busy = false;
      handlers.onError(event.message || '匹配线程启动失败');
    };
    this.worker.postMessage({ type: 'init', base, version });
  }

  search(strokes: Point[][]) {
    this.pending = strokes;
    this.flush();
  }

  cancel() {
    this.pending = null;
    this.requestId++;
  }

  private flush() {
    if (!this.ready || this.busy || !this.pending) return;
    const strokes = this.pending;
    this.pending = null;
    this.busy = true;
    this.worker.postMessage({ type: 'search', requestId: ++this.requestId, strokes });
  }
}
