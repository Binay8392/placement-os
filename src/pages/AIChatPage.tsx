import { useRef, useEffect } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChatRobot } from '@/components/ChatRobot';
import { cn } from '@/lib/utils';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { usePrepTrackChat } from '@/hooks/usePrepTrackChat';
import { ChatEnginePicker } from '@/components/ChatEnginePicker';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';

const SUGGESTIONS = [
  "Explain binary search with an example",
  "How to prepare for TCS NQT?",
  "Make a routine for me",
  "Tips for HR interview rounds",
];

export default function AIChatPage() {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useFirebaseAuth();
  const navigate = useNavigate();
  const { engine, changeEngine, messages, input, setInput, isLoading, error, limitReached, send, clear } =
    usePrepTrackChat(user?.uid);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex flex-col h-[calc(100dvh-8rem)] md:h-[calc(100dvh-4rem)] min-h-[360px] max-w-4xl mx-auto">
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ChatRobot size={48} />
          <div>
            <h1 className="text-lg font-bold text-foreground">PrepTrack AI</h1>
            <p className="text-xs text-muted-foreground">Your placement preparation assistant</p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={clear} disabled={isLoading} title="Clear chat" aria-label="Clear chat">
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      <ChatEnginePicker engine={engine} onChange={changeEngine} disabled={isLoading} />

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-full gap-4">
            <ChatRobot size={100} />
            <div className="text-center space-y-2">
              <h2 className="text-xl font-bold text-foreground">Hi! I'm PrepTrack AI 👋</h2>
              <p className="text-sm text-muted-foreground max-w-md">{engine === "local" ? "Ask about DSA, SQL, coding, aptitude or interviews, or create a personalized study routine." : "Ask follow-up questions, request explanations, and prepare for interviews with Cloud AI."}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg w-full">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => void send(s)} disabled={isLoading || !user}
                  className="text-left text-xs p-3 rounded-xl border border-border bg-card hover:bg-accent/10 hover:border-primary/30 transition-all text-muted-foreground">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={cn("flex", m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cn("max-w-[85%] break-words px-4 py-3 rounded-2xl text-sm leading-relaxed",
              m.role === 'user' ? 'gradient-primary text-primary-foreground' : 'bg-muted text-foreground')}>
              {m.role === 'assistant' ? (
                <div className="prose prose-sm dark:prose-invert max-w-none [&>p]:my-1 [&>ul]:my-1 [&>ol]:my-1 [&>pre]:my-2">
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
              ) : m.content}
            </div>
          </div>
        ))}

        {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="flex justify-start">
            <div className="bg-muted px-4 py-3 rounded-2xl text-sm text-muted-foreground animate-pulse">Thinking...</div>
          </div>
        )}

        {error && (
          <div className="text-center space-y-2">
            <p className="text-sm text-destructive">{error}</p>
            {limitReached && (
              <Button variant="outline" onClick={() => navigate('/support-us')}>
                ❤️ Support Us for Unlimited Access
              </Button>
            )}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border">
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Ask PrepTrack AI"
            placeholder={engine === "local" ? "Ask a placement question or request a study plan..." : "Ask about DSA, interviews, coding..."}
            maxLength={engine === "local" ? 1000 : undefined}
            className="flex-1 min-w-0 bg-muted rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary text-foreground placeholder:text-muted-foreground"
            disabled={isLoading}
          />
          <Button type="submit" aria-label="Send message" size="lg" className="rounded-xl px-6" disabled={isLoading || !input.trim() || !user}>
            <Send className="w-4 h-4" aria-hidden="true" />
          </Button>
        </form>
      </div>
    </div>
  );
}
