import { useId } from "react";
import { Cpu, Cloud } from "lucide-react";
import type { ChatEngine } from "@/lib/preptrack-ai/chat";

export function ChatEnginePicker({ engine, onChange, disabled }: {
  engine: ChatEngine;
  onChange: (value: ChatEngine) => void;
  disabled: boolean;
}) {
  const descriptionId = useId();
  const options = [
    { value: "local" as const, title: "PrepTrack Core", icon: Cpu },
    { value: "cloud" as const, title: "Cloud AI", icon: Cloud },
  ];
  return (
    <div className="space-y-1 border-b border-border px-3 py-2">
      <div role="group" aria-label="AI model" aria-describedby={descriptionId} className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {options.map(({ value, title, icon: Icon }) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            aria-pressed={engine === value}
            onClick={() => onChange(value)}
            className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition-colors disabled:opacity-60 ${engine === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {title}
          </button>
        ))}
      </div>
      <p id={descriptionId} className="text-[11px] leading-relaxed text-muted-foreground">
        {engine === "local"
          ? "Core v0.1 · 59 topics · curated answers on your device, without cloud AI credits. Ask standalone questions."
          : "External AI provider · 10 free messages/day. Your prompts are sent to the AI service."}
        {" "}Switching models starts a new chat.
      </p>
    </div>
  );
}
