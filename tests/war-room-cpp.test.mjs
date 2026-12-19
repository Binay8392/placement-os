import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { compile } from 'browsercc';
import { WASI, File, OpenFile, ConsoleStdout } from '@bjorn3/browser_wasi_shim';

const source = await readFile(new URL('../src/lib/code-war-room/cppHarness.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { makeCppPlan, cppStarter, buildCppSource, parseCppOutput } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

// Browsercc fetches its local sysroot with fetch. Adapt file URLs only for
// this Node test so it exercises the same WebAssembly compiler as production.
const originalFetch = globalThis.fetch;
globalThis.fetch = (input, options) => String(input).startsWith('file:')
  ? readFile(new URL(input)).then(bytes => new Response(bytes))
  : originalFetch(input, options);

const compileSource = source => compile({ source, fileName: 'main.cpp', flags: ['-std=c++17', '-O1', '-fno-exceptions'] });
async function run(module, index) {
  let stdout = '', stderr = '';
  const decoder = new TextDecoder();
  const wasi = new WASI(['solution', String(index)], [], [
    new OpenFile(new File(new Uint8Array())),
    new ConsoleStdout(data => { stdout += decoder.decode(data); }),
    new ConsoleStdout(data => { stderr += decoder.decode(data); }),
  ], { debug: false });
  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi.wasiImport });
  assert.equal(wasi.start(instance), 0, stderr);
  return parseCppOutput(stdout);
}

test('C++17 compiles a real Two Sum implementation and executes both cases', async () => {
  const plan = makeCppPlan('twoSum', ['nums', 'target'], [[[2,7,11,15],9], [[3,3],6]]);
  assert.match(cppStarter(plan, [[0,1],[0,1]]), /vector<int> twoSum\(vector<int>& nums, int target\)/);
  const code = '#include <bits/stdc++.h>\nclass Solution {public: vector<int> twoSum(vector<int>& nums,int target){for(int i=0;i<(int)nums.size();++i)for(int j=i+1;j<(int)nums.size();++j)if(nums[i]+nums[j]==target)return {i,j};return {};}};';
  const result = await compileSource(buildCppSource(code, plan, [0,1]));
  assert.ok(result.module, result.compileOutput);
  for (let i=0;i<2;i++) assert.deepEqual((await run(result.module,i)).result, [0,1]);
});

test('C++17 returns the actual incorrect result rather than the expected answer', async () => {
  const plan = makeCppPlan('twoSum', ['nums','target'], [[[2,7,11,15],9]]);
  const compiled = await compileSource(buildCppSource('class Solution {public: vector<int> twoSum(vector<int>&,int){return {2,3};}};', plan, [0]));
  assert.ok(compiled.module, compiled.compileOutput);
  assert.deepEqual((await run(compiled.module, 0)).result, [2,3]);
});

test('Clang reports real compile errors', async () => {
  const result = await compileSource('int main(){ missing; }');
  assert.equal(result.module, null);
  assert.match(result.compileOutput, /undeclared identifier/);
  // The Emscripten Node host sets an exit code for a failed compiler invocation.
  // Clear it because this failure was intentional and asserted above.
  process.exitCode = 0;
});

test('unsupported inconsistent inputs do not produce executable harnesses', () => {
  assert.throws(() => makeCppPlan('solve',['a','b'],[[1,2],[1]]), /argument counts/);
});
