import React, { useRef } from "react";
import Editor, { type BeforeMount, type OnMount } from "@monaco-editor/react";
import { Language } from "../types";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RotateCcw, Copy, Check, Play, Sparkles, Maximize2, Minimize2, Code2, WrapText, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const editorTheme: BeforeMount = monaco => {
  monaco.editor.defineTheme("preptrack-coding-lab", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#101521",
      "editor.foreground": "#dbe4f4",
      "editorLineNumber.foreground": "#6d7b92",
      "editorLineNumber.activeForeground": "#c5b5ff",
      "editor.lineHighlightBackground": "#1a2232",
      "editor.selectionBackground": "#5746a86b",
      "editorCursor.foreground": "#c4b5fd",
    },
  });
};

interface CodeEditorProps {
  code: string;
  onChange: (value: string) => void;
  language: Language;
  onLanguageChange?: (lang: Language) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  onOpenAIGenerate?: () => void;
  onReset?: () => void;
  isRunning?: boolean;
  isSubmitting?: boolean;
  readOnly?: boolean;
  allowLanguageChange?: boolean;
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  problemTitle?: string;
  statusBadge?: React.ReactNode;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  onChange,
  language,
  onLanguageChange,
  onRun,
  onSubmit,
  onOpenAIGenerate,
  onReset,
  isRunning = false,
  isSubmitting = false,
  readOnly = false,
  allowLanguageChange = true,
  isFocusMode = false,
  onToggleFocusMode,
  problemTitle,
  statusBadge,
}) => {
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);
  const [wordWrap, setWordWrap] = React.useState(false);
  const [cursor, setCursor] = React.useState({ lineNumber: 1, column: 1 });
  const latestRun = useRef({ onRun, isRunning, isSubmitting });
  latestRun.current = { onRun, isRunning, isSubmitting };
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(copyTimer.current), []);

  // Map our internal language identifier to Monaco's syntax language
  const monacoLanguage = React.useMemo(() => {
    switch (language) {
      case "cpp":
        return "cpp";
      case "java":
        return "java";
      case "python":
        return "python";
      case "javascript":
        return "javascript";
      default:
        return "plaintext";
    }
  }, [language]);

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    const initial = editor.getPosition();
    if (initial) setCursor(initial);
    editor.onDidChangeCursorPosition(event => setCursor(event.position));

    // Keyboard Shortcuts: Ctrl/Cmd + Enter -> Run Code
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      const current = latestRun.current;
      if (current.onRun && !current.isRunning && !current.isSubmitting) current.onRun();
    });

    // Keyboard Shortcuts: Ctrl/Cmd + S -> Save draft notification
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      toast({
        title: "Draft up to date",
        description: "Your changes are held in the current workspace.",
      });
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast({ title: "Copied to clipboard" });
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Clipboard unavailable", description: "Select and copy the code manually." });
    }
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-[#303b51] bg-[#101521] text-slate-200 shadow-sm">
      {/* Editor Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#303b51] bg-[#1a2232] px-2.5 py-2 text-xs text-slate-300 select-none">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/15 text-violet-300" aria-hidden="true"><Code2 className="h-4 w-4" /></span>
          {isFocusMode && problemTitle && (
            <div className="flex items-center gap-2 truncate mr-2">
              <span className="font-semibold text-slate-100 truncate max-w-[220px] sm:max-w-[340px]">
                {problemTitle}
              </span>
              {statusBadge}
            </div>
          )}

          {allowLanguageChange ? (
            <Select
              value={language}
              onValueChange={(val) => onLanguageChange?.(val as Language)}
            >
              <SelectTrigger className="h-8 w-28 sm:w-36 rounded-lg border-[#303b51] bg-[#101521] text-xs text-slate-100 font-mono">
                <SelectValue placeholder="Language" />
              </SelectTrigger>
              <SelectContent className="border-[#303b51] bg-[#1a2232] text-slate-100">
                <SelectItem value="cpp">C++ (GCC)</SelectItem>
                <SelectItem value="java">Java (OpenJDK)</SelectItem>
                <SelectItem value="python">Python 3</SelectItem>
                <SelectItem value="javascript">JavaScript (Node)</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <span className="rounded-lg border border-violet-400/30 bg-violet-500/10 px-2 py-1 font-mono font-semibold uppercase text-violet-200">
              {language}
            </span>
          )}

          {!isFocusMode && (
            <span className="hidden xl:inline text-xs text-slate-400 border-l border-[#303b51] pl-2">
              Ctrl+Enter to Run
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <Button type="button" variant="ghost" size="sm" aria-label="Toggle word wrap" aria-pressed={wordWrap}
            title="Toggle word wrap" onClick={() => setWordWrap(value => !value)}
            className={`h-8 w-8 rounded-lg p-0 hover:bg-slate-700 hover:text-slate-100 ${wordWrap ? "bg-violet-500/20 text-violet-200" : "text-slate-300"}`}>
            <WrapText className="h-4 w-4" />
          </Button>
          {onOpenAIGenerate && !isFocusMode && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenAIGenerate}
              className="h-8 rounded-lg border-violet-400/30 bg-violet-500/15 px-2 text-xs text-violet-200 hover:bg-violet-500/25 hover:text-violet-100"
              title="Generate code with AI assistance"
            >
              <Sparkles className="w-3.5 h-3.5 mr-1" />
              <span className="hidden md:inline">Generate</span>
            </Button>
          )}

          {onReset && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              disabled={isRunning || isSubmitting || readOnly}
              aria-label="Reset code"
              className="h-8 rounded-lg px-2 text-xs text-slate-300 hover:bg-slate-700 hover:text-slate-100"
              title="Reset code to default template"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              <span className="hidden md:inline">Reset</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleCopy()}
            aria-label="Copy code"
            className="h-8 rounded-lg px-2 text-xs text-slate-300 hover:bg-slate-700 hover:text-slate-100"
            title="Copy code"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 mr-1" />
            ) : (
              <Copy className="w-3.5 h-3.5 mr-1" />
            )}
            <span className="hidden md:inline">{copied ? "Copied" : "Copy"}</span>
          </Button>

          {onToggleFocusMode && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleFocusMode}
              aria-label={isFocusMode ? "Exit focus mode" : "Focus editor"}
              className="h-8 rounded-lg px-2 text-xs text-slate-300 hover:bg-slate-700 hover:text-slate-100"
              title={isFocusMode ? "Exit Focus Mode" : "Maximize Editor (Focus Mode)"}
            >
              {isFocusMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 mr-1 text-primary" />
                  <span className="text-xs">Exit Focus</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 mr-1" />
                  <span className="hidden md:inline">Focus</span>
                </>
              )}
            </Button>
          )}

          {onRun && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onRun}
              disabled={isRunning || isSubmitting}
              className="h-8 rounded-lg border-0 bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <Play className="w-3.5 h-3.5 mr-1 fill-current" />
              {isRunning ? "Running..." : "Run"}
            </Button>
          )}

          {onSubmit && (
            <Button
              variant="default"
              size="sm"
              onClick={onSubmit}
              disabled={isRunning || isSubmitting}
              className="h-8 rounded-lg px-3 text-xs font-semibold"
            >
              {isSubmitting ? "Submitting..." : "Submit"}
            </Button>
          )}
        </div>
      </div>

      {/* Monaco Container */}
      <div className="min-h-0 w-full flex-1">
        <Editor
          height="100%"
          language={monacoLanguage}
          value={code}
          onChange={(val) => onChange(val || "")}
          onMount={handleEditorDidMount}
          beforeMount={editorTheme}
          theme="preptrack-coding-lab"
          options={{
            readOnly,
            ariaLabel: "Coding Lab solution editor",
            fontSize: 14,
            lineHeight: 22,
            padding: { top: 10, bottom: 10 },
            wordWrap: wordWrap ? "on" : "off",
            fontFamily: "'Fira Code', 'JetBrains Mono', Consolas, monospace",
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 4,
            insertSpaces: true,
            bracketPairColorization: { enabled: true },
            formatOnPaste: true,
            renderLineHighlight: "all",
            overviewRulerBorder: false,
            folding: true,
            cursorBlinking: "smooth",
            smoothScrolling: true,
          }}
          loading={
            <div className="flex h-full items-center justify-center gap-2 font-mono text-xs text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-violet-300" /> Loading editor…
            </div>
          }
        />
      </div>

      {/* Status Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#303b51] bg-[#1a2232] px-3 py-2 font-mono text-[11px] text-slate-300 select-none">
        <div className="flex items-center gap-2">
          <span>Ln {cursor.lineNumber}, Col {cursor.column}</span>
          <span className="text-slate-500">·</span><span>{code.split("\n").length} lines</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline">UTF-8</span><span>Spaces: 4</span>
          <span className="uppercase text-violet-300">{language}</span>
        </div>
      </div>
    </div>
  );
};
