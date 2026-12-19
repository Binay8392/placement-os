type CompileResponse = { module: WebAssembly.Module | null; diagnostics: string };
type RuntimeResponse = { stdout: string; stderr: string; error?: string; durationMs: number };

function runWorker<T>(worker: Worker, payload: unknown, timeout: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const close = () => { clearTimeout(timer); worker.terminate(); };
    const timer = setTimeout(() => { close(); reject(new Error(message)); }, timeout);
    worker.onmessage = (event: MessageEvent<T>) => { close(); resolve(event.data); };
    worker.onerror = (event) => { close(); reject(new Error(event.message || 'The browser compiler could not start.')); };
    worker.onmessageerror = () => { close(); reject(new Error('The browser could not transfer the compiled program.')); };
    try { worker.postMessage(payload); } catch (error) { close(); reject(error); }
  });
}

export const compileCpp = (source: string) => runWorker<CompileResponse>(
  new Worker(new URL('./cppCompiler.worker.ts', import.meta.url), { type: 'module' }),
  { source }, 120_000, 'C++ compiler timed out. The first download may take longer on a slow connection; try again.',
);

export const executeCpp = (module: WebAssembly.Module, index: number) => runWorker<RuntimeResponse>(
  new Worker(new URL('./cppRuntime.worker.ts', import.meta.url), { type: 'module' }),
  { module, index }, 3000, 'Time limit exceeded (3 seconds).',
);
