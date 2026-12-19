import { useEffect, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AIAvatar, ChatWorkspace } from '@/components/chat/ChatWorkspace';

export function FloatingChat() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) close.current?.focus();
  }, [open]);

  function closeChat() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <>
      {!open && (
        <button ref={trigger} type="button" onClick={() => setOpen(true)} aria-label="Open PrepTrack AI" aria-expanded={false}
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-4 z-50 flex items-center gap-2 rounded-2xl border border-primary/30 bg-card p-1.5 pr-3 text-foreground shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:bottom-6 md:right-6">
          <AIAvatar className="h-10 w-10" />
          <span className="text-xs font-semibold">Ask AI</span>
        </button>
      )}
      {open && (
        <div aria-label="PrepTrack AI assistant" role="dialog" aria-modal="false"
          onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) closeChat(); }}
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-3 z-50 h-[min(660px,calc(100dvh-6rem-env(safe-area-inset-bottom,0px)))] w-[min(420px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl motion-safe:animate-slide-up md:bottom-6 md:right-6 md:h-[min(700px,calc(100dvh-3rem))]">
          <ChatWorkspace compact onSupport={closeChat} actions={
            <>
              <button type="button" aria-label="Open full AI chat" title="Open full chat" onClick={() => { setOpen(false); navigate('/ai-chat'); }}
                className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button ref={close} type="button" aria-label="Close AI chat" title="Close chat" onClick={closeChat}
                className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          } />
        </div>
      )}
    </>
  );
}
