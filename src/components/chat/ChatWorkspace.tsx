import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { recordActivity } from '@/features/learning-analytics/activityStore';
import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, BookOpen, CalendarDays, Check, Code2, Copy, Database, Loader2, MessageCircle, Plus, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ChatEnginePicker } from '@/components/ChatEnginePicker';
import { useSharedPrepTrackChat } from './PrepTrackChatProvider';
import type { ChatMessage } from '@/lib/chatService';
import type { ChatEngine } from '@/lib/preptrack-ai/chat';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const starters: { icon: LucideIcon; label: string; description: string; prompt: string }[] = [
  { icon: CalendarDays, label: 'Plan my preparation', description: 'Build a daily study routine', prompt: 'Make a routine for me' },
  { icon: Code2, label: 'Practice DSA', description: 'Learn binary search with examples', prompt: 'Explain binary search with an example' },
  { icon: Database, label: 'Master SQL', description: 'Understand joins step by step', prompt: 'Explain SQL inner join left join' },
  { icon: MessageCircle, label: 'Interview preparation', description: 'Prepare a strong introduction', prompt: 'Tell me about yourself interview' },
];

export function AIAvatar({ className }: { className?: string }) {
  return (
    <span className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-indigo-500 via-violet-600 to-violet-700 text-white shadow-sm', className)}>
      <Sparkles className="h-1/2 w-1/2" aria-hidden="true" />
    </span>
  );
}

function CopyAction({ content }: { content: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setState('copied');
    } catch { setState('failed'); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2200);
  }
  return (
    <button type="button" onClick={() => void copy()} aria-label="Copy response"
      className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {state === 'copied' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy unavailable' : 'Copy'}</span>
    </button>
  );
}

function Message({ message, engine, compact, pending }: { message: ChatMessage; engine: ChatEngine; compact: boolean; pending: boolean }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-relaxed text-primary-foreground shadow-sm [overflow-wrap:anywhere]">
          {message.content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
      <AIAvatar className="mt-0.5 h-8 w-8" />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
          <span>{engine === 'local' ? 'PrepTrack Core' : 'Cloud AI'}</span>
          {pending && <Loader2 className="h-3 w-3 animate-spin text-primary" aria-label="Generating" />}
        </div>
        <div className={cn('rounded-2xl rounded-tl-md border border-border/80 bg-card px-3.5 py-3 shadow-sm sm:px-4', !compact && 'sm:py-4')}>
          <div className="prose prose-sm dark:prose-invert max-w-none break-words text-foreground [overflow-wrap:anywhere] [&>p:first-child]:mt-0 [&>p:last-child]:mb-0 [&_a]:break-all [&_a]:text-primary [&_blockquote]:border-primary/40 [&_code]:break-words [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-950 [&_pre]:text-slate-100 [&_pre_code]:whitespace-pre [&_pre_code]:break-normal [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        </div>
        {!pending && <div className="mt-1"><CopyAction content={message.content} /></div>}
      </div>
    </div>
  );
}

