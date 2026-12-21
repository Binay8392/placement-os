import { recordActivity } from '@/features/learning-analytics/activityStore';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { readPracticeRecords, savePracticeDraft } from '@/features/github-sync/practiceArchive';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, ChevronRight, Code2,
  Eye, EyeOff, ListFilter, Loader2, LockKeyhole, Play, Search, Send, Swords,
  TerminalSquare, TestTube2, XCircle, BookOpen, Trophy, ChevronDown,
} from 'lucide-react';
import {
  CODE_WAR_ROOM_CATEGORIES,
  CODE_WAR_ROOM_COMPANIES,
  CODE_WAR_ROOM_PROBLEMS,
  CODE_WAR_ROOM_TOTALS,
  type CodeWarRoomDifficulty,
  type CodeWarRoomProblem,
  type CodeWarRoomTestCase,
} from '@/data/codeWarRoom';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { WarRoomEditor } from '@/components/code-war-room/WarRoomEditor';
import { buildCppSource, cppStarter, makeCppPlan, parseCppOutput } from '@/lib/code-war-room/cppHarness';
import { compileCpp, executeCpp } from '@/lib/code-war-room/cppRunner';

const difficultyStyles: Record<CodeWarRoomDifficulty, string> = {
  Easy: 'border-success/30 bg-success/10 text-success',
  Medium: 'border-warning/30 bg-warning/10 text-warning',
  Hard: 'border-destructive/30 bg-destructive/10 text-destructive',
};

type CodeEditorLanguage = 'javascript' | 'typescript' | 'python' | 'java' | 'cpp' | 'c';

const CODE_EDITOR_LANGUAGES: Array<{
  id: CodeEditorLanguage;
  label: string;
  runnable: boolean;
}> = [
  { id: 'javascript', label: 'JavaScript', runnable: true },
  { id: 'typescript', label: 'TypeScript', runnable: false },
  { id: 'python', label: 'Python', runnable: false },
  { id: 'java', label: 'Java', runnable: false },
  { id: 'cpp', label: 'C++ (17)', runnable: true },
  { id: 'c', label: 'C', runnable: false },
];

type RunScope = 'public' | 'submit';
type RunStatus = 'passed' | 'failed' | 'error' | 'review';

interface CaseRunResult {
  id: string;
  name: string;
  visibility: CodeWarRoomTestCase['visibility'];
  status: RunStatus;
  input: string;
  expected: string;
  actual: string;
  durationMs: number;
  error?: string;
  logs: string[];
}

interface RunSummary {
  scope: RunScope;
  total: number;
  passed: number;
  failed: number;
  errors: number;
  review: number;
  durationMs: number;
  results: CaseRunResult[];
}

interface ParsedAssignments {
  args: unknown[];
  names: string[];
}

interface WorkerSuccessPayload {
  ok: true;
  result: unknown;
  argsAfter: unknown[];
  logs: string[];
  durationMs: number;
}

interface WorkerErrorPayload {
  ok: false;
  error: string;
  logs: string[];
  durationMs: number;
}

type WorkerPayload = WorkerSuccessPayload | WorkerErrorPayload;

type ExpectedPattern =
  | { kind: 'exact'; values: unknown[] }
  | { kind: 'prefix'; length: number; prefix: unknown[] }
  | { kind: 'node-value'; value: unknown }
  | { kind: 'solutions'; count: number }
  | { kind: 'assignments'; values: Record<string, unknown> }
  | { kind: 'manual' };

const AUTO_RUN_TIMEOUT_MS = 2200;

const toSnakeCase = (value: string) =>
  value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .toLowerCase();

const buildLanguageStarterCode = (problem: CodeWarRoomProblem, language: CodeEditorLanguage) => {
  const params = problem.parameters.join(', ');
  const typedParams = problem.parameters.map((param) => `${param}: unknown`).join(', ');
  const snakeName = toSnakeCase(problem.functionName);
  const javaParams = problem.parameters.map((param) => `Object ${param}`).join(', ');
  const cParams = problem.parameters.map((param) => `void* ${param}`).join(', ');
  const cppParams = problem.parameters.map((param) => `auto ${param}`).join(', ');

  if (language === 'javascript') return problem.starterCode;

  if (language === 'typescript') {
    return `function ${problem.functionName}(${typedParams}): unknown {
  // Write your solution here
  return null;
}`;
  }

  if (language === 'python') {
    return `def ${snakeName}(${params}):
    # Write your solution here
    return None`;
  }

  if (language === 'java') {
    return `class Solution {
    public Object ${problem.functionName}(${javaParams}) {
        // Write your solution here
        return null;
    }
}`;
  }

  if (language === 'cpp') {
    return `class Solution {
public:
    auto ${problem.functionName}(${cppParams}) {
        // Write your solution here
        return nullptr;
    }
};`;
  }

  return `void* ${problem.functionName}(${cParams}) {
    // Write your solution here
    return 0;
}`;
};

