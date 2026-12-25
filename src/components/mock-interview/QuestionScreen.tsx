import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { InterviewConfig, InterviewQuestion, InterviewAnswer } from '@/lib/interviewTypes';
import { useInterviewTimer } from '@/hooks/useInterviewTimer';
import { createInterviewSpeechSession, recognitionConstructor, type SpeechPhase, type SpeechSession } from '@/lib/interviewSpeech';
import { ChevronRight, Clock, Loader2, Mic, Square } from 'lucide-react';

interface Props {
  config: InterviewConfig;
  questions: InterviewQuestion[];
  onComplete: (answers: InterviewAnswer[]) => void;
}

export default function QuestionScreen({ config, questions, onComplete }: Props) {
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [language, setLanguage] = useState('en-IN');
  const index = answers.length;
  const question = questions[index];
  if (!question) return null;
  return (
    <AnimatePresence mode="wait">
      <QuestionAnswer key={`${index}:${question.id}`} question={question} index={index} total={questions.length}
        seconds={config.timerPerQuestion} language={language} onLanguageChange={setLanguage} onAnswer={answer => {
          const next = [...answers, answer];
          if (next.length === questions.length) onComplete(next);
          else setAnswers(next);
        }} />
    </AnimatePresence>
  );
}

interface QuestionAnswerProps {
  question: InterviewQuestion;
  index: number;
  total: number;
  seconds: number;
  language: string;
  onLanguageChange: (language: string) => void;
  onAnswer: (answer: InterviewAnswer) => void;
}

