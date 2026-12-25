/** A browser speech result event is a snapshot of the current recognition session,
 * not an increment. Interim hypotheses can be replaced or removed. */
export interface SpeechResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
export type SpeechResults = ArrayLike<SpeechResult>;
export interface InterviewRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: { results: SpeechResults }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type SpeechPhase = 'starting' | 'listening' | 'finishing';
export interface SpeechSnapshot { text: string; interim: boolean }
export interface SpeechSession {
  start(): void;
  stop(): void;
  dispose(): void;
}

export function recognitionConstructor(browser: unknown) {
  const w = browser as { SpeechRecognition?: new () => InterviewRecognition; webkitSpeechRecognition?: new () => InterviewRecognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function speechSnapshot(base: string, results: SpeechResults): SpeechSnapshot {
  const parts: string[] = [];
  let interim = false;
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const part = result[0]?.transcript.trim();
    if (part) {
      parts.push(part);
      interim ||= !result.isFinal;
    }
  }
  // Preserve genuine repetitions; only replace stale recognition hypotheses.
  const spoken = parts.join(' ').replace(/\s+([,.!?;:])/g, '$1');
  return { text: spoken ? [base.trimEnd(), spoken].filter(Boolean).join(' ') : base, interim };
}

export function recognitionErrorMessage(error: string): string {
  switch (error) {
    case 'not-allowed': case 'service-not-allowed': return 'Microphone access was denied or the speech service is blocked. Allow microphone access or type your answer.';
    case 'audio-capture': return 'No microphone is available. Connect or select a microphone, or type your answer.';
    case 'no-speech': return 'No speech was detected. Try again closer to the microphone.';
    case 'network': return 'The browser speech service could not connect. Try again or type your answer.';
    case 'language-not-supported': return 'This recognition language is unavailable. Choose another English language or type your answer.';
    case 'aborted': return 'Voice input stopped. Review your answer before continuing.';
    default: return 'Voice input could not continue. Review your transcript, then retry or type.';
  }
}

/** Own one recognizer, including its callbacks and timers. Disposing invalidates
 * queued callbacks before aborting, so speech cannot leak into a later question. */
export function createInterviewSpeechSession(
  recognition: InterviewRecognition,
  base: string,
  language: string,
  callbacks: { onPhase: (phase: SpeechPhase) => void; onSnapshot: (snapshot: SpeechSnapshot) => void; onFinish: (message: string) => void },
  timeouts = { start: 10000, stop: 2000 },
): SpeechSession {
  let closed = false;
  let started = false;
  let finishing = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const clear = () => { if (timeout !== undefined) clearTimeout(timeout); timeout = undefined; };
  function detach() {
    closed = true;
    clear();
    recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null;
  }
  function finish(message: string, abort = false) {
    if (closed) return;
    detach();
    if (abort) { try { recognition.abort(); } catch { /* already stopped */ } }
    callbacks.onFinish(message);
  }
  recognition.lang = language;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    if (closed || finishing) return;
    clear();
    callbacks.onPhase('listening');
  };
  recognition.onresult = ({ results }) => {
    if (!closed) callbacks.onSnapshot(speechSnapshot(base, results));
  };
  recognition.onerror = ({ error }) => finish(recognitionErrorMessage(error), true);
  recognition.onend = () => finish('Voice input stopped. Review and edit your transcript before continuing.');
  return {
    start() {
      if (closed || started) return;
      started = true;
      callbacks.onPhase('starting');
      timeout = setTimeout(() => finish('Voice input did not start. Check microphone permission or type your answer.', true), timeouts.start);
      try { recognition.start(); } catch { finish('Could not start voice input. Try again or type your answer.', true); }
    },
    stop() {
      if (closed || finishing) return;
      finishing = true;
      clear();
      callbacks.onPhase('finishing');
      timeout = setTimeout(() => finish('Voice input stopped. The last speech draft may be incomplete; review it.', true), timeouts.stop);
      // stop() asks the browser to deliver its last recognition result before onend.
      try { recognition.stop(); } catch { finish('Voice input stopped. Review your transcript.', true); }
    },
    dispose() {
      if (closed) return;
      detach();
      try { recognition.abort(); } catch { /* already stopped */ }
    },
  };
}
