export type Point = [number, number];

export interface Match {
  index: number;
  score: number;
}

export interface SearchTiming {
  ms: number;
  candidates: number;
}

export type WorkerResponse =
  | { type: 'ready'; count: number; ms: number }
  | { type: 'result'; requestId: number; matches: Match[]; timing: SearchTiming }
  | { type: 'error'; message: string };
