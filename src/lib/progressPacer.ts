// 진행 문구를 너무 빨리 넘기지 않도록, 문구마다 최소 시간 동안 보여 준다.
// (도구 결과가 캐시에서 바로 나오면 실제로 실행한 단계가 눈에 안 보이고 지나가 버리기 때문)
export function createProgressPacer<T>(show: (step: T) => void, minMs = 900) {
  const queue: T[] = [];
  let lastShown = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let onDrain: (() => void) | null = null;

  const pump = () => {
    if (timer || stopped) return;
    if (queue.length === 0) {
      onDrain?.();
      onDrain = null;
      return;
    }
    const wait = Math.max(0, lastShown + minMs - Date.now());
    timer = setTimeout(() => {
      timer = null;
      if (stopped) return;
      show(queue.shift() as T);
      lastShown = Date.now();
      pump();
    }, wait);
  };

  return {
    push(step: T) {
      if (queue.at(-1) === step) return;
      queue.push(step);
      pump();
    },
    /** 남은 문구를 다 보여 줄 때까지 기다린다 (최대 maxMs) */
    drain(maxMs = 2_000): Promise<void> {
      if (!timer && queue.length === 0) return Promise.resolve();
      return new Promise((resolve) => {
        const t = setTimeout(resolve, maxMs);
        onDrain = () => {
          clearTimeout(t);
          resolve();
        };
      });
    },
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      timer = null;
      queue.length = 0;
      onDrain?.();
      onDrain = null;
    },
  };
}
