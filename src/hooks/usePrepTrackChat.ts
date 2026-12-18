import { useRef, useState } from "react";
import type { ChatMessage } from "@/lib/chatService";
import { chatWithEngine } from "@/lib/preptrack-ai/chat";
import type { ChatEngine } from "@/lib/preptrack-ai/chat";

export function usePrepTrackChat(firebaseUid?: string) {
  const [engine, setEngine] = useState<ChatEngine>("local");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const pending = useRef(false);

  function clear() {
    if (pending.current) return;
    setMessages([]);
    setInput("");
    setError(null);
    setLimitReached(false);
  }

  function changeEngine(next: ChatEngine) {
    if (pending.current || next === engine) return;
    // Do not carry a locally processed transcript or draft into a cloud request.
    clear();
    setEngine(next);
  }

  async function send(text?: string) {
    const prompt = (text ?? input).trim();
    if (!prompt || !firebaseUid || pending.current) return;
    if (engine === "local" && prompt.length > 1000) {
      setError("Local AI accepts questions of up to 1,000 characters.");
      return;
    }
    pending.current = true;
    const userMsg: ChatMessage = { role: "user", content: prompt };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setError(null);
    setLimitReached(false);
    setIsLoading(true);
    let assistant = "";

    try {
      await chatWithEngine({
        engine, messages: history, firebaseUid,
        onDelta: chunk => {
          assistant += chunk;
          const reply: ChatMessage = { role: "assistant", content: assistant };
          setMessages([...history, reply]);
        },
        onDone: () => {
          if (!assistant.trim()) setError("The model returned no answer. Please try again.");
        },
        onError: (message, limit) => {
          setError(message);
          setLimitReached(Boolean(limit));
        },
      });
    } catch {
      setError("Failed to connect. Please try again.");
    } finally {
      pending.current = false;
      setIsLoading(false);
    }
  }

  return { engine, changeEngine, messages, input, setInput, isLoading, error, limitReached, send, clear };
}
