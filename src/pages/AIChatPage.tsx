import { ChatWorkspace } from '@/components/chat/ChatWorkspace';

export default function AIChatPage() {
  return (
    <div className="mx-auto h-[calc(100dvh-8rem)] min-h-[380px] w-full max-w-5xl md:h-[calc(100dvh-4rem)] md:p-4 lg:p-5">
      <div className="h-full overflow-hidden border-border bg-card md:rounded-2xl md:border md:shadow-sm">
        <ChatWorkspace />
      </div>
    </div>
  );
}
