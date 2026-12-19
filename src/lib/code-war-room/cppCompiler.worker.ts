import { compile } from 'browsercc';

self.onmessage = async (event: MessageEvent<{ source: string }>) => {
  try {
    const result = await compile({
      source: event.data.source,
      fileName: 'main.cpp',
      flags: ['-std=c++17', '-O1', '-fno-exceptions'],
    });
    self.postMessage({ module: result.module, diagnostics: result.compileOutput.slice(0, 20000) });
  } catch (error) {
    self.postMessage({ module: null, diagnostics: error instanceof Error ? error.message : String(error) });
  }
};
