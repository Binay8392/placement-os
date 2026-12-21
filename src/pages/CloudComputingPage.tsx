import { recordActivity } from '@/features/learning-analytics/activityStore';
import { cloudActivity } from '@/features/learning-analytics/adapters';
import { useEffect, useRef, useState } from 'react';
import {
 ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Cloud, Clock, Flag, GraduationCap,
 Layers3, ListChecks, LockKeyhole, Play, RotateCcw, Server, ShieldCheck, Target, Timer, Trophy, XCircle, Zap,
} from 'lucide-react';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { QUESTIONS, QUESTION_BY_ID, TOPICS, REFERENCES } from '@/features/cloud-computing/questions';
import { TESTS, EMPTY_STORE, startSession, updateStore, loadStore, optionOrder, formatTime, stats, type Session, type TestStore, type Action } from '@/features/cloud-computing/testEngine';

const topicIcons=[Cloud,Layers3,Server,Cloud,Server,ShieldCheck,Target,Layers3,Zap,GraduationCap];
const letters=['A','B','C','D'];
const panel='rounded-2xl border border-border bg-card shadow-sm';
const sub='text-sm text-muted-foreground';
const storageKey=(uid:string)=>'preptrack-cloud-tests-v1:'+uid;
function read(uid:string){try{return loadStore(localStorage.getItem(storageKey(uid)));}catch{return EMPTY_STORE;}}
function Metric({label,value,detail,icon:Icon}:{label:string;value:string|number;detail?:string;icon:typeof Clock}){
 return <div className={cn(panel,'min-w-0 p-4')}><div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Icon className="h-4 w-4 shrink-0 text-primary"/>{label}</div><p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">{value}</p>{detail&&<p className="mt-1 text-xs text-muted-foreground">{detail}</p>}</div>;
}
function Progress({value,className}:{value:number;className?:string}){
 return <div className={cn('h-2 overflow-hidden rounded-full bg-muted',className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-[width] duration-300" style={{width:`${Math.max(0,Math.min(value,100))}%`}}/></div>;
}

function Hub({history,onStart,onReview}:{history:Session[];onStart:(id:string)=>void;onReview:(s:Session)=>void}){
 const best=history.length?Math.max(...history.map(s=>stats(s).score)):0;
 const answered=history.reduce((n,s)=>n+stats(s).answered,0);
 const minutes=history.reduce((n,s)=>n+stats(s).elapsedMs,0);
 const practiced=new Set(history.flatMap(s=>s.questionIds.filter(id=>s.answers[id]!==undefined)));
 return <>
  <section className="relative overflow-hidden rounded-3xl border border-teal-500/20 bg-gradient-to-br from-[#08182a] via-[#102d42] to-[#12443f] p-5 text-white shadow-lg sm:p-8">
   <div aria-hidden className="pointer-events-none absolute -right-20 -top-40 h-96 w-96 rounded-full border-[50px] border-cyan-300/5"/><div aria-hidden className="pointer-events-none absolute right-12 top-14 hidden text-cyan-300/10 lg:block"><Cloud className="h-44 w-44" strokeWidth={0.8}/></div>
   <div className="relative max-w-3xl">
    <div className="mb-4 flex items-center gap-2 text-sm font-medium text-cyan-200"><span className="rounded-lg bg-cyan-300/15 p-2"><Cloud className="h-5 w-5"/></span> PrepTrack learning lab</div>
    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Cloud Computing</h1>
    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">Build your cloud fundamentals and sharpen placement readiness with 100 exam-style MCQs, timed assessments and detailed answer review.</p>
    <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-slate-300"><Button className="bg-teal-300 text-slate-950 hover:bg-teal-200" onClick={()=>onStart('quick')}><Play className="mr-2 h-4 w-4"/>Start quick test</Button><span className="flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-teal-300"/>No AI credits</span></div>
   </div>
   <div className="relative mt-7 max-w-xl"><div className="mb-2 flex justify-between text-xs text-cyan-100"><span>Question bank coverage</span><span className="font-mono">{practiced.size} / {QUESTIONS.length}</span></div><div className="h-2 rounded-full bg-white/15"><div className="h-2 rounded-full bg-teal-300" style={{width:`${practiced.size}%`}}/></div></div>
  </section>
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
   <Metric label="Question bank" value={QUESTIONS.length} detail="4 options per question" icon={BookOpen}/>
   <Metric label="Completed tests" value={history.length} detail={`${answered} answered`} icon={ListChecks}/>
   <Metric label="Best score" value={history.length?`${best}%`:'—'} icon={Trophy}/>
   <Metric label="Time spent" value={formatTime(minutes)} detail="Across saved tests" icon={Clock}/>
  </div>
  <section className="space-y-3"><div><h2 className="text-xl font-bold tracking-tight">Timed assessments</h2><p className={sub}>Choose a test length. The countdown starts immediately and answers are revealed only after submission.</p></div>
   <div className="grid gap-3 lg:grid-cols-3">{TESTS.map((test,i)=>{const Icon=[Zap,Target,Trophy][i];return <article key={test.id} className={cn(panel,'flex flex-col gap-4 p-5',i===2?'border-teal-500/35':'')}><div className="flex items-center justify-between"><div className="rounded-xl bg-primary/10 p-2.5 text-primary"><Icon className="h-5 w-5"/></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{test.count} MCQs</span></div><div><h3 className="text-lg font-bold">{test.label}</h3><p className={cn(sub,'mt-1')}>{test.description}</p></div><div className="flex items-center gap-2 text-sm font-medium"><Timer className="h-4 w-4 text-muted-foreground"/>{test.minutes} min<span className="text-muted-foreground">· No negative marking</span></div><Button variant={i===2?'default':'outline'} className="mt-auto justify-between" onClick={()=>onStart(test.id)}>Start {test.count}-question test <ArrowRight className="h-4 w-4"/></Button></article>})}</div>
  </section>
  <section className="space-y-3"><div><h2 className="text-xl font-bold tracking-tight">Topic practice</h2><p className={sub}>Review the concepts, then take a 10-question, 10-minute topic test.</p></div>
   <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{TOPICS.map((topic,i)=>{const Icon=topicIcons[i];const done=QUESTIONS.filter(q=>q.topic===topic.id&&practiced.has(q.id)).length;return <article key={topic.id} className={cn(panel,'flex flex-col gap-3 p-4')}><div className="flex items-start gap-3"><div className="rounded-xl bg-primary/10 p-2.5 text-primary"><Icon className="h-5 w-5"/></div><div className="min-w-0"><h3 className="font-semibold">{topic.title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{topic.summary}</p></div></div><ul className="space-y-1.5 text-sm">{topic.concepts.map(c=><li key={c} className="flex items-center gap-2"><Check className="h-3.5 w-3.5 shrink-0 text-teal-500"/>{c}</li>)}</ul><div className="mt-auto pt-1"><div className="mb-2 flex items-center justify-between text-xs text-muted-foreground"><span>{done}/10 practised</span><span>10 min</span></div><Progress value={done*10}/><Button variant="ghost" className="mt-2 w-full justify-between text-primary" onClick={()=>onStart(topic.id)}>Take topic test <ChevronRight className="h-4 w-4"/></Button></div></article>})}</div>
  </section>
  <section className={cn(panel,'p-4 sm:p-5')}><h2 className="text-xl font-bold tracking-tight">Recent attempts</h2><p className={sub}>Resume your review of previously completed tests. Stored for your account on this device.</p>{history.length===0?<div className="mt-4 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Your score, elapsed time and accuracy will appear here after your first test.</div>:<div className="mt-4 divide-y divide-border">{history.map(s=>{const a=stats(s);return <button key={s.id} onClick={()=>onReview(s)} className="flex w-full flex-wrap items-center gap-3 rounded-lg p-3 text-left hover:bg-muted/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><div className="rounded-lg bg-muted p-2"><Trophy className="h-4 w-4 text-primary"/></div><div className="min-w-0 flex-1"><p className="font-medium">{s.label}</p><p className="text-xs text-muted-foreground">{new Date(s.finishedAt!).toLocaleString()} · {a.correct}/{a.total} correct</p></div><span className="text-sm font-semibold tabular-nums">{a.score}%</span><span className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums"><Clock className="h-3.5 w-3.5"/>{formatTime(a.elapsedMs)}</span><ChevronRight className="h-4 w-4"/></button>})}</div>}</section>
  <section className="rounded-xl border border-border bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground"><p><strong className="text-foreground">Question source:</strong> 100 original PYQ-style, syllabus-aligned questions; not verified verbatim previous-year exam questions.</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{REFERENCES.map(r=><a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{r.label}</a>)}</div></section>
 </>;
}
function Test({s,onAction}:{s:Session;onAction:(a:Action)=>void}){
 const [confirm,setConfirm]=useState(false);
 const q=QUESTION_BY_ID[s.questionIds[s.current]],a=stats(s), remaining=Math.max(0,s.deadline-s.lastAt),marked=s.marked.includes(q.id);
 const order=optionOrder(s.id,q.id);
 const pal=(id:string,i:number)=>cn('relative h-10 rounded-lg border text-xs font-semibold tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',s.current===i?'ring-2 ring-primary ring-offset-2 ring-offset-background':'',s.answers[id]!==undefined?'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300':s.visited.includes(id)?'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300':'border-border bg-muted text-muted-foreground');
 return <>
  <section className="rounded-2xl border border-teal-500/20 bg-gradient-to-br from-[#08182a] to-[#16423f] p-4 text-white sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div className="min-w-0"><div className="flex items-center gap-2 text-xs font-medium text-teal-200"><Cloud className="h-4 w-4"/>Cloud Computing assessment</div><h1 className="mt-1 text-2xl font-bold">{s.label}</h1><p className="mt-1 text-xs text-slate-300">Question {s.current+1} of {a.total} · {a.answered} answered</p></div><div className={cn('rounded-xl border bg-black/20 px-4 py-3 text-center min-w-[125px]',remaining<=60000?'border-rose-400/80 text-rose-300':'border-teal-200/20 text-teal-100')}><div className="flex items-center justify-center gap-1.5 text-xs"><Timer className="h-4 w-4"/>Time remaining</div><div role="timer" aria-label="Time remaining" className="mt-1 text-3xl font-bold tabular-nums">{formatTime(remaining,true)}</div></div></div><div className="mt-4 h-2 rounded-full bg-white/15"><div className="h-2 rounded-full bg-teal-300" style={{width:`${a.answered/a.total*100}%`}}/></div><div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-300"><span>Elapsed: <strong className="text-white tabular-nums">{formatTime(a.elapsedMs)}</strong></span><span>Timer continues in the background</span></div></section>
  <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
   <section className={cn(panel,'min-w-0 space-y-5 p-4 sm:p-6')}><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{TOPICS.find(t=>t.id===q.topic)?.title}</span><span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{q.difficulty}</span></div><span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="h-4 w-4"/>This question: <span className="font-semibold tabular-nums text-foreground">{formatTime(s.timeMs[q.id]??0)}</span></span></div>
    <h2 className="text-xl font-semibold leading-relaxed sm:text-2xl">{s.current+1}. {q.prompt}</h2>
    <div role="radiogroup" aria-label="Answer options" className="space-y-3">{order.map((option,i)=>{const selected=s.answers[q.id]===option;return <label key={option} className={cn('relative flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm leading-relaxed transition-colors sm:p-4 sm:text-base',selected?'border-primary bg-primary/10':'border-border hover:border-primary/50 hover:bg-muted/50')}><input type="radio" name={'cloud-answer-'+q.id} checked={selected} onChange={()=>onAction({type:'answer',value:option})} className="sr-only peer"/><span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-primary',selected?'border-primary bg-primary text-primary-foreground':'border-border bg-muted text-muted-foreground')}>{letters[i]}</span><span className="min-w-0 flex-1">{q.options[option]}</span>{selected&&<CheckCircle2 className="h-5 w-5 shrink-0 text-primary"/>}</label>})}</div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={()=>onAction({type:'mark'})}><Flag className={cn('mr-2 h-4 w-4',marked&&'fill-amber-400 text-amber-500')}/>{marked?'Unmark review':'Mark for review'}</Button><Button variant="ghost" size="sm" disabled={s.answers[q.id]===undefined} onClick={()=>onAction({type:'clear'})}><RotateCcw className="mr-2 h-4 w-4"/>Clear answer</Button></div>
    <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4"><Button variant="outline" disabled={s.current===0} onClick={()=>onAction({type:'navigate',index:s.current-1})}><ArrowLeft className="mr-2 h-4 w-4"/>Previous</Button>{s.current<a.total-1?<Button onClick={()=>onAction({type:'navigate',index:s.current+1})}>Next question<ArrowRight className="ml-2 h-4 w-4"/></Button>:<Button onClick={()=>setConfirm(true)}>Finish test<CheckCircle2 className="ml-2 h-4 w-4"/></Button>}</div>
   </section>
   <aside className={cn(panel,'space-y-4 p-4 xl:sticky xl:top-20')}><div><h2 className="text-sm font-semibold">Question navigator</h2><p className="mt-1 text-xs text-muted-foreground">Jump to any question before submitting.</p></div><div className="grid grid-cols-3 gap-2 text-center">{[[a.answered,'Answered'],[a.skipped,'Unanswered'],[s.marked.length,'Flagged']].map(([n,label])=><div key={label} className="rounded-lg bg-muted/60 p-2"><p className="text-lg font-bold tabular-nums">{n}</p><p className="text-[10px] text-muted-foreground">{label}</p></div>)}</div><div className="grid max-h-[330px] grid-cols-6 gap-2 overflow-y-auto p-1 sm:grid-cols-10 xl:grid-cols-5">{s.questionIds.map((id,i)=><button type="button" key={id} className={pal(id,i)} aria-label={`Question ${i+1}${s.answers[id]!==undefined?', answered':', unanswered'}${s.marked.includes(id)?', marked for review':''}`} aria-current={s.current===i?'step':undefined} onClick={()=>onAction({type:'navigate',index:i})}>{i+1}{s.marked.includes(id)&&<Flag className="absolute right-0.5 top-0.5 h-2.5 w-2.5 fill-amber-400 text-amber-500"/>}</button>)}</div><div className="flex flex-wrap gap-x-3 gap-y-2 text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-emerald-500/30"/>Answered</span><span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-amber-500/30"/>Visited</span><span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-muted border"/>Unvisited</span></div><Button className="w-full" onClick={()=>setConfirm(true)}>Submit test</Button>{confirm&&<div role="alertdialog" aria-label="Confirm test submission" className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3"><p className="text-sm font-semibold">Submit your answers?</p><p className="text-xs text-muted-foreground">{a.answered} answered, {a.skipped} unanswered. You cannot change answers after submitting.</p><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>setConfirm(false)}>Continue test</Button><Button size="sm" onClick={()=>onAction({type:'submit'})}>Confirm submit</Button></div></div>}<p className="text-xs leading-relaxed text-muted-foreground">Your attempt is saved on this device. Leaving or refreshing does not pause the countdown. Time away is attributed to the last open question.</p></aside>
  </div>
 </>;
}
function Review({s,onHome,onRetry}:{s:Session;onHome:()=>void;onRetry:()=>void}){
 const a=stats(s),[filter,setFilter]=useState<'all'|'wrong'|'skipped'|'correct'>('all');
 const ids=s.questionIds.filter(id=>filter==='all'||(filter==='correct'?s.answers[id]===QUESTION_BY_ID[id].correct:filter==='skipped'?s.answers[id]===undefined:s.answers[id]!==undefined&&s.answers[id]!==QUESTION_BY_ID[id].correct));
 return <>
  <Button variant="ghost" className="w-fit" onClick={onHome}><ArrowLeft className="mr-2 h-4 w-4"/>Cloud Computing</Button>
  <section className="overflow-hidden rounded-3xl border border-teal-500/20 bg-gradient-to-br from-[#08182a] to-[#12443f] p-5 text-white sm:p-7"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="flex items-center gap-2 text-sm font-medium text-teal-200"><Trophy className="h-5 w-5"/>{s.reason==='timeout'?'Time expired · automatically submitted':'Assessment complete'}</p><h1 className="mt-2 text-3xl font-bold">{s.label} results</h1><p className="mt-2 text-sm text-slate-300">{a.correct} of {a.total} correct · {a.accuracy}% accuracy on answered questions</p></div><div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full p-2" style={{background:`conic-gradient(#5eead4 ${a.score}%, #ffffff24 0)`}}><div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[#102d35]"><strong className="text-3xl font-bold tabular-nums">{a.score}%</strong><span className="text-xs text-slate-300">Score</span></div></div></div><div className="mt-5"><Button className="bg-teal-300 text-slate-950 hover:bg-teal-200" onClick={onRetry}><RotateCcw className="mr-2 h-4 w-4"/>Take another test</Button></div></section>
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric icon={CheckCircle2} value={a.correct} label="Correct"/><Metric icon={XCircle} value={a.wrong} label="Incorrect"/><Metric icon={Flag} value={a.skipped} label="Skipped"/><Metric icon={Clock} value={formatTime(a.elapsedMs)} label="Total time taken" detail={`Limit: ${formatTime(s.durationMs)}`}/></div>
  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><section className={cn(panel,'space-y-4 p-4 sm:p-5')}><h2 className="text-lg font-bold">Accuracy by topic</h2>{a.topics.map(t=><div key={t.id}><div className="mb-1.5 flex flex-wrap justify-between gap-1 text-xs"><span className="font-medium">{t.title}</span><span className="text-muted-foreground tabular-nums">{t.correct}/{t.total}</span></div><Progress value={t.correct/t.total*100}/></div>)}</section><section className={cn(panel,'space-y-4 p-4 sm:p-5')}><div><h2 className="text-lg font-bold">Time analysis</h2><p className={sub}>Average time per visited question: <strong className="text-foreground tabular-nums">{formatTime(a.averageMs)}</strong></p></div>{a.topics.map(t=><div key={t.id}><div className="mb-1.5 flex justify-between gap-2 text-xs"><span>{t.title}</span><span className="font-medium tabular-nums">{formatTime(t.timeMs)}</span></div><div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary/70" style={{width:`${a.elapsedMs?t.timeMs/a.elapsedMs*100:0}%`}}/></div></div>)}<p className="text-xs text-muted-foreground">Time includes idle/background time and repeat visits. Displayed times are rounded down to seconds.</p></section></div>
  <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">Answer review</h2><p className={sub}>Compare your answer with the correct option and explanation.</p></div><div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">{([['all','All'],['wrong','Incorrect'],['skipped','Skipped'],['correct','Correct']] as const).map(([value,label])=><Button key={value} size="sm" variant={filter===value?'default':'ghost'} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</Button>)}</div></div>
   {ids.length===0?<div className={cn(panel,'p-5 text-center text-sm text-muted-foreground')}>No questions in this filter.</div>:ids.map(id=>{const q=QUESTION_BY_ID[id],chosen=s.answers[id],correct=chosen===q.correct,unanswered=chosen===undefined,order=optionOrder(s.id,id);return <article key={id} className={cn(panel,'space-y-4 p-4 sm:p-5')}><div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className={cn('flex items-center gap-1.5 rounded-full px-3 py-1 font-medium',correct?'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300':unanswered?'bg-muted text-muted-foreground':'bg-rose-500/10 text-rose-700 dark:text-rose-300')}>{correct?<CheckCircle2 className="h-3.5 w-3.5"/>:unanswered?<Flag className="h-3.5 w-3.5"/>:<XCircle className="h-3.5 w-3.5"/>}{correct?'Correct':unanswered?'Skipped':'Incorrect'}</span><span className="flex items-center gap-1 text-muted-foreground"><Clock className="h-3.5 w-3.5"/>{formatTime(s.timeMs[id]??0)} spent</span></div><h3 className="font-semibold leading-relaxed">{s.questionIds.indexOf(id)+1}. {q.prompt}</h3><div className="grid gap-2 sm:grid-cols-2">{order.map((option,i)=><div key={option} className={cn('flex gap-2 rounded-lg border p-3 text-sm leading-relaxed',option===q.correct?'border-emerald-500/40 bg-emerald-500/10':option===chosen?'border-rose-500/40 bg-rose-500/10':'border-border')}><span className="font-bold">{letters[i]}.</span><div className="flex-1">{q.options[option]}{option===q.correct&&<div className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">Correct answer</div>}{option===chosen&&<div className={cn('mt-1 text-xs font-medium',correct?'text-emerald-700 dark:text-emerald-300':'text-rose-700 dark:text-rose-300')}>Your answer</div>}</div></div>)}</div><div className="rounded-xl bg-primary/5 p-3 text-sm leading-relaxed"><p className="mb-1 flex items-center gap-2 font-semibold text-primary"><BookOpen className="h-4 w-4"/>Explanation</p>{q.explanation}</div></article>})}
  </section>
 </>;
}
function Academy({uid}:{uid:string}){
 const [store,setStore]=useState<TestStore>(()=>read(uid));
 const storeRef=useRef(store);
 const [reviewId,setReviewId]=useState<string|null>(null);
 const [saveError,setSaveError]=useState(false);
 function commit(next:TestStore){
  if(next===storeRef.current)return;
  const before=storeRef.current.active;
  storeRef.current=next;setStore(next);
  try{localStorage.setItem(storageKey(uid),JSON.stringify(next));setSaveError(false);}catch{setSaveError(true);}
  if(before&&!next.active){const finished=next.history.find(s=>s.id===before.id);if(finished)recordActivity(uid,cloudActivity(finished));setReviewId(before.id);window.scrollTo({top:0,behavior:'auto'});}
 }
 const actionRef=useRef<(action:Action)=>void>(()=>{});
 actionRef.current=action=>commit(updateStore(storeRef.current,action));
 useEffect(()=>{
  try{localStorage.setItem(storageKey(uid),JSON.stringify(storeRef.current));}catch{setSaveError(true);}
  if(!store.active)return;
  const tick=()=>actionRef.current({type:'tick'});
  const timer=window.setInterval(tick,1000);
  const visibility=()=>{if(!document.hidden)tick();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('focus',tick);
  return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('focus',tick);};
 },[uid,Boolean(store.active)]);
 function start(id:string){
  if(storeRef.current.active)return;
  setReviewId(null);commit({...storeRef.current,active:startSession(id)});window.scrollTo({top:0,behavior:'auto'});
 }
 const review=store.history.find(s=>s.id===reviewId);
 return <main className="mx-auto max-w-[1450px] min-w-0 space-y-5 px-3 py-5 sm:px-6 lg:px-8">
  {saveError&&<div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Local storage is unavailable. Keep this page open; this attempt may not survive a reload.</div>}
  {store.active?<Test key={store.active.id} s={store.active} onAction={a=>actionRef.current(a)}/>:review?<Review key={review.id} s={review} onHome={()=>{setReviewId(null);window.scrollTo({top:0,behavior:'auto'});}} onRetry={()=>{setReviewId(null);window.scrollTo({top:0,behavior:'auto'});}}/>:<Hub history={store.history} onStart={start} onReview={s=>{setReviewId(s.id);window.scrollTo({top:0,behavior:'auto'});}}/>}
 </main>;
}
export default function CloudComputingPage(){
 const {user}=useFirebaseAuth();
 return <Academy key={user?.uid??'guest'} uid={user?.uid??'guest'}/>;
}