function QuestionAnswer({ question, index, total, seconds, language, onLanguageChange, onAnswer }: QuestionAnswerProps) {
  const [currentAnswer, setCurrentAnswer] = useState('');
  const answerRef = useRef('');
  const [phase, setPhase] = useState<SpeechPhase | 'idle'>('idle');
  const [status, setStatus] = useState('');
  const [interim, setInterim] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const session = useRef<SpeechSession | null>(null);
  const submitted = useRef(false);
  const pendingAdvance = useRef<(() => void) | null>(null);
  const timer = useInterviewTimer(seconds);
  const SpeechRecognition = typeof window === 'undefined' ? undefined : recognitionConstructor(window);
  const voiceActive = phase !== 'idle';

  useEffect(() => { timer.start(); }, [timer.start]);
  useEffect(() => () => {
    const active = session.current;
    session.current = null;
    pendingAdvance.current = null;
    active?.dispose();
  }, []);

  const writeAnswer = useCallback((text: string) => {
    answerRef.current = text;
    setCurrentAnswer(text);
  }, []);

  const goNext = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    setAdvancing(true);
    timer.pause();
    const elapsed = timer.elapsed;
    const complete = () => onAnswer({ questionId: question.id, question: question.question,
      answer: answerRef.current.trim(), timeSpent: elapsed });
    if (session.current) {
      pendingAdvance.current = complete;
      session.current.stop();
    } else complete();
  }, [onAnswer, question.id, question.question, timer.elapsed, timer.pause]);

  // Each question owns its own timer and speech session. The guard handles simultaneous clicks and expiry.
  useEffect(() => { if (timer.timeLeft === 0) goNext(); }, [timer.timeLeft, goNext]);

  const toggleVoice = () => {
    if (submitted.current || phase === 'finishing') return;
    if (session.current) { session.current.stop(); return; }
    if (!SpeechRecognition) return;
    let recognition;
    try { recognition = new SpeechRecognition(); }
    catch { setStatus('Voice input is unavailable. You can type your answer.'); return; }
    setInterim(false);
    const active = createInterviewSpeechSession(recognition, answerRef.current, language, {
      onPhase(next) {
        if (session.current !== active) return;
        setPhase(next);
        setStatus(next === 'starting' ? 'Starting microphone…' : next === 'finishing' ? 'Finishing your transcript…' : 'Listening… speak naturally.');
      },
      onSnapshot(snapshot) {
        if (session.current !== active) return;
        writeAnswer(snapshot.text);
        setInterim(snapshot.interim);
      },
      onFinish(message) {
        if (session.current !== active) return;
        session.current = null;
        setPhase('idle');
        setInterim(false);
        setStatus(message);
        const complete = pendingAdvance.current;
        pendingAdvance.current = null;
        complete?.();
      },
    });
    session.current = active;
    active.start();
  };

  const timerColor = timer.timeLeft <= 10 ? 'text-red-400' : timer.timeLeft <= 30 ? 'text-yellow-400' : 'text-primary';
  const minutes = Math.floor(timer.timeLeft / 60);
  const remaining = timer.timeLeft % 60;
  return (
    <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.22 }} className="max-w-3xl mx-auto p-4 pb-24 min-h-screen flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Question {index + 1}/{total}</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{question.category}</span>
        </div>
        <motion.div className={`flex items-center gap-1.5 font-mono text-xl font-bold ${timerColor}`}
          animate={timer.timeLeft <= 10 && !advancing ? { scale: [1, 1.1, 1] } : {}}
          transition={{ repeat: Infinity, duration: 1 }}>
          <Clock className="w-5 h-5" />{minutes}:{remaining.toString().padStart(2, '0')}
        </motion.div>
      </div>
      <Progress value={(index / total) * 100} className="h-1.5 mb-8" />
      <div className="p-6 rounded-2xl bg-card border border-border mb-6 shadow-[0_0_20px_hsl(var(--primary)/0.05)]">
        <p className="text-lg md:text-xl font-medium text-foreground leading-relaxed">{question.question}</p>
      </div>
      <div className="flex-1 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="interview-answer" className="text-sm font-medium">Your answer</label>
          {interim && voiceActive && <span className="text-xs text-muted-foreground">Live draft · may change</span>}
        </div>
        <Textarea id="interview-answer" value={currentAnswer} onChange={e => writeAnswer(e.target.value)}
          readOnly={voiceActive || advancing} placeholder="Type your answer or use voice input…"
          className="flex-1 min-h-[200px] resize-y text-base bg-card border-border focus:border-primary" />
        <div className="rounded-xl border border-border bg-card p-3 space-y-2">
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="flex items-center gap-2">
              <label htmlFor="interview-voice-language" className="text-xs text-muted-foreground">Voice language</label>
              <select id="interview-voice-language" value={language} onChange={e => onLanguageChange(e.target.value)}
                disabled={voiceActive || advancing || !SpeechRecognition}
                className="rounded-md border border-input bg-background px-2 py-2 text-sm disabled:opacity-50">
                <option value="en-IN">English (India)</option><option value="en-GB">English (UK)</option><option value="en-US">English (US)</option>
              </select>
            </div>
            <Button type="button" variant={voiceActive ? 'destructive' : 'outline'} onClick={toggleVoice}
              disabled={!SpeechRecognition || advancing || phase === 'finishing'} aria-pressed={voiceActive}>
              {phase === 'finishing' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : voiceActive ? <Square className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
              {phase === 'finishing' ? 'Finishing…' : voiceActive ? 'Stop voice input' : 'Start voice input'}
            </Button>
          </div>
          <p role="status" className="text-xs text-muted-foreground">{status || (SpeechRecognition ? 'Stop voice input to review and edit your answer. Your browser may use an online speech service.' : 'Live speech recognition is not supported here. Type your answer, or try a supported browser.')}</p>
        </div>
      </div>
      <div className="mt-6">
        <Button size="lg" className="w-full text-lg py-6" onClick={goNext} disabled={advancing}>
          {advancing ? 'Finishing answer…' : index === total - 1 ? 'Finish Interview' : 'Next Question'}
          {advancing ? <Loader2 className="w-5 h-5 ml-1 animate-spin" /> : <ChevronRight className="w-5 h-5 ml-1" />}
        </Button>
      </div>
    </motion.div>
  );
}