function Welcome({ compact, engine, disabled, onPrompt }: {
  compact: boolean; engine: ChatEngine; disabled: boolean; onPrompt: (prompt: string) => void;
}) {
  return (
    <div className={cn('mx-auto flex w-full max-w-2xl flex-col items-center justify-center', compact ? 'gap-4 py-3' : 'min-h-full gap-6 py-6')}>
      <div className="flex flex-col items-center text-center">
        <div className={cn('relative mb-3 grid place-items-center rounded-[24px] border border-primary/20 bg-primary/5', compact ? 'h-14 w-14' : 'h-[76px] w-[76px]')}>
          <AIAvatar className={compact ? 'h-11 w-11' : 'h-14 w-14'} />
        </div>
        <h2 className={cn('font-bold tracking-tight text-foreground', compact ? 'text-xl' : 'text-2xl sm:text-3xl')}>What will you prepare today?</h2>
        <p className={cn('mt-2 max-w-md text-sm leading-relaxed text-muted-foreground', compact && 'text-xs')}>
          {engine === 'local' ? 'Get placement explanations, coding examples and a study routine — free on your device.' : 'Ask follow-up questions, explore coding problems and practice interviews with generative AI.'}
        </p>
      </div>
      <div className={cn('grid w-full gap-2.5', compact ? 'grid-cols-2' : 'grid-cols-2 sm:gap-3')}>
        {starters.map(({ icon: Icon, label, description, prompt }) => (
          <button key={label} type="button" disabled={disabled} onClick={() => onPrompt(prompt)}
            className={cn('group flex min-w-0 flex-col items-start gap-2 rounded-xl border border-border bg-card text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50', compact ? 'p-2.5' : 'p-3 sm:p-4')}>
            <div className="flex w-full items-center justify-between gap-2">
              <span className={cn('grid shrink-0 place-items-center rounded-lg bg-primary/10 text-primary', compact ? 'h-7 w-7' : 'h-9 w-9')}><Icon className="h-4 w-4" /></span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
            </div>
            <span>
              <span className={cn('block font-semibold leading-snug text-foreground', compact ? 'text-xs' : 'text-sm')}>{label}</span>
              <span className={cn('mt-1 block leading-snug text-muted-foreground', compact ? 'text-[11px]' : 'text-xs')}>{description}</span>
            </span>
          </button>
        ))}
      </div>
      {engine === 'local' && <button type="button" disabled={disabled} onClick={() => onPrompt('Show topics')}
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
        <BookOpen className="h-3.5 w-3.5" /> Browse all supported topics <ArrowRight className="h-3 w-3" />
      </button>}
    </div>
  );
}

type Confirmation = { kind: 'clear' } | { kind: 'switch'; engine: ChatEngine };

