import { useEffect, useRef, useState } from 'react';
import { AudioLines, BookOpen, CheckCircle2, Clock3, Headphones, History, Mic, Shuffle, Volume2, Play, Square, RotateCcw, ListChecks, MessageSquare, BookText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { communicationQuestions, type Exercise, type ExerciseType } from '@/features/communication/communicationQuestions';

type Mode = ExerciseType | 'mock';
type Attempt = { type: ExerciseType; level: number; score: number | null; date: string; supported: boolean };
type SpeechEvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onstart: (() => void) | null; onend: (() => void) | null;
  onresult: ((e: SpeechEvent) => void) | null; onerror: ((e: { error: string }) => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
const modes = [
  { id: 'repeat', label: 'Listen & repeat', icon: Headphones, instruction: 'Listen carefully, then repeat the exact sentence without reading it.' },
  { id: 'read', label: 'Read aloud', icon: BookOpen, instruction: 'Read the sentence naturally, pronouncing word endings clearly.' },
  { id: 'grammar', label: 'Grammar', icon: ListChecks, instruction: 'Choose the option that best completes the sentence.' },
  { id: 'jumbled', label: 'Sentence building', icon: Shuffle, instruction: 'Tap the words in the correct order.' },
  { id: 'listen', label: 'Listening comprehension', icon: AudioLines, instruction: 'Listen to the passage and choose the correct answer.' },
  { id: 'reading', label: 'Reading comprehension', icon: BookText, instruction: 'Read the passage and choose the correct answer.' },
  { id: 'speak', label: 'One-minute speaking', icon: MessageSquare, instruction: 'Prepare for 30 seconds and then speak naturally for up to one minute.' },
  { id: 'story', label: 'Story retelling', icon: Mic, instruction: 'Listen to the story, then retell the key events in your own words.' },
  { id: 'mock', label: 'Mixed mock test', icon: CheckCircle2, instruction: 'Practise across all eight communication skills.' },
] as const;
const levels = ['Beginner', 'Intermediate', 'Advanced'];
const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').trim().split(/\s+/).filter(Boolean);
function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function sessionFor(mode: Mode, level: number) {
  const all = communicationQuestions.filter(q => q.level === level);
  return mode === 'mock' ? modes.filter(m => m.id !== 'mock').flatMap(m => shuffled(all.filter(q => q.type === m.id)).slice(0, 2)) : all.filter(q => q.type === mode);
}
function wordAccuracy(expected: string, actual: string) {
  const a = normalize(expected), b = normalize(actual);
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1]+(a[i-1] === b[j-1] ? 0 : 1));
  let i = a.length, j = b.length; const errors: string[] = [];
  while (i || j) {
    if (i && j && d[i][j] === d[i-1][j-1]+(a[i-1] === b[j-1] ? 0 : 1)) {
      if (a[i-1] !== b[j-1]) errors.push('Replace “'+b[j-1]+'” with “'+a[i-1]+'”'); i--; j--;
    } else if (i && d[i][j] === d[i-1][j]+1) { errors.push('Missing “'+a[i-1]+'”'); i--; }
    else { errors.push('Extra “'+b[j-1]+'”'); j--; }
  }
  return { score: Math.max(0, Math.round(100 * (1-d[a.length][b.length]/Math.max(1,a.length)))), errors: errors.reverse() };
}
function PracticeLab({ uid }: { uid: string }) {
  const storageKey = 'preptrack-communication-v1:' + uid;
  const [history, setHistory] = useState<Attempt[]>(() => {
    try { const value = JSON.parse(localStorage.getItem(storageKey) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; }
  });
  const [mode, setMode] = useState<Mode>('repeat');
  const [level, setLevel] = useState(0);
  const [session, setSession] = useState(() => sessionFor('repeat', 0));
  const [index, setIndex] = useState(0);
  const [sessionAttempts, setSessionAttempts] = useState<Attempt[]>([]);
  const [speed, setSpeed] = useState(.9);
  const [accent, setAccent] = useState('en-GB');
  const [answer, setAnswer] = useState('');
  const [choice, setChoice] = useState<number | null>(null);
  const [bank, setBank] = useState<{ text: string; id: number }[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<{score: number | null; errors?: string[]} | null>(null);
  const [status, setStatus] = useState('');
  const [micState, setMicState] = useState<'idle' | 'starting' | 'recognizing' | 'recording'>('idle');
  const [recordedUrl, setRecordedUrl] = useState('');
  const [seconds, setSeconds] = useState(60);
  const [timerMode, setTimerMode] = useState<'idle'|'prepare'|'speak'>('idle');
  const [showHistory, setShowHistory] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const urlRef = useRef('');
  const generation = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const q: Exercise | undefined = session[index];
  const type = q?.type;
  const currentMode = modes.find(m => m.id === type);
  const scoreHistory = history.filter(a => a.score !== null && !a.supported);
  const avg = scoreHistory.length ? Math.round(scoreHistory.reduce((n,a) => n+(a.score ?? 0),0)/scoreHistory.length) : null;

  function stopMedia() {
    generation.current++;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try { recognition.current?.abort(); } catch { /* already stopped */ }
    recognition.current = null;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    recorder.current = null;
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = '';
  }
  useEffect(() => () => stopMedia(), []);
  function resetQuestion(next?: Exercise) {
    stopMedia(); setAnswer(''); setChoice(null); setSelected([]); setRevealed(false); setFeedback(null); setStatus(''); setMicState('idle'); setRecordedUrl(''); setSeconds(60); setTimerMode('idle');
    setBank(next?.type === 'jumbled' ? shuffled(next.prompt.replace(/[.,!?]/g,'').split(' ').map((text,id) => ({text,id}))) : []);
  }
  function startSession(nextMode: Mode, nextLevel = level) {
    const items = sessionFor(nextMode, nextLevel);
    resetQuestion(items[0]); setMode(nextMode); setLevel(nextLevel); setSession(items); setIndex(0); setSessionAttempts([]);
  }
  function nextQuestion() { resetQuestion(session[index+1]); setIndex(i => i+1); }
  function play(text: string) {
    if (micState !== 'idle') { setStatus('Stop recording before playing the audio.'); return; }
    if (!('speechSynthesis' in window)) { setStatus('Audio playback is not available in this browser.'); return; }
    window.speechSynthesis.cancel();
    const id = generation.current, u = new SpeechSynthesisUtterance(text);
    u.lang = accent; u.rate = speed;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang.toLowerCase() === accent.toLowerCase()) || voices.find(v => v.lang.startsWith('en'));
    if (voice) u.voice = voice;
    u.onstart = () => { if(id===generation.current) setStatus('Playing audio…'); };
    u.onend = () => { if(id===generation.current) setStatus('Audio finished. Your turn.'); };
    u.onerror = () => { if(id===generation.current) setStatus('Playback interrupted or unavailable. Try another browser.'); };
    window.speechSynthesis.speak(u);
  }
  function speakAnswer() {
    if (micState === 'recognizing') { recognition.current?.stop(); return; }
    if (micState !== 'idle') return;
    const browser = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const R = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!R) { setStatus('Live transcription is unavailable here. Record and replay, or type your answer.'); return; }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const r = new R(), id = generation.current, base = answer.trim(); let final = '';
    recognition.current = r; r.lang = accent; r.continuous = true; r.interimResults = true; setMicState('starting');
    r.onstart = () => { if (id===generation.current) { setMicState('recognizing'); setStatus('Listening…'); } };
    r.onresult = e => {
      if(id!==generation.current) return;
      let interim = '';
      for(let i=e.resultIndex;i<e.results.length;i++) { const result=e.results[i]; if(result.isFinal) final+=' '+result[0].transcript; else interim+=' '+result[0].transcript; }
      setAnswer([base,final,interim].join(' ').trim());
    };
    r.onend = () => { if(id===generation.current) setMicState('idle'); };
    r.onerror = e => { if(id===generation.current) { setStatus('Speech recognition: '+e.error+'. Try recording or typing instead.'); setMicState('idle'); } };
    try { r.start(); } catch { setMicState('idle'); setStatus('Could not start live transcription.'); }
  }
  async function recordAnswer() {
    if (micState === 'recording') { recorder.current?.stop(); return; }
    if (micState !== 'idle') return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setStatus('Audio recording is not supported by this browser.'); return; }
    const id = generation.current; setMicState('starting');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try {
      const s = await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==generation.current) { s.getTracks().forEach(t=>t.stop()); return; }
      stream.current = s; const r = new MediaRecorder(s); recorder.current = r; const chunks: Blob[] = [];
      r.ondataavailable = e => { if(e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        s.getTracks().forEach(t=>t.stop());
        if(id!==generation.current) return;
        if(urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(new Blob(chunks,{type:r.mimeType || 'audio/webm'}));
        setRecordedUrl(urlRef.current); setMicState('idle'); setStatus('Replay your recording, then type the response for text checking.');
      };
      r.start(); setMicState('recording'); setStatus('Recording locally…');
    } catch { if(id===generation.current) { stream.current?.getTracks().forEach(t=>t.stop()); setMicState('idle'); setStatus('Microphone access failed. Check permission or type your response.'); } }
  }
  function startTimer(duration: number, kind: 'prepare' | 'speak') {
    if(timerRef.current) clearInterval(timerRef.current);
    setSeconds(duration); setTimerMode(kind);
    let remaining = duration;
    timerRef.current = setInterval(() => {
      remaining--; setSeconds(remaining);
      if(remaining <= 0) {
        if(timerRef.current) clearInterval(timerRef.current); timerRef.current=null; setTimerMode('idle');
        if(kind==='speak') { try { recognition.current?.stop(); } catch { /* not active */ } if(recorder.current?.state==='recording') recorder.current.stop(); }
        setStatus(kind==='prepare'?'Preparation finished. Start speaking when ready.':'Time is up. Review your response.');
      }
    },1000);
  }
  function check() {
    if(!q || feedback) return;
    if(micState!=='idle') { setStatus('Stop recording before checking your answer.'); return; }
    let result: {score:number|null; errors?:string[]} = {score:null};
    if(q.options) {
      if(choice===null) {setStatus('Choose an answer first.');return;}
      result={score:choice===q.correct?100:0};
    } else {
      const response=q.type==='jumbled'?selected.map(id=>bank.find(w=>w.id===id)?.text || '').join(' '):answer;
      if(!response.trim() && !((q.type==='speak'||q.type==='story')&&recordedUrl)) {setStatus('Speak or enter your response first.');return;}
      if(['repeat','read','jumbled'].includes(q.type)) result=wordAccuracy(q.prompt,response);
    }
    if(timerRef.current) clearInterval(timerRef.current); timerRef.current=null;setTimerMode('idle');
    setFeedback(result);setStatus('');
    const entry: Attempt={type:q.type,level,score:result.score,date:new Date().toISOString(),supported:revealed};
    const updated=[entry,...history].slice(0,300);
    setHistory(updated);setSessionAttempts(prev=>[...prev,entry]);
    try {localStorage.setItem(storageKey,JSON.stringify(updated));}catch {/* history remains in memory */}
  }
  const speechTask = type==='repeat'||type==='read'||type==='speak'||type==='story';
  const hiddenAudio = type==='repeat'||type==='listen'||type==='story';
  const script = type==='repeat'?q?.prompt:q?.passage;
  const optionClass = (i:number) => feedback && q?.correct===i?'border-emerald-500 bg-emerald-500/10':feedback&&choice===i?'border-destructive bg-destructive/10':choice===i?'border-primary bg-primary/10':'border-border hover:bg-muted';
  const mockScored=sessionAttempts.filter(a=>a.score!==null&&!a.supported);
  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 pb-28 sm:px-6 xl:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><Badge variant="secondary" className="mb-2">Placement communication</Badge><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Communication Assessment Practice</h1><p className="mt-2 text-sm text-muted-foreground">Cognizant-style speaking, listening and English practice • 114 original questions</p></div>
        <Button variant="outline" onClick={()=>setShowHistory(v=>!v)}><History className="mr-2 h-4 w-4"/> {showHistory?'Hide history':'Progress history'}</Button>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[['Questions practised',String(history.length)],['Average accuracy',avg===null?'—':avg+'%'],['Current level',levels[level]]].map(([label,value])=><Card key={label}><CardContent className="p-3 sm:p-5"><p className="text-xs text-muted-foreground sm:text-sm">{label}</p><p className="mt-1 text-lg font-semibold sm:text-2xl">{value}</p></CardContent></Card>)}
      </div>
      {showHistory&&<Card><CardHeader><CardTitle>Practice history</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Saved on this browser for your signed-in account. Attempts with a revealed script are excluded from average accuracy.</p>{history.length===0?<p>No completed attempts yet.</p>:history.slice(0,30).map((a,i)=><div key={a.date+'-'+i} className="flex items-center justify-between gap-3 border-b border-border pb-2"><div><p className="font-medium">{modes.find(m=>m.id===a.type)?.label}</p><p className="text-xs text-muted-foreground">{levels[a.level]} · {new Date(a.date).toLocaleString()}{a.supported?' · Script revealed':''}</p></div><span>{a.score===null?'Self-review':a.score+'%'}</span></div>)}<Button variant="outline" onClick={()=>{if(window.confirm('Clear communication practice history on this browser?')){setHistory([]);try{localStorage.removeItem(storageKey)}catch{/* unavailable */}}}}>Clear history</Button></CardContent></Card>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {modes.map(m=><button key={m.id} type="button" aria-pressed={mode===m.id} onClick={()=>startSession(m.id)} className={'flex min-h-[72px] items-center gap-2 rounded-xl border p-3 text-left text-sm font-medium transition-colors '+(mode===m.id?'border-primary bg-primary/10 text-primary':'border-border bg-card hover:bg-muted')}><m.icon className="h-5 w-5 shrink-0"/>{m.label}</button>)}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">Difficulty<select className="mt-1 block w-full rounded-md border border-input bg-background p-2" value={level} onChange={e=>startSession(mode,Number(e.target.value))}>{levels.map((l,i)=><option key={l} value={i}>{l}</option>)}</select></label>
        <label className="text-sm font-medium">Audio speed<select className="mt-1 block w-full rounded-md border border-input bg-background p-2" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={.72}>Slow</option><option value={.9}>Natural</option><option value={1.08}>Fast</option></select></label>
        <label className="text-sm font-medium">Voice preference<select className="mt-1 block w-full rounded-md border border-input bg-background p-2" value={accent} onChange={e=>setAccent(e.target.value)}><option value="en-GB">British English</option><option value="en-IN">Indian English</option><option value="en-US">American English</option></select></label>
      </div>
      <Card className="overflow-hidden">
        <CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>{q?(mode==='mock'?'Mixed mock · ':'')+currentMode?.label:'Session complete'}</CardTitle><Badge variant="outline">{q?'Question '+(index+1)+' / '+session.length:'Complete'}</Badge></div><Progress value={q?100*(index+1)/session.length:100}/></CardHeader>
        <CardContent className="space-y-5">
          {!q?<div className="space-y-4"><p className="text-lg font-semibold">Practice round finished!</p><p>You reviewed {sessionAttempts.length} of {session.length} questions. {mockScored.length?'Scored average: '+Math.round(mockScored.reduce((n,a)=>n+(a.score??0),0)/mockScored.length)+'%.':'No independently scored responses.'}</p><Button onClick={()=>startSession(mode)}>Start again</Button></div>:<>
            <p className="text-sm text-muted-foreground">{currentMode?.instruction}</p>
            {hiddenAudio&&<div className="space-y-4 rounded-xl border border-border bg-muted/30 p-5 text-center"><AudioLines className="mx-auto h-12 w-12 text-primary"/><h2 className="text-xl font-semibold">{type==='repeat'?'Listen, remember, repeat':'Listen to the passage'}</h2><div className="flex flex-wrap justify-center gap-2"><Button onClick={()=>play(script||'')}><Volume2 className="mr-2 h-4 w-4"/>Play audio</Button><Button variant="outline" onClick={()=>setRevealed(true)} disabled={revealed}>Show script</Button></div>{revealed&&<p className="rounded-lg border border-border bg-background p-4 text-left">{script}</p>}</div>}
            {type==='reading'&&<p className="rounded-xl bg-muted/50 p-5 leading-relaxed">{q.passage}</p>}
            {type!=='repeat'&&type!=='jumbled'&&<div className="rounded-xl border border-border bg-muted/20 p-4"><p className="text-xl font-semibold leading-relaxed sm:text-2xl">{q.prompt}</p>{type==='read'&&<Button variant="outline" className="mt-3" onClick={()=>play(q.prompt)}><Volume2 className="mr-2 h-4 w-4"/>Hear sample reading</Button>}</div>}
            {q.options&&<div className="grid gap-2">{q.options.map((option,i)=><button key={i} disabled={!!feedback} onClick={()=>setChoice(i)} className={'rounded-lg border p-3 text-left '+optionClass(i)}>{String.fromCharCode(65+i)}. {option}</button>)}</div>}
            {type==='jumbled'&&<div className="space-y-3"><div className="flex flex-wrap gap-2 rounded-lg bg-muted/30 p-4">{bank.map(w=><Button key={w.id} variant="outline" disabled={selected.includes(w.id)||!!feedback} onClick={()=>setSelected(s=>[...s,w.id])}>{w.text}</Button>)}</div><div className="min-h-16 rounded-lg border border-dashed border-border p-4">{selected.length?selected.map(id=>bank.find(w=>w.id===id)?.text).join(' '):'Tap words above to build your sentence.'}</div><Button variant="outline" onClick={()=>setSelected(s=>s.slice(0,-1))} disabled={!selected.length||!!feedback}>Undo</Button></div>}
            {type==='speak'&&<div className="space-y-3"><div className="flex items-center gap-3 font-mono text-3xl font-semibold"><Clock3 className="h-7 w-7 text-primary"/>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}<span className="text-sm text-muted-foreground">{timerMode==='prepare'?'Preparation':timerMode==='speak'?'Speaking':''}</span></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!!feedback} onClick={()=>startTimer(30,'prepare')}>30s preparation</Button><Button variant="outline" disabled={!!feedback} onClick={()=>startTimer(60,'speak')}><Play className="mr-2 h-4 w-4"/>Start speaking timer</Button></div></div>}
            {speechTask&&<div className="space-y-3"><div className="flex flex-wrap gap-2"><Button variant={micState==='recognizing'?'destructive':'default'} disabled={!!feedback||micState==='starting'||micState==='recording'} onClick={speakAnswer}>{micState==='recognizing'?<Square className="mr-2 h-4 w-4"/>:<Mic className="mr-2 h-4 w-4"/>}{micState==='recognizing'?'Stop speaking':'Speak answer'}</Button><Button variant={micState==='recording'?'destructive':'outline'} disabled={!!feedback||micState==='starting'||micState==='recognizing'} onClick={()=>void recordAnswer()}>{micState==='recording'?'Stop recording':'Record & replay'}</Button></div>{recordedUrl&&<audio controls src={recordedUrl} className="max-w-full"/>}<p className="text-xs text-muted-foreground">Live transcription depends on browser support and may use its speech service. Recordings stay in this session. You can also type your response.</p><label htmlFor="communication-answer" className="text-sm font-medium">Your response</label><textarea id="communication-answer" className="block min-h-28 w-full rounded-lg border border-input bg-background p-3" value={answer} onChange={e=>setAnswer(e.target.value)} disabled={!!feedback} placeholder="Your transcript appears here, or type your answer…"/></div>}
            {status&&<p role="status" className="text-sm text-muted-foreground">{status}</p>}
            {!feedback&&<Button onClick={check}>Check answer</Button>}
            {feedback&&<div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4" aria-live="polite">
              <p className="text-2xl font-semibold text-primary">{feedback.score===null?'Self-review':q.options?(feedback.score===100?'Correct!':'Not quite'):(feedback.score+'% word accuracy')}</p>
              {q.options&&<><p><strong>Correct answer:</strong> {q.options[q.correct||0]}</p><p>{q.explanation}</p>{type==='listen'&&<p>{q.passage}</p>}</>}
              {feedback.errors&&<><p><strong>Correct sentence:</strong> {q.prompt}</p><p>{feedback.errors.length?feedback.errors.join(' • '):'Excellent — every word matches.'}</p><p className="text-sm text-muted-foreground">Text-match score, not a pronunciation or fluency assessment.</p></>}
              {type==='speak'&&<><p>{normalize(answer).length} transcript words. Review your introduction, two key points, example and conclusion.</p><p className="text-sm text-muted-foreground">Open-ended speech is not automatically scored.</p></>}
              {type==='story'&&<><p>{q.passage}</p><p>Check each idea you included:</p>{q.keyPoints?.map((point,i)=><label key={i} className="flex items-center gap-2"><input type="checkbox"/>{point}</label>)}</>}
              {revealed&&<p className="text-sm text-muted-foreground">Script revealed: this attempt is supported practice and excluded from average accuracy.</p>}
            </div>}
            <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4"><Button variant="outline" onClick={()=>resetQuestion(q)}><RotateCcw className="mr-2 h-4 w-4"/>Retry question</Button><Button onClick={nextQuestion}>{index===session.length-1?'Finish session':'Next question'}</Button></div>
          </>}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">Independent placement practice, not an official Cognizant assessment. Scores are practice estimates, and browser microphone support may vary.</p>
    </div>
  );
}
export default function CommunicationAssessmentPage() {
  const {user}=useFirebaseAuth();
  return <PracticeLab key={user?.uid || 'guest'} uid={user?.uid || 'guest'}/>;
}