const splitTopLevel = (value: string, delimiter = ',') => {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;
  let escaping = false;

  for (const char of value) {
    if (quote) {
      current += char;
      if (escaping) {
        escaping = false;
      } else if (char === '\\') {
        escaping = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      current += char;
      continue;
    }

    if (char === '[' || char === '{' || char === '(') depth += 1;
    if (char === ']' || char === '}' || char === ')') depth = Math.max(0, depth - 1);

    if (char === delimiter && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
};

const splitExpectedAlternatives = (value: string) => {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;
  let escaping = false;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];

    if (quote) {
      current += char;
      if (escaping) {
        escaping = false;
      } else if (char === '\\') {
        escaping = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      current += char;
      continue;
    }

    if (char === '[' || char === '{' || char === '(') depth += 1;
    if (char === ']' || char === '}' || char === ')') depth = Math.max(0, depth - 1);

    if (depth === 0 && value.slice(index, index + 4) === ' or ') {
      parts.push(current.trim());
      current = '';
      index += 3;
    } else {
      current += char;
    }
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
};

const evaluateLiteral = (expression: string): unknown => {
  const trimmed = expression.trim();

  if (/^[01]{8,}$/.test(trimmed)) {
    return Number.parseInt(trimmed, 2);
  }

  const tupleSafeExpression =
    trimmed.startsWith('[') && trimmed.includes('(')
      ? trimmed.replace(/\(([^()[\]]+,[^()[\]]+)\)/g, '[$1]')
      : trimmed;

  return Function(`"use strict"; return (${tupleSafeExpression});`)();
};

const parseAssignments = (input: string): ParsedAssignments => {
  const names: string[] = [];
  const args: unknown[] = [];
  const parts = splitTopLevel(input);

  for (const part of parts) {
    const match = part.match(/^\s*([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);

    if (!match) {
      throw new Error(`Could not parse input assignment: ${part}`);
    }

    names.push(match[1]);
    args.push(evaluateLiteral(match[2]));
  }

  return { args, names };
};

const parseExpected = (output: string): ExpectedPattern => {
  const trimmed = output.trim();
  const prefixMatch = trimmed.match(/^length\s*=\s*(\d+),\s*[^=]*prefix\s*=\s*([\s\S]+)$/i);
  if (prefixMatch) {
    return {
      kind: 'prefix',
      length: Number(prefixMatch[1]),
      prefix: evaluateLiteral(prefixMatch[2]) as unknown[],
    };
  }

  const nodeMatch = trimmed.match(/^node with value\s+(.+)$/i);
  if (nodeMatch) {
    return { kind: 'node-value', value: evaluateLiteral(nodeMatch[1]) };
  }

  const solutionsMatch = trimmed.match(/^(\d+)\s+solutions?$/i);
  if (solutionsMatch) {
    return { kind: 'solutions', count: Number(solutionsMatch[1]) };
  }

  const assignmentParts = splitTopLevel(trimmed);
  if (assignmentParts.length > 1 && assignmentParts.every((part) => /^\s*[A-Za-z_$][\w$]*\s*=/.test(part))) {
    return {
      kind: 'assignments',
      values: Object.fromEntries(
        assignmentParts.map((part) => {
          const [, name, expression] = part.match(/^\s*([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/) || [];
          return [name, evaluateLiteral(expression)];
        }),
      ),
    };
  }

  const exactValues: unknown[] = [];
  for (const alternative of splitExpectedAlternatives(trimmed)) {
    try {
      exactValues.push(evaluateLiteral(alternative));
    } catch {
      // Text-only expectations are shown as manual review.
    }
  }

  return exactValues.length > 0 ? { kind: 'exact', values: exactValues } : { kind: 'manual' };
};

const stableStringify = (value: unknown): string => {
  if (value === undefined) return 'undefined';
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN';
  if (value === Infinity) return 'Infinity';
  if (value === -Infinity) return '-Infinity';
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`;

  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
};

const formatValue = (value: unknown) => {
  const formatted = stableStringify(value);
  return formatted === undefined ? String(value) : formatted;
};

const valuesEqual = (left: unknown, right: unknown) => stableStringify(left) === stableStringify(right);

const getObjectValue = (value: unknown, key: string) => {
  if (!value || typeof value !== 'object') return undefined;
  return (value as Record<string, unknown>)[key];
};

const compareResult = (
  expected: ExpectedPattern,
  result: unknown,
  argsAfter: unknown[],
): { status: RunStatus; actual: string } => {
  const firstArg = argsAfter[0];
  const candidates = [result, firstArg, argsAfter];

  if (expected.kind === 'manual') {
    return { status: 'review', actual: formatValue(result) };
  }

  if (expected.kind === 'exact') {
    const passed = expected.values.some((expectedValue) =>
      candidates.some((candidate) => valuesEqual(candidate, expectedValue)),
    );
    return { status: passed ? 'passed' : 'failed', actual: formatValue(result) };
  }

  if (expected.kind === 'prefix') {
    const mutatedPrefixMatches =
      Array.isArray(firstArg) &&
      firstArg.slice(0, expected.length).every((item, index) => valuesEqual(item, expected.prefix[index]));
    const lengthMatches = valuesEqual(result, expected.length) || valuesEqual(getObjectValue(result, 'length'), expected.length);
    const resultPrefix = getObjectValue(result, 'prefix');
    const objectPrefixMatches =
      Array.isArray(resultPrefix) && resultPrefix.every((item, index) => valuesEqual(item, expected.prefix[index]));
    const arrayPrefixMatches =
      Array.isArray(result) && result.slice(0, expected.length).every((item, index) => valuesEqual(item, expected.prefix[index]));

    return {
      status: (lengthMatches && mutatedPrefixMatches) || objectPrefixMatches || arrayPrefixMatches ? 'passed' : 'failed',
      actual: formatValue(result),
    };
  }

  if (expected.kind === 'node-value') {
    const passed =
      valuesEqual(result, expected.value) ||
      valuesEqual(getObjectValue(result, 'val'), expected.value) ||
      valuesEqual(getObjectValue(result, 'value'), expected.value);

    return { status: passed ? 'passed' : 'failed', actual: formatValue(result) };
  }

  if (expected.kind === 'solutions') {
    const passed =
      valuesEqual(result, expected.count) ||
      (Array.isArray(result) && result.length === expected.count) ||
      valuesEqual(getObjectValue(result, 'count'), expected.count);

    return { status: passed ? 'passed' : 'failed', actual: formatValue(result) };
  }

  const resultRecord = result && typeof result === 'object' ? (result as Record<string, unknown>) : null;
  const expectedValues = Object.values(expected.values);
  const passed =
    (resultRecord && Object.entries(expected.values).every(([key, value]) => valuesEqual(resultRecord[key], value))) ||
    (Array.isArray(result) && expectedValues.every((value, index) => valuesEqual(result[index], value)));

  return { status: passed ? 'passed' : 'failed', actual: formatValue(result) };
};

// C++ compares the actual return value, not unchanged input arguments. Only
// void functions on explicitly in-place practice problems may use mutated data.
const CPP_IN_PLACE = new Set([
  'arrays-rotate-array', 'arrays-move-zeroes', 'arrays-merge-sorted-arrays',
  'strings-reverse-string', 'matrix-rotate-matrix', 'matrix-set-matrix-zeroes',
  'matrix-game-of-life', 'searching-sorting-sort-colors',
  'searching-sorting-bubble-sort', 'searching-sorting-selection-sort',
  'searching-sorting-insertion-sort', 'searching-sorting-merge-sort',
  'searching-sorting-quick-sort', 'searching-sorting-heap-sort',
  'searching-sorting-counting-sort', 'searching-sorting-radix-sort',
]);

function compareCppResult(problemId: string, expected: ExpectedPattern, payload: ReturnType<typeof parseCppOutput>, input: ParsedAssignments) {
  const { result, argsAfter, returnedVoid } = payload;
  if (expected.kind === 'exact') {
    const actual = returnedVoid && CPP_IN_PLACE.has(problemId) ? argsAfter[0] : result;
    return { status: (!returnedVoid || CPP_IN_PLACE.has(problemId)) && expected.values.some(value => valuesEqual(value, actual)) ? 'passed' : 'failed', actual: formatValue(actual) } as const;
  }
  if (expected.kind === 'prefix') {
    const first = argsAfter[0];
    const passed = !returnedVoid && valuesEqual(result, expected.length) && Array.isArray(first) &&
      first.length >= expected.length && valuesEqual(first.slice(0, expected.length), expected.prefix);
    return { status: passed ? 'passed' : 'failed', actual: formatValue({ length: result, prefix: Array.isArray(first) ? first.slice(0, expected.length) : first }) } as const;
  }
  if (expected.kind === 'assignments' && returnedVoid) {
    const actual = Object.fromEntries(input.names.map((name, index) => [name, argsAfter[index]]));
    return compareResult(expected, actual, argsAfter);
  }
  return compareResult(expected, result, []);
}

function cppCaseError(testCase: CodeWarRoomTestCase, error: string, durationMs = 0): CaseRunResult {
  return { id: testCase.id, name: testCase.name, visibility: testCase.visibility,
    status: 'error', input: testCase.input, expected: testCase.output, actual: 'Execution error',
    durationMs, error, logs: [] };
}

const extractRunnableName = (code: string, fallback: string) => {
  const functionMatch = code.match(/function\s+([A-Za-z_$][\w$]*)\s*\(/);
  if (functionMatch) return functionMatch[1];

  const assignmentMatch = code.match(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);
  if (assignmentMatch) return assignmentMatch[1];

  return fallback;
};

const runCodeInWorker = (code: string, functionName: string, args: unknown[]): Promise<WorkerPayload> => {
  const workerSource = `
    const formatForLog = (value) => {
      if (typeof value === 'string') return value;
      try { return JSON.stringify(value); } catch { return String(value); }
    };

    self.onmessage = async (event) => {
      const started = performance.now();
      const { code, functionName, args } = event.data;
      const logs = [];
      const capturedConsole = {
        log: (...items) => logs.push(items.map(formatForLog).join(' ')),
        warn: (...items) => logs.push(items.map(formatForLog).join(' ')),
        error: (...items) => logs.push(items.map(formatForLog).join(' ')),
      };

      try {
        const module = { exports: {} };
        const exports = module.exports;
        const factory = new Function(
          'module',
          'exports',
          'console',
          '__functionName',
          code + "\\n; const __candidate = (() => { try { return eval(__functionName); } catch (_) { return undefined; } })(); return typeof __candidate === 'function' ? __candidate : (typeof module.exports === 'function' ? module.exports : module.exports.default);"
        );
        const fn = factory(module, exports, capturedConsole, functionName);

        if (typeof fn !== 'function') {
          throw new Error('No runnable function found. Keep the starter function name or export a function.');
        }

        const result = await fn(...args);
        self.postMessage({ ok: true, result, argsAfter: args, logs, durationMs: Math.round(performance.now() - started) });
      } catch (error) {
        self.postMessage({
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          logs,
          durationMs: Math.round(performance.now() - started),
        });
      }
    };
  `;

  const blobUrl = URL.createObjectURL(new Blob([workerSource], { type: 'application/javascript' }));
  const worker = new Worker(blobUrl);

  return new Promise((resolve) => {
    const timeoutId = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      resolve({
        ok: false,
        error: `Time Limit Exceeded after ${AUTO_RUN_TIMEOUT_MS}ms`,
        logs: [],
        durationMs: AUTO_RUN_TIMEOUT_MS,
      });
    }, AUTO_RUN_TIMEOUT_MS);

    worker.onmessage = (event: MessageEvent<WorkerPayload>) => {
      window.clearTimeout(timeoutId);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      resolve(event.data);
    };

    worker.onerror = (event) => {
      window.clearTimeout(timeoutId);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      resolve({
        ok: false,
        error: event.message || 'Runtime error',
        logs: [],
        durationMs: 0,
      });
    };

    worker.postMessage({ code, functionName, args });
  });
};

async function executeCase(
  code: string,
  functionName: string,
  testCase: CodeWarRoomTestCase,
): Promise<CaseRunResult> {
  const started = performance.now();

  try {
    const parsedInput = parseAssignments(testCase.input);
    const expected = parseExpected(testCase.output);
    const payload = await runCodeInWorker(code, functionName, structuredClone(parsedInput.args));

    if (!payload.ok) {
      return {
        id: testCase.id,
        name: testCase.name,
        visibility: testCase.visibility,
        status: 'error',
        input: testCase.input,
        expected: testCase.output,
        actual: 'Runtime error',
        durationMs: payload.durationMs || Math.round(performance.now() - started),
        error: (payload as WorkerErrorPayload).error,
        logs: payload.logs,
      };
    }

    const verdict = compareResult(expected, payload.result, payload.argsAfter);

    return {
      id: testCase.id,
      name: testCase.name,
      visibility: testCase.visibility,
      status: verdict.status,
      input: testCase.input,
      expected: testCase.output,
      actual: verdict.actual,
      durationMs: payload.durationMs,
      logs: payload.logs,
    };
  } catch (error) {
    return {
      id: testCase.id,
      name: testCase.name,
      visibility: testCase.visibility,
      status: 'error',
      input: testCase.input,
      expected: testCase.output,
      actual: 'Could not run case',
      durationMs: Math.round(performance.now() - started),
      error: error instanceof Error ? error.message : String(error),
      logs: [],
    };
  }
}

function CaseValue({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <pre className={cn('max-w-full whitespace-pre-wrap rounded-lg border border-border/70 bg-background p-3 font-mono text-xs leading-relaxed [overflow-wrap:anywhere]', className)}>{value}</pre>
    </div>
  );
}

function TestCaseBlock({ cases }: { cases: CodeWarRoomTestCase[] }) {
  return <div className="space-y-3">{cases.map((testCase, index) => (
    <section key={testCase.id} className="rounded-xl border border-border bg-muted/20 p-3.5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold"><TestTube2 className="h-4 w-4 text-primary" /> {testCase.name || `Case ${index + 1}`}</span>
        <Badge variant="outline" className="capitalize text-[10px]">{testCase.visibility}</Badge>
      </div>
      <div className="space-y-3"><CaseValue label="Input" value={testCase.input} /><CaseValue label="Expected output" value={testCase.output} /></div>
    </section>
  ))}</div>;
}

function RunResultsPanel({ summary, running, runScope, progress, stale, compiling }: {
  summary: RunSummary | null; running: boolean; runScope: RunScope; progress: { completed: number; total: number }; stale: boolean; compiling: boolean;
}) {
  const accepted = Boolean(summary && summary.total > 0 && summary.passed === summary.total && !summary.review && !summary.errors && !summary.failed);
  const hasReview = Boolean(summary && summary.review > 0 && !summary.failed && !summary.errors);
  return (
    <section aria-label="Test results console" className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><TerminalSquare className="h-4 w-4 text-primary" /> Test results</h3>
        <span className="text-xs text-muted-foreground">{running ? (compiling ? 'Compiling' : 'Running') : summary ? (summary.scope === 'submit' ? 'All tests' : 'Public tests') : 'Ready'}</span>
      </div>
      {running ? (
        <div role="status" className="space-y-3 p-4">
          <p className="flex items-center gap-2 text-sm font-medium"><Loader2 className="h-4 w-4 animate-spin text-primary" /> {compiling ? 'Loading C++ compiler and compiling your solution…' : runScope === 'submit' ? 'Checking all practice tests…' : 'Running public tests…'}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={Math.max(progress.total, 1)} aria-valuenow={progress.completed}>
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress.total ? (progress.completed / progress.total) * 100 : 0}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{progress.completed} of {progress.total} completed</p>
        </div>
      ) : !summary ? (
        <div className="flex items-center gap-3 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Play className="h-4 w-4" /></span>
          <div><p className="text-sm font-medium">Run your solution</p><p className="mt-1 text-xs text-muted-foreground">Results, expected output and console messages will appear here.</p></div>
        </div>
      ) : (
        <div className="space-y-3 p-4">
          <div role="status" className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5',
            accepted ? 'border-success/30 bg-success/10' : hasReview ? 'border-warning/30 bg-warning/10' : 'border-destructive/30 bg-destructive/10')}>
            <div className="flex items-center gap-2.5">
              {accepted ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> : hasReview ? <AlertCircle className="h-6 w-6 shrink-0 text-warning" /> : <XCircle className="h-6 w-6 shrink-0 text-destructive" />}
              <div>
                <p className="font-semibold">{accepted ? (summary.scope === 'submit' ? 'Accepted' : 'Public tests passed') : hasReview ? 'Manual review needed' : summary.errors > 0 ? 'Execution error' : 'Wrong answer'}</p>
                <p className="text-xs text-muted-foreground">{summary.passed} of {summary.total} passed · {summary.durationMs} ms</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="border-success/40 text-success">{summary.passed} passed</Badge>
              {summary.failed > 0 && <Badge variant="outline" className="border-destructive/40 text-destructive">{summary.failed} failed</Badge>}
              {summary.errors > 0 && <Badge variant="outline" className="border-destructive/40 text-destructive">{summary.errors} errors</Badge>}
              {summary.review > 0 && <Badge variant="outline" className="border-warning/40 text-warning">{summary.review} review</Badge>}
            </div>
          </div>
          {stale && <p className="text-xs text-muted-foreground">Your code has changed since this run. Run it again to check the latest version.</p>}
          {summary.results.map(result => (
            <details key={result.id} open={result.status !== 'passed' ? true : undefined} className="group rounded-xl border border-border bg-background/50">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 rounded-xl px-3 py-3 text-xs font-medium hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                {result.status === 'passed' ? <CheckCircle2 className="h-4 w-4 text-success" /> : result.status === 'review' ? <AlertCircle className="h-4 w-4 text-warning" /> : <XCircle className="h-4 w-4 text-destructive" />}
                <span className="min-w-0 flex-1 break-words">{result.name}</span><Badge variant="outline" className="capitalize text-[10px]">{result.visibility}</Badge>
                <span className="text-muted-foreground">{result.durationMs} ms</span><ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-3 border-t border-border p-3">
                <CaseValue label="Input" value={result.input} />
                <div className="grid gap-3 sm:grid-cols-2"><CaseValue label="Expected output" value={result.expected} /><CaseValue label="Your output" value={result.error || result.actual} className={result.status === 'passed' ? 'text-success' : result.status === 'review' ? 'text-warning' : 'text-destructive'} /></div>
                {result.logs.length > 0 && <CaseValue label="Console output" value={result.logs.join('\n')} />}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

const fileExtensions: Record<CodeEditorLanguage, string> = { javascript: 'js', typescript: 'ts', python: 'py', java: 'java', cpp: 'cpp', c: 'c' };

export default function CodeWarRoomPage() {
  const {user}=useFirebaseAuth();
  return user?<WarRoom uid={user.uid} key={user.uid}/>:null;
}
function WarRoom({uid}:{uid:string}) {
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [companyId, setCompanyId] = useState('all');
  const [difficulty, setDifficulty] = useState<'all' | CodeWarRoomDifficulty>('all');
  const [selectedId, setSelectedId] = useState(CODE_WAR_ROOM_PROBLEMS[0]?.id || '');
  const [selectedLanguage, setSelectedLanguage] = useState<CodeEditorLanguage>('javascript');
  const [revealPrivate, setRevealPrivate] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [lastRunCode, setLastRunCode] = useState('');
  const [runScope, setRunScope] = useState<RunScope>('public');
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [bankOpen, setBankOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'problem' | 'editor'>('problem');
  const [focusMode, setFocusMode] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>(()=>Object.fromEntries(readPracticeRecords(uid).filter(r=>r.source==='War-Room').map(r=>[r.id+':'+r.language,r.code])));
  const [solved, setSolved] = useState<Set<string>>(() => new Set(readPracticeRecords(uid).filter(r=>r.source==='War-Room'&&r.submitted?.status==='Accepted').map(r=>r.id)));
  const running = useRef(false);

  const filteredProblems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const selectedCompany = CODE_WAR_ROOM_COMPANIES.find(company => company.id === companyId);
    return CODE_WAR_ROOM_PROBLEMS.filter(problem =>
      (categoryId === 'all' || problem.categoryId === categoryId) &&
      (companyId === 'all' || Boolean(selectedCompany && problem.companyTags.includes(selectedCompany.label))) &&
      (difficulty === 'all' || problem.difficulty === difficulty) &&
      (!normalizedQuery || [problem.title, problem.categoryTitle, ...problem.tags, ...problem.companyTags].some(value => value.toLowerCase().includes(normalizedQuery)))
    );
  }, [categoryId, companyId, difficulty, query]);

  const selectedProblem = CODE_WAR_ROOM_PROBLEMS.find(problem => problem.id === selectedId) || CODE_WAR_ROOM_PROBLEMS[0];
  const selectedIndex = CODE_WAR_ROOM_PROBLEMS.findIndex(problem => problem.id === selectedProblem.id);
  const languageConfig = CODE_EDITOR_LANGUAGES.find(language => language.id === selectedLanguage) || CODE_EDITOR_LANGUAGES[0];
  const cppConfig = useMemo(() => {
    if (selectedLanguage !== 'cpp') return null;
    try {
      const tests = [...selectedProblem.publicTestCases, ...selectedProblem.privateTestCases];
      const parsed = tests.map(test => parseAssignments(test.input));
      if (parsed.some(test => !valuesEqual(test.names, selectedProblem.parameters))) throw new Error('The cases need a problem-specific C++ adapter.');
      const plan = makeCppPlan(selectedProblem.functionName, selectedProblem.parameters, parsed.map(test => test.args));
      const expectedValues = tests.flatMap(test => {
        const pattern = parseExpected(test.output);
        if (pattern.kind === 'exact') return pattern.values.slice(0, 1);
        if (pattern.kind === 'prefix') return [pattern.length];
        if (pattern.kind === 'node-value') return [pattern.value];
        if (pattern.kind === 'solutions') return [pattern.count];
        return [];
      });
      return { plan, starter: cppStarter(plan, expectedValues), error: null };
    } catch (error) {
      return { plan: null, starter: null, error: error instanceof Error ? error.message : 'Unsupported test data.' };
    }
  }, [selectedProblem, selectedLanguage]);
  const currentStarterCode = cppConfig?.starter ?? buildLanguageStarterCode(selectedProblem, selectedLanguage);
  const draftKey = `${selectedProblem.id}:${selectedLanguage}`;
  const code = drafts[draftKey] ?? currentStarterCode;
  const canRunSelectedLanguage = languageConfig.runnable && (selectedLanguage !== 'cpp' || !!cppConfig?.plan);
  const difficultyCounts = useMemo(() => CODE_WAR_ROOM_PROBLEMS.reduce((counts, problem) => {
    counts[problem.difficulty] += 1;
    return counts;
  }, { Easy: 0, Medium: 0, Hard: 0 } as Record<CodeWarRoomDifficulty, number>), []);

  useEffect(() => {
    if (!focusMode) return;
    const exit = (event: KeyboardEvent) => { if (event.key === 'Escape') setFocusMode(false); };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [focusMode]);

  function chooseProblem(id: string) {
    if (running.current) return;
    setSelectedId(id);
    setRunSummary(null);
    setRevealPrivate(false);
    setBankOpen(false);
    setFocusMode(false);
    setMobileTab('problem');
  }
  function chooseLanguage(value: string) {
    if (running.current) return;
    setSelectedLanguage(value as CodeEditorLanguage);
    setRunSummary(null);
  }
  function changeCode(value: string) {
    if (running.current) return;
    savePracticeDraft(uid,'War-Room',selectedProblem.id,selectedLanguage,value);
    setDrafts(previous => previous[draftKey] === value ? previous : { ...previous, [draftKey]: value });
  }
  async function handleRun(scope: RunScope) {
    if (running.current || !canRunSelectedLanguage) return;
    const cases = scope === 'submit' ? [...selectedProblem.publicTestCases, ...selectedProblem.privateTestCases] : selectedProblem.publicTestCases;
    running.current = true;
    setRunScope(scope);
    setProgress({ completed: 0, total: cases.length });
    setIsRunning(true);
    setRunSummary(null);
    setLastRunCode(code);
    try {
      const started = performance.now();
      const runnableName = extractRunnableName(code, selectedProblem.functionName);
      const results: CaseRunResult[] = [];
      if (selectedLanguage === 'cpp' && cppConfig?.plan) {
        const indexes = cases.map((_, index) => index);
        let compiled: Awaited<ReturnType<typeof compileCpp>> | null = null;
        setCompiling(true);
        try {
          compiled = await compileCpp(buildCppSource(code, cppConfig.plan, indexes));
          if (!compiled.module) {
            const diagnostics = compiled.diagnostics || 'Compilation failed without diagnostics.';
            results.push(...cases.map(testCase => cppCaseError(testCase, diagnostics)));
          }
        } catch (error) {
          results.push(...cases.map(testCase => cppCaseError(testCase, error instanceof Error ? error.message : String(error))));
        } finally { setCompiling(false); }
        if (compiled?.module) {
          for (let index = 0; index < cases.length; index++) {
            const testCase = cases[index];
            try {
              const run = await executeCpp(compiled.module, index);
              if (run.error) {
                results.push(cppCaseError(testCase, [run.error, run.stderr, run.stdout.slice(0, 4000)].filter(Boolean).join('\n'), run.durationMs));
              } else {
                const payload = parseCppOutput(run.stdout);
                const verdict = compareCppResult(selectedProblem.id, parseExpected(testCase.output), payload, parseAssignments(testCase.input));
                results.push({ ...cppCaseError(testCase, '', run.durationMs), ...verdict, error: undefined,
                  logs: [...payload.logs, ...(run.stderr ? [run.stderr] : []), ...(compiled.diagnostics.trim() ? [compiled.diagnostics] : [])] });
              }
            } catch (error) {
              results.push(cppCaseError(testCase, error instanceof Error ? error.message : String(error)));
            }
            setProgress({ completed: results.length, total: cases.length });
          }
        }
        setProgress({ completed: results.length, total: cases.length });
      } else {
        for (const testCase of cases) {
          results.push(await executeCase(code, runnableName, testCase));
          setProgress({ completed: results.length, total: cases.length });
        }
      }
      const summary = {
        scope, total: results.length, passed: results.filter(result => result.status === 'passed').length,
        failed: results.filter(result => result.status === 'failed').length, errors: results.filter(result => result.status === 'error').length,
        review: results.filter(result => result.status === 'review').length,
        durationMs: Math.round(performance.now() - started), results,
      };
      setRunSummary(summary);
      const accepted=summary.total>0&&summary.passed===summary.total&&!summary.review&&!summary.errors&&!summary.failed;
      recordActivity(uid,{section:'war-room',kind:scope==='submit'?'practice':'run',item:selectedProblem.id,title:selectedProblem.title,attempted:scope==='submit'?1:0,correct:scope==='submit'&&!summary.review?(accepted?1:0):null,accepted:scope==='submit'&&accepted});
      if(scope==='submit' && summary.passed!==summary.total) savePracticeDraft(uid,'War-Room',selectedProblem.id,selectedLanguage,code,'Submitted: '+summary.passed+'/'+summary.total+' cases');
      if (scope === 'submit' && summary.total > 0 && summary.passed === summary.total && !summary.review && !summary.errors && !summary.failed) {
        savePracticeDraft(uid,'War-Room',selectedProblem.id,selectedLanguage,code,'Accepted');
        setSolved(previous => new Set(previous).add(selectedProblem.id));
      }
    } finally {
      running.current = false;
      setIsRunning(false);
      setCompiling(false);
    }
  }

  const resetFilters = () => { setQuery(''); setCategoryId('all'); setCompanyId('all'); setDifficulty('all'); };

  return (
    <div className="min-w-0 bg-background pb-24 md:pb-8">
      <div className="mx-auto max-w-[1660px] space-y-4 px-3 py-4 sm:px-6 lg:py-6">
        <header className="relative overflow-hidden rounded-2xl border border-indigo-400/20 bg-[#11182b] px-4 py-5 text-slate-100 shadow-lg sm:px-6">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.24),transparent_58%)]" />
          <div className="relative flex flex-col gap-5 2xl:flex-row 2xl:items-center 2xl:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-violet-400/40 bg-violet-500/20 text-violet-200"><Swords className="h-6 w-6" /></span>
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Code War Room</h1>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">Practice placement coding, test solutions and sharpen your problem-solving skills.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:min-w-[470px]">
              {[
                { value: CODE_WAR_ROOM_TOTALS.questions, label: 'Problems' },
                { value: CODE_WAR_ROOM_TOTALS.categories, label: 'Topics' },
                { value: CODE_WAR_ROOM_TOTALS.companies, label: 'Company sets' },
                { value: solved.size, label: 'Solved this session' },
              ].map(({ value, label }) => (
                <div key={label} className="min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                  <p className="text-xl font-bold tabular-nums">{value}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-slate-300">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Sheet open={bankOpen} onOpenChange={setBankOpen}>
              <SheetTrigger asChild>
                <Button type="button" variant="outline" disabled={isRunning} className="gap-2 rounded-lg font-semibold">
                  <ListFilter className="h-4 w-4 text-primary" /> Problem bank <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs">{CODE_WAR_ROOM_TOTALS.questions}</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex h-[100dvh] w-full max-w-[460px] flex-col gap-0 p-0 sm:max-w-[460px]">
                <SheetHeader className="shrink-0 border-b border-border px-4 py-5 pr-11 text-left">
                  <SheetTitle>Problem bank</SheetTitle>
                  <SheetDescription>Find a practice problem by topic, company set or difficulty.</SheetDescription>
                </SheetHeader>
                <div className="shrink-0 space-y-3 border-b border-border p-4">
                  <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search problems" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search problems…" className="pl-9" /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <Select value={categoryId} onValueChange={setCategoryId}><SelectTrigger aria-label="Filter by topic"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All topics</SelectItem>{CODE_WAR_ROOM_CATEGORIES.map(category => <SelectItem key={category.id} value={category.id}>{category.title} ({category.questions.length})</SelectItem>)}</SelectContent></Select>
                    <Select value={companyId} onValueChange={setCompanyId}><SelectTrigger aria-label="Filter by company set"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All company sets</SelectItem>{CODE_WAR_ROOM_COMPANIES.map(company => <SelectItem key={company.id} value={company.id}>{company.label}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter difficulty">
                    {(['all', 'Easy', 'Medium', 'Hard'] as const).map(value => <button key={value} type="button" aria-pressed={difficulty === value} onClick={() => setDifficulty(value)}
                      className={cn('rounded-lg border px-2.5 py-2 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary', difficulty === value ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border hover:bg-muted')}>
                      {value === 'all' ? 'All levels' : `${value} ${difficultyCounts[value]}`}
                    </button>)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
                  <p className="text-xs font-medium text-muted-foreground">{filteredProblems.length} matching problems</p>
                  <button type="button" onClick={resetFilters} className="rounded px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10">Clear filters</button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2" aria-label="Problem list">
                  {filteredProblems.map(problem => <button key={problem.id} type="button" aria-current={problem.id === selectedId ? 'true' : undefined} disabled={isRunning} onClick={() => chooseProblem(problem.id)}
                    className={cn('mb-1 flex w-full min-w-0 items-start gap-2.5 rounded-xl border px-3 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50',
                      problem.id === selectedId ? 'border-primary/40 bg-primary/10' : 'border-transparent hover:border-border hover:bg-muted/60')}>
                    {solved.has(problem.id) ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <span className="mt-0.5 w-5 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{problem.order}.</span>}
                    <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{problem.title}</p><p className="mt-1 truncate text-xs text-muted-foreground">{problem.categoryTitle}</p></div>
                    <Badge variant="outline" className={cn('shrink-0', difficultyStyles[problem.difficulty])}>{problem.difficulty}</Badge>
                  </button>)}
                  {!filteredProblems.length && <div className="p-8 text-center"><Search className="mx-auto mb-3 h-6 w-6 text-muted-foreground" /><p className="text-sm font-medium">No matching problems</p><button type="button" className="mt-2 text-xs font-semibold text-primary" onClick={resetFilters}>Reset filters</button></div>}
                </div>
              </SheetContent>
            </Sheet>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" aria-label="Previous problem" disabled={isRunning || selectedIndex <= 0} onClick={() => chooseProblem(CODE_WAR_ROOM_PROBLEMS[selectedIndex - 1].id)}><ArrowLeft className="h-4 w-4" /></Button>
              <span className="text-xs font-medium tabular-nums text-muted-foreground">{selectedIndex + 1} / {CODE_WAR_ROOM_TOTALS.questions}</span>
              <Button type="button" variant="ghost" size="icon" aria-label="Next problem" disabled={isRunning || selectedIndex >= CODE_WAR_ROOM_PROBLEMS.length - 1} onClick={() => chooseProblem(CODE_WAR_ROOM_PROBLEMS[selectedIndex + 1].id)}><ArrowRight className="h-4 w-4" /></Button>
            </div>
          </div>
          <span className="hidden items-center gap-1.5 px-2 text-xs text-muted-foreground sm:flex"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> Browser practice · local drafts</span>
        </div>

        {!focusMode && <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/60 p-1 xl:hidden" role="group" aria-label="Workspace view">
          <button type="button" aria-pressed={mobileTab === 'problem'} onClick={() => setMobileTab('problem')} className={cn('flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary', mobileTab === 'problem' ? 'bg-card shadow-sm' : 'text-muted-foreground')}><BookOpen className="h-4 w-4" /> Problem</button>
          <button type="button" aria-pressed={mobileTab === 'editor'} onClick={() => setMobileTab('editor')} className={cn('flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary', mobileTab === 'editor' ? 'bg-card shadow-sm' : 'text-muted-foreground')}><Code2 className="h-4 w-4" /> Editor</button>
        </div>}
        <div className={cn('grid min-w-0 items-start gap-4', !focusMode && 'xl:grid-cols-[minmax(300px,0.91fr)_minmax(0,1.35fr)]')}>
          <section className={cn('min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm', focusMode ? 'hidden' : mobileTab === 'problem' ? 'block' : 'hidden xl:block')}>
            <div className="space-y-3 border-b border-border p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={difficultyStyles[selectedProblem.difficulty]}>{selectedProblem.difficulty}</Badge>
                <span className="text-xs font-medium text-muted-foreground">{selectedProblem.categoryTitle}</span>
                {solved.has(selectedProblem.id) && <Badge className="border-success/30 bg-success/10 text-success hover:bg-success/10"><Trophy className="mr-1 h-3 w-3" /> Solved</Badge>}
              </div>
              <h2 className="break-words text-xl font-bold tracking-tight sm:text-2xl">{selectedProblem.title}</h2>
              <div className="flex flex-wrap items-center gap-1.5">{selectedProblem.companyTags.map(tag => <Badge key={tag} variant="secondary" className="text-[10px]">{tag}</Badge>)}</div>
            </div>
            <Tabs key={selectedId} defaultValue="description">
              <div className="border-b border-border px-3 pt-3"><TabsList className="grid h-auto w-full grid-cols-2"><TabsTrigger value="description" className="gap-1.5 py-2"><BookOpenCheck className="h-4 w-4" /> Statement</TabsTrigger><TabsTrigger value="tests" className="gap-1.5 py-2"><TestTube2 className="h-4 w-4" /> Tests</TabsTrigger></TabsList></div>
              <div className="max-h-none overflow-y-auto xl:max-h-[calc(100dvh-16rem)] xl:min-h-[340px]">
                <TabsContent value="description" className="m-0 space-y-5 p-4 sm:p-5">
                  <div><h3 className="mb-2 text-sm font-semibold">Problem statement</h3><p className="whitespace-pre-wrap text-sm leading-7 text-foreground/90">{selectedProblem.prompt}</p></div>
                  <CaseValue label="Function signature" value={`${selectedProblem.functionName}(${selectedProblem.parameters.join(', ')})`} className="text-primary" />
                  <div><h3 className="mb-3 text-sm font-semibold">Examples</h3><TestCaseBlock cases={selectedProblem.publicTestCases} /></div>
                  <div><h3 className="mb-2 text-sm font-semibold">Constraints</h3><ul className="space-y-2">{selectedProblem.constraints.map(constraint => <li key={constraint} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{constraint}</li>)}</ul></div>
                  <div className="flex flex-wrap gap-1.5">{selectedProblem.tags.map(tag => <Badge variant="outline" key={tag}>{tag}</Badge>)}</div>
                </TabsContent>
                <TabsContent value="tests" className="m-0 space-y-5 p-4 sm:p-5">
                  <div><h3 className="mb-3 text-sm font-semibold">Public test cases ({selectedProblem.publicTestCases.length})</h3><TestCaseBlock cases={selectedProblem.publicTestCases} /></div>
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Additional cases ({selectedProblem.privateTestCases.length})</h3><Button variant="outline" size="sm" type="button" onClick={() => setRevealPrivate(value => !value)}>{revealPrivate ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{revealPrivate ? 'Hide' : 'Reveal'}</Button></div>
                    {revealPrivate ? <TestCaseBlock cases={selectedProblem.privateTestCases} /> : <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center"><LockKeyhole className="mx-auto mb-2 h-5 w-5 text-muted-foreground" /><p className="text-xs text-muted-foreground">Additional practice cases run on Submit. Reveal them when you need help debugging; they are not secret assessment tests.</p></div>}
                  </div>
                </TabsContent>
              </div>
            </Tabs>
            <div className="border-t border-border p-3 xl:hidden"><Button type="button" className="w-full gap-2" onClick={() => setMobileTab('editor')}>Open editor <ChevronRight className="h-4 w-4" /></Button></div>
          </section>

          <section className={cn('min-w-0 space-y-3', focusMode || mobileTab === 'editor' ? 'block' : 'hidden xl:block')}>
            <div className="overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2 text-sm font-semibold"><Code2 className="h-4 w-4 text-primary" /> Solution editor</h2>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{selectedProblem.title}</p>
                </div>
                <Select value={selectedLanguage} onValueChange={chooseLanguage} disabled={isRunning}>
                  <SelectTrigger aria-label="Choose language" className="w-[148px] rounded-lg"><SelectValue /></SelectTrigger>
                  <SelectContent>{CODE_EDITOR_LANGUAGES.map(language => <SelectItem key={language.id} value={language.id}>{language.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <WarRoomEditor code={code} language={selectedLanguage} fileName={`solution.${fileExtensions[selectedLanguage]}`} onChange={changeCode} onRun={() => void handleRun('public')}
                onReset={() => { if (!isRunning && code !== currentStarterCode) setResetOpen(true); }} readOnly={isRunning} canRun={canRunSelectedLanguage}
                focusMode={focusMode} onFocusMode={() => { setFocusMode(value => !value); setMobileTab('editor'); }} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => void handleRun('public')} disabled={isRunning || !canRunSelectedLanguage} className="gap-2 rounded-lg">
                    {isRunning && runScope === 'public' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 text-success" />} Run public
                  </Button>
                  <Button type="button" onClick={() => void handleRun('submit')} disabled={isRunning || !canRunSelectedLanguage} className="gap-2 rounded-lg">
                    {isRunning && runScope === 'submit' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Submit solution
                  </Button>
                </div>
                <span className="text-[11px] text-muted-foreground">{canRunSelectedLanguage ? 'Ctrl / ⌘ + Enter to run' : 'Template only'}</span>
              </div>
              {!canRunSelectedLanguage && <div className="mt-3 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-foreground"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><p>{selectedLanguage === 'cpp' ? `C++ needs a custom adapter for this problem: ${cppConfig?.error || 'unsupported test data'} Choose another problem or JavaScript.` : `${languageConfig.label} is currently editing-only. Choose JavaScript or C++ to run or submit supported problems.`}</p></div>}
              {selectedLanguage === 'cpp' && canRunSelectedLanguage && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">C++17 runs locally using Clang/WebAssembly. Keep the Solution class and provided function name; the test harness supplies arguments automatically. No main() needed. The first run downloads the compiler (about 90 MB uncompressed); later runs use the browser cache. Tree and linked-list examples use the displayed array representation.</p>}
            </div>
            <RunResultsPanel summary={runSummary} compiling={compiling} running={isRunning} runScope={runScope} progress={progress} stale={!!runSummary && lastRunCode !== code} />
          </section>
        </div>
      </div>
      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent className="w-[calc(100%_-_2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader><AlertDialogTitle>Restore starter code?</AlertDialogTitle><AlertDialogDescription>Your current draft for this problem and language will be replaced. Other drafts are kept.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (!running.current) { changeCode(currentStarterCode); setRunSummary(null); } }}>Restore starter</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

