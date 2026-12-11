// 匹配 Worker：读入构建期生成的车标索引，在后台线程完成打分。
import type { WorkerResponse } from '../types.ts';
import { decodeShapes } from './format.ts';
import { buildIndex, searchBySketch, type LogoIndex } from './match.ts';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage(message: WorkerResponse): void;
};

let indexPromise: Promise<LogoIndex> | undefined;

scope.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      const started = performance.now();
      indexPromise = fetch(`${data.base}logo-fit.bin?v=${data.version}`)
        .then((response) => {
          if (!response.ok) throw new Error(`车标索引加载失败（${response.status}）`);
          return response.arrayBuffer();
        })
        .then((buffer) => buildIndex(decodeShapes(buffer)));
      const index = await indexPromise;
      scope.postMessage({ type: 'ready', count: index.length, ms: performance.now() - started });
      return;
    }
    // ponytail: postMessage 保序，init 一定先到，无需再兜底加载。
    const index = await indexPromise!;
    const { matches, timing } = searchBySketch(index, data.strokes);
    scope.postMessage({ type: 'result', requestId: data.requestId, matches, timing });
  } catch (error: unknown) {
    scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
