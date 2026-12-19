import { WASI, File, OpenFile, ConsoleStdout } from '@bjorn3/browser_wasi_shim';

self.onmessage = async (event: MessageEvent<{ module: WebAssembly.Module; index: number }>) => {
  const started = performance.now();
  let stdout = '', stderr = '', outputBytes = 0;
  const append = (target: 'stdout' | 'stderr') => {
    const decoder = new TextDecoder();
    return (bytes: Uint8Array) => {
      outputBytes += bytes.byteLength;
      if (outputBytes > 65536) throw new Error('Output limit exceeded (64 KB).');
      if (target === 'stdout') stdout += decoder.decode(bytes, { stream: true });
      else stderr += decoder.decode(bytes, { stream: true });
    };
  };
  try {
    const wasi = new WASI(['solution', String(event.data.index)], [], [
      new OpenFile(new File(new Uint8Array())),
      new ConsoleStdout(append('stdout')),
      new ConsoleStdout(append('stderr')),
    ], { debug: false });
    // A single WASI capability environment: no preopened files, network or host process access.
    const instance = await WebAssembly.instantiate(event.data.module, { wasi_snapshot_preview1: wasi.wasiImport });
    const exit = wasi.start(instance);
    self.postMessage({ stdout, stderr, error: exit === 0 ? undefined : `Program exited with code ${exit}`, durationMs: Math.round(performance.now() - started) });
  } catch (error) {
    self.postMessage({ stdout, stderr, error: error instanceof Error ? error.message : String(error), durationMs: Math.round(performance.now() - started) });
  }
};
