import { useEffect, useRef, useState } from 'react';
import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react';
import { Check, Code2, Copy, Loader2, Maximize2, Minimize2, RotateCcw, WrapText } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
  code: string;
  language: string;
  fileName: string;
  onChange: (value: string) => void;
  onRun: () => void;
  onReset: () => void;
  readOnly: boolean;
  canRun: boolean;
  focusMode: boolean;
  onFocusMode: () => void;
};

const defineTheme: BeforeMount = monaco => {
  monaco.editor.defineTheme('preptrack-war-room', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#101521',
      'editor.foreground': '#dbe4f4',
      'editorLineNumber.foreground': '#66748d',
      'editorLineNumber.activeForeground': '#c5b5ff',
      'editor.lineHighlightBackground': '#1a2232',
      'editor.selectionBackground': '#5746a86b',
      'editorCursor.foreground': '#c4b5fd',
      'editorIndentGuide.background1': '#283347',
    },
  });
};

export function WarRoomEditor({ code, language, fileName, onChange, onRun, onReset, readOnly, canRun, focusMode, onFocusMode }: Props) {
  const [wrap, setWrap] = useState(false);
  const [plain, setPlain] = useState(false);
  const [ready, setReady] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [cursor, setCursor] = useState({ lineNumber: 1, column: 1 });
  const latest = useRef({ onRun, canRun, readOnly });
  latest.current = { onRun, canRun, readOnly };
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  // A working plain editor remains available even if the Monaco download is blocked.
  useEffect(() => {
    if (ready || plain) return;
    const timeout = setTimeout(() => setPlain(true), 10000);
    return () => clearTimeout(timeout);
  }, [ready, plain]);

  const handleMount: OnMount = (editor, monaco) => {
    setReady(true);
    const pos = editor.getPosition();
    if (pos) setCursor(pos);
    editor.onDidChangeCursorPosition(event => setCursor(event.position));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      const current = latest.current;
      if (current.canRun && !current.readOnly) current.onRun();
    });
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
    } catch { setCopyState('failed'); }
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState('idle'), 2000);
  }

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#303b51] bg-[#101521] text-slate-200 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#303b51] bg-[#1a2232] px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-2 rounded-lg bg-[#101521] px-2.5 py-2 text-xs font-medium text-slate-200">
          <Code2 className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          <span className="truncate font-mono">{fileName}</span>
        </div>
        <div className="flex flex-wrap items-center gap-0.5 text-slate-300">
          <button type="button" onClick={() => setWrap(v => !v)} aria-label="Toggle word wrap" aria-pressed={wrap} title="Word wrap"
            className={cn('grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-violet-300', wrap && 'bg-violet-500/20 text-violet-200')}>
            <WrapText className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => void copy()} aria-label="Copy code" title="Copy code" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-violet-300">
            {copyState === 'copied' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onReset} disabled={readOnly} aria-label="Restore starter code" title="Reset to starter" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-violet-300 disabled:opacity-40">
            <RotateCcw className="h-4 w-4" />
          </button>
          <button type="button" onClick={onFocusMode} aria-label={focusMode ? 'Exit editor focus mode' : 'Focus editor'} title={focusMode ? 'Exit focus mode' : 'Focus editor'} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-violet-300">
            {focusMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div className={cn('relative w-full min-w-0', focusMode ? 'h-[min(68dvh,760px)] min-h-[300px]' : 'h-[420px] sm:h-[470px]')}>
        {plain ? (
          <textarea aria-label="Solution code (plain editor)" value={code} onChange={event => onChange(event.target.value)}
            readOnly={readOnly} spellCheck={false} wrap={wrap ? 'soft' : 'off'}
            onSelect={event => {
              const el = event.currentTarget;
              const lines = el.value.slice(0, el.selectionStart).split('\n');
              setCursor({ lineNumber: lines.length, column: lines[lines.length - 1].length + 1 });
            }}
            onKeyDown={event => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                if (canRun && !readOnly) onRun();
              }
            }}
            className="h-full w-full resize-none bg-[#101521] p-4 font-mono text-sm leading-6 text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-300" />
        ) : (
          <Editor height="100%" language={language} value={code} beforeMount={defineTheme} onMount={handleMount}
            onChange={value => onChange(value ?? '')} theme="preptrack-war-room"
            options={{
              ariaLabel: 'Solution code', readOnly, fontSize: 14, lineHeight: 23, tabSize: 4, insertSpaces: true,
              automaticLayout: true, minimap: { enabled: false }, scrollBeyondLastLine: false,
              wordWrap: wrap ? 'on' : 'off', bracketPairColorization: { enabled: true },
              renderLineHighlight: 'all', padding: { top: 12, bottom: 12 },
              fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace", folding: true,
              overviewRulerBorder: false, accessibilitySupport: 'auto',
            }}
            loading={<div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center text-sm text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin text-violet-300" /> Loading code editor…
              <button type="button" onClick={() => setPlain(true)} className="rounded-lg border border-slate-600 px-3 py-2 text-xs hover:bg-slate-800">Use plain editor</button>
            </div>} />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#303b51] bg-[#1a2232] px-3 py-2 font-mono text-[11px] text-slate-300">
        <div className="flex items-center gap-2">
          <span>Ln {cursor.lineNumber}, Col {cursor.column}</span><span className="text-slate-500">·</span>
          <span>{code.split('\n').length} lines</span>
        </div>
        <div className="flex items-center gap-3">
          {copyState !== 'idle' && <span role="status">{copyState === 'copied' ? 'Copied' : 'Copy unavailable'}</span>}
          <button type="button" onClick={() => { setReady(false); setPlain(v => !v); }} className="rounded text-violet-300 hover:underline focus-visible:ring-2 focus-visible:ring-violet-300">
            {plain ? 'Syntax editor' : 'Plain editor'}
          </button>
          <span>UTF-8</span>
        </div>
      </div>
    </div>
  );
}
