import { useState, useRef, useEffect } from 'react';
import { X, Send, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChatRobot } from '@/components/ChatRobot';
import { cn } from '@/lib/utils';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { usePrepTrackChat } from '@/hooks/usePrepTrackChat';
import { ChatEnginePicker } from '@/components/ChatEnginePicker';
import ReactMarkdown from 'react-markdown';
import { useNavigate } from 'react-router-dom';

export function FloatingChat() {
  const [open, setOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useFirebaseAuth();
  const navigate = useNavigate();
  const { engine, changeEngine, messages, input, setInput, isLoading, error, limitReached, send } =
    usePrepTrackChat(user?.uid);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  return (
    <>
      {/* Floating robot button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open PrepTrack AI"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 w-16 h-16 rounded-full bg-card border-2 border-primary shadow-glow flex items-center justify-center hover:scale-110 transition-transform"
        >
          <ChatRobot size={44} />
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 w-[min(340px,calc(100vw-2rem))] h-[min(520px,calc(100dvh-7rem))] rounded-2xl border border-border bg-card shadow-lg flex flex-col overflow-hidden animate-slide-up">
          {/* Header */}
          <div className="gradient-primary p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChatRobot size={28} />
              <span className="font-semibold text-primary-foreground text-sm">PrepTrack AI</span>
            </div>
            <div className="flex items-center gap-1">
              <button aria-label="Open full AI chat" onClick={() => { navigate('/ai-chat'); setOpen(false); }} className="p-1 rounded hover:bg-primary-foreground/20 transition-colors">
                <ArrowRight className="w-4 h-4 text-primary-foreground" />
              </button>
              <button aria-label="Close AI chat" onClick={() => setOpen(false)} className="p-1 rounded hover:bg-primary-foreground/20 transition-colors">
                <X className="w-4 h-4 text-primary-foreground" />
              </button>
            </div>
          </div>

          <ChatEnginePicker engine={engine} onChange={changeEngine} disabled={isLoading} />

          {/* Messages */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground text-xs mt-4 space-y-2">
                <ChatRobot size={64} />
                <p>{engine === "local" ? "Ask about DSA, SQL, interviews, aptitude, or make a study routine." : "Ask about coding, interviews or placement preparation."}</p>
                {engine === "local" && (
                  <div className="flex flex-wrap justify-center gap-2">
                    {["Make a study routine", "Show topics"].map(label => (
                      <button key={label} type="button" disabled={!user || isLoading}
                        onClick={() => void send(label === "Show topics" ? label : "Make a routine for me")}
                        className="rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50">
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={cn("flex", m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn("max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed",
                  m.role === 'user' ? 'gradient-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                  {m.role === "assistant" ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none break-words [&>p]:my-1 [&>pre]:overflow-x-auto">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>
                  ) : m.content}
                </div>
              </div>
            ))}
            {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
              <div className="flex justify-start">
                <div className="bg-muted px-3 py-2 rounded-xl text-xs text-muted-foreground animate-pulse">Thinking...</div>
              </div>
            )}
            {error && (
              <div className="text-center">
                <p className="text-xs text-destructive">{error}</p>
                {limitReached && (
                  <Button size="sm" variant="outline" className="mt-2 text-xs" onClick={() => { navigate('/support-us'); setOpen(false); }}>
                    ❤️ Support Us for Unlimited
                  </Button>
                )}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-border">
            <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label="Ask PrepTrack AI"
                placeholder={engine === "local" ? "Ask a placement question..." : "Ask anything..."}
                maxLength={engine === "local" ? 1000 : undefined}
                className="flex-1 min-w-0 text-xs bg-muted rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary text-foreground placeholder:text-muted-foreground"
                disabled={isLoading}
              />
              <Button type="submit" aria-label="Send message" size="icon" className="h-8 w-8 rounded-lg" disabled={isLoading || !input.trim() || !user}>
                <Send className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
