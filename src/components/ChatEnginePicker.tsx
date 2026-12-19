import { useId } from 'react';
import { Cpu, Cloud, Check, LockKeyhole } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatEngine } from '@/lib/preptrack-ai/chat';
import { coreMetadata } from '@/lib/preptrack-ai/metadata.generated';

const options = [
  { value: 'local' as const, title: 'PrepTrack Core', detail: 'On-device · Unlimited', icon: Cpu },
  { value: 'cloud' as const, title: 'Cloud AI', detail: 'Generative · Free daily quota', icon: Cloud },
];

export function ChatEnginePicker({ engine, onChange, disabled, compact = false }: {
  engine: ChatEngine;
  onChange: (value: ChatEngine) => void;
  disabled: boolean;
  compact?: boolean;
}) {
  const descriptionId = useId();
  return (
    <div className={cn('shrink-0 border-b border-border/80 bg-card/70', compact ? 'px-3 py-3' : 'px-4 py-3 sm:px-6')}>
      <div className="mx-auto max-w-3xl">
        <div role="group" aria-label="AI model" aria-describedby={descriptionId} className="grid grid-cols-2 gap-2">
          {options.map(({ value, title, detail, icon: Icon }) => (
            <button key={value} type="button" disabled={disabled} aria-pressed={engine === value}
              onClick={() => onChange(value)}
              className={cn('relative flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 sm:gap-3 sm:px-3',
                engine === value ? 'border-primary/50 bg-primary/10' : 'border-border bg-background/70 hover:border-primary/30 hover:bg-muted/70')}>
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', engine === value ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold leading-tight text-foreground sm:text-sm">{title}</span>
                <span className="mt-1 block text-[10px] leading-tight text-muted-foreground sm:text-[11px]">{detail}</span>
              </span>
              {engine === value && <Check className="hidden h-3.5 w-3.5 shrink-0 text-primary min-[420px]:block" aria-hidden="true" />}
            </button>
          ))}
        </div>
        <div id={descriptionId} className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
          {engine === 'local' ? <LockKeyhole className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden="true" /> : <Cloud className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />}
          <p>{engine === 'local'
            ? `v${coreMetadata.version} · ${coreMetadata.topicCount} curated topics + study planner. No cloud AI credits used.`
            : '10 free messages/day. Prompts are sent to an external AI service.'} Switching models starts a new chat.</p>
        </div>
      </div>
    </div>
  );
}