export function ChatWorkspace({ compact = false, actions, onSupport }: {
  compact?: boolean;
  actions?: ReactNode;
  onSupport?: () => void;
}) {
  const {user}=useFirebaseAuth();
  const chat = useSharedPrepTrackChat();
  const { engine, messages, input, setInput, isLoading, error, limitReached, signedIn, send, clear, changeEngine } = chat;
  const navigate = useNavigate();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [pinned, setPinned] = useState(true);
  const viewport = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const pinnedRef = useRef(true);
  const canSend = signedIn && !isLoading;
  const hasConversation = messages.length > 0 || input.trim().length > 0;

  function scrollToLatest() {
    const node = viewport.current;
    if (node) node.scrollTop = node.scrollHeight;
    pinnedRef.current = true;
    setPinned(true);
  }
  useEffect(() => {
    if (pinnedRef.current && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight;
  }, [messages, isLoading, error]);
  useEffect(() => {
    const node = textarea.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 144)}px`;
  }, [input]);

  function sendPrompt(prompt?: string) {
    if (!canSend || !(prompt ?? input).trim()) return;
    pinnedRef.current = true;
    setPinned(true);
    recordActivity(user?.uid,{section:'ai-tutor',kind:'manual',item:engine,title:'AI tutor request started'});
    void send(prompt);
    textarea.current?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendPrompt();
    }
  }
  function requestChange(next: ChatEngine) {
    if (next === engine || isLoading) return;
    if (hasConversation) setConfirmation({ kind: 'switch', engine: next });
    else changeEngine(next);
  }
  function confirmAction() {
    if (!confirmation) return;
    if (confirmation.kind === 'clear') clear();
    else changeEngine(confirmation.engine);
    setConfirmation(null);
    scrollToLatest();
  }

  return (
    <section aria-label="PrepTrack AI chat" className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-background">
      <header className={cn('flex shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-card', compact ? 'px-3 py-3' : 'px-4 py-3 sm:px-6')}>
        <div className="flex min-w-0 items-center gap-2.5">
          <AIAvatar className={compact ? 'h-9 w-9' : 'h-11 w-11'} />
          <div className="min-w-0">
            {compact ? <h2 className="truncate text-sm font-semibold">PrepTrack AI</h2> : <h1 className="truncate text-base font-bold sm:text-lg">PrepTrack AI</h1>}
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] leading-tight text-muted-foreground">
              <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', isLoading ? 'bg-primary animate-pulse' : 'bg-success')} aria-hidden="true" />
              {isLoading ? 'Generating response' : engine === 'local' ? 'On-device placement assistant' : 'Cloud placement assistant'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label="New chat" title="New chat" disabled={isLoading}
            onClick={() => hasConversation ? setConfirmation({ kind: 'clear' }) : textarea.current?.focus()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
            <Plus className="h-4 w-4" aria-hidden="true" /> {!compact && <span className="hidden sm:inline">New chat</span>}
          </button>
          {actions}
        </div>
      </header>
      <ChatEnginePicker engine={engine} onChange={requestChange} disabled={isLoading} compact={compact} />

      <div className="relative flex min-h-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.045),transparent_65%)]">
        <div ref={viewport} role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions" onScroll={() => {
          const node = viewport.current;
          if (!node) return;
          const atBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 90;
          pinnedRef.current = atBottom;
          setPinned(atBottom);
        }} className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', compact ? 'px-3 py-3' : 'px-4 py-4 sm:px-6 sm:py-5')}>
          <div className={cn('mx-auto flex min-h-full w-full max-w-3xl flex-col', messages.length ? 'gap-5' : '')}>
            {!messages.length && <Welcome compact={compact} engine={engine} disabled={!canSend} onPrompt={sendPrompt} />}
            {messages.map((message, index) => <Message key={index} message={message} engine={engine} compact={compact}
              pending={isLoading && index === messages.length - 1 && message.role === 'assistant'} />)}
            {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
              <div role="status" className="flex items-center gap-3">
                <AIAvatar className="h-8 w-8" />
                <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" /> Preparing your answer…
                </div>
              </div>
            )}
            {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="min-w-0 space-y-2">
                <p className="break-words text-foreground">{error}</p>
                {limitReached && <button type="button" className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-muted"
                  onClick={() => { onSupport?.(); navigate('/support-us'); }}>View support options</button>}
              </div>
            </div>}
          </div>
        </div>
        {!pinned && messages.length > 0 && <button type="button" aria-label="Scroll to latest message" onClick={scrollToLatest}
          className="absolute bottom-3 left-1/2 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><ArrowDown className="h-4 w-4" /></button>}
      </div>

      <footer className={cn('shrink-0 border-t border-border/80 bg-card', compact ? 'p-3' : 'px-4 py-3 sm:px-6')}>
        <div className="mx-auto max-w-3xl">
          {!signedIn && <p className="mb-2 text-xs text-muted-foreground">Sign in to start chatting.</p>}
          <form onSubmit={event => { event.preventDefault(); sendPrompt(); }} className="rounded-2xl border border-border bg-background p-2 shadow-sm transition-colors focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10">
            <textarea ref={textarea} rows={1} value={input} onChange={event => setInput(event.target.value)}
              onKeyDown={onKeyDown} maxLength={engine === 'local' ? 1000 : undefined} aria-label="Ask PrepTrack AI"
              placeholder={engine === 'local' ? 'Ask a placement question…' : 'Ask Cloud AI…'}
              disabled={!signedIn}
              className="block min-h-[40px] w-full resize-none bg-transparent px-2 py-2 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60" />
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[10px] text-muted-foreground">{engine === 'local' ? `${input.length}/1000 · On-device` : 'Cloud AI · External service'}</span>
              <button type="submit" aria-label="Send message" title="Send message" disabled={!canSend || !input.trim()}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-40">
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-5 w-5" />}
              </button>
            </div>
          </form>
          <p className="mt-2 text-center text-[10px] leading-snug text-muted-foreground">
            {!compact && <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line · </span>}
            {engine === 'local' ? 'Core may not recognize every question.' : 'AI can make mistakes. Verify important answers.'}
          </p>
        </div>
      </footer>
      <AlertDialog open={confirmation !== null} onOpenChange={open => { if (!open) setConfirmation(null); }}>
        <AlertDialogContent className="w-[calc(100%_-_2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.kind === 'switch' ? 'Switch AI model?' : 'Start a new chat?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.kind === 'switch' ? 'Your current conversation and draft will be cleared. They will not be sent to the other model.' : 'Your current conversation and draft will be cleared.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAction}>{confirmation?.kind === 'switch' ? 'Switch model' : 'New chat'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
