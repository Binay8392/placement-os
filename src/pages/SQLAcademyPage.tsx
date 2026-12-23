import { recordActivity } from '@/features/learning-analytics/activityStore';
import { activityId } from '@/features/learning-analytics/activity';
import { useReadingActivity } from '@/features/learning-analytics/LearningActivityTracker';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight, ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Code2,
  Database, Eye, Filter, GraduationCap, Lightbulb, ListChecks, Loader2, LockKeyhole, Play, RotateCcw,
  Search, Terminal, Trophy, XCircle, Zap, CircleHelp, Table2, BookMarked,
} from 'lucide-react';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ALL_QUESTIONS, MODULES, QUESTION_COUNT, type Module, type Question } from '@/features/sql-academy/curriculum';
import { TABLES, SQL_TEST_CASE_COUNT } from '@/features/sql-academy/database';
import { questionTables, schemaErrorHint } from '@/features/sql-academy/practiceContext';
import { DataTable, SchemaView, VisualLesson } from '@/features/sql-academy/VisualLesson';
import { executeSql,prepareSqlEngine,disposeSqlEngine,type SqlRunStatus } from '@/features/sql-academy/runner';
import type { Request, Response } from '@/features/sql-academy/engine';
import { readSqlDraft, saveSqlDraft, MAX_SQL_LENGTH } from '@/features/sql-academy/editorDrafts';
import { savePracticeDraft } from '@/features/github-sync/practiceArchive';
import type { SqlEditorProps } from '@/features/sql-academy/SqlEditor';

type View='learn'|'practice'|'playground';
type Progress={solved:string[];quizzes:string[];assisted:string[];revealed:string[];lastModule:string};
const blankProgress=():Progress=>({solved:[],quizzes:[],assisted:[],revealed:[],lastModule:MODULES[0].id});
const storageKey=(uid:string)=>`preptrack-sql-academy-v1:${uid}`;
function loadProgress(uid:string):Progress{
 try{
  const raw=JSON.parse(localStorage.getItem(storageKey(uid))||'null');
  if(!raw)return blankProgress();
  const validQuestions=new Set(ALL_QUESTIONS.map(x=>x.question.id));const validModules=new Set(MODULES.map(m=>m.id));
  const safe=(value:unknown,ids:Set<string>)=>Array.isArray(value)?[...new Set(value.filter(x=>typeof x==='string'&&ids.has(x)))]:[];
  return {solved:safe(raw.solved,validQuestions),quizzes:safe(raw.quizzes,validModules),assisted:safe(raw.assisted,validQuestions),revealed:safe(raw.revealed,validQuestions),lastModule:validModules.has(raw.lastModule)?raw.lastModule:MODULES[0].id};
 }catch{return blankProgress();}
}
const levels=['Foundation','Intermediate','Advanced'] as const;
const levelStyle={Foundation:'text-emerald-600 dark:text-emerald-400',Intermediate:'text-amber-600 dark:text-amber-400',Advanced:'text-violet-600 dark:text-violet-300'};
const difficultyStyle={Easy:'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',Medium:'text-amber-600 dark:text-amber-400 bg-amber-500/10',Hard:'text-rose-600 dark:text-rose-400 bg-rose-500/10'};
const keywords=/\b(SELECT|FROM|WHERE|AS|DISTINCT|AND|OR|NOT|IN|BETWEEN|LIKE|IS|NULL|ORDER|BY|ASC|DESC|LIMIT|OFFSET|HAVING|GROUP|JOIN|LEFT|RIGHT|INNER|OUTER|ON|CASE|WHEN|THEN|ELSE|END|WITH|RECURSIVE|UNION|ALL|INTERSECT|EXCEPT|OVER|PARTITION|ROWS|CURRENT|ROW|UNBOUNDED|PRECEDING|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|INDEX|TABLE|BEGIN|COMMIT|ROLLBACK|EXPLAIN|QUERY|PLAN|PRIMARY|KEY|INTEGER|TEXT)\b/gi;
function SqlCode({sql}:{sql:string}){
 const parts=sql.split(keywords);
 return <pre className="max-w-full overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#0c1728] p-4 font-mono text-xs leading-[1.85] text-slate-200 sm:text-sm"><code>{parts.map((part,i)=><span key={i} className={i%2===1?'font-semibold text-cyan-300':undefined}>{part}</span>)}</code></pre>;
}
const LazySqlEditor=lazy(()=>import('@/features/sql-academy/SqlEditor').then(module=>({default:module.SqlEditor})));
function Editor(props:SqlEditorProps){
 return <Suspense fallback={<div role="status" className="flex h-[310px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0d1727] text-sm text-slate-300"><Loader2 className="h-5 w-5 animate-spin"/> Loading SQL editor…</div>}><LazySqlEditor {...props}/></Suspense>;
}
const formatSqlTime=(ms:number)=>ms>=1000?`${(ms/1000).toFixed(1)} s`:`${ms} ms`;
function Feedback({result,busy,label,expectedOnly=false,question,runStatus,onCancel}:{result:Response|null;busy:boolean;label:string;expectedOnly?:boolean;question?:Question;runStatus?:SqlRunStatus|null;onCancel?:()=>void}){
 if(busy){
  const checking=runStatus?.phase==='checking'?runStatus:null;
  const loading=!runStatus||runStatus.phase==='loading';
  return <div role="status" className="space-y-3 rounded-xl border border-border bg-muted/20 p-4 text-sm">
   <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 flex-1 items-start gap-3"><Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-primary"/><div><p className="font-medium">{loading?'Loading local SQLite engine…':checking?`Checking test cases · ${checking.completed}/${checking.total} completed`:'Executing SQL on your device…'}</p><p className="mt-1 text-xs text-muted-foreground">{loading?'Initializing WebAssembly. Your query has not started yet.':checking?checking.completed===checking.total?'Preparing results…':checking.step==='reference'?`Preparing reference test ${checking.completed+1}`:checking.step==='submission'?`Running your query on test ${checking.completed+1}`:'Preparing next test…':'The database runs in an isolated browser worker.'}</p></div></div>{onCancel&&<Button size="sm" type="button" variant="outline" onClick={onCancel} className="shrink-0 gap-1.5"><XCircle className="h-4 w-4"/> Stop</Button>}</div>
   {checking&&<div role="progressbar" aria-label="SQL test cases completed" aria-valuemin={0} aria-valuemax={checking.total} aria-valuenow={checking.completed} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{width:`${100*checking.completed/checking.total}%`}}/></div>}
  </div>;
 }
 if(!result)return <div className="rounded-xl border border-dashed border-border p-5 text-center"><Terminal className="mx-auto mb-2 h-5 w-5 text-muted-foreground"/><p className="text-sm font-medium">{label}</p><p className="mt-1 text-xs text-muted-foreground">Output, row counts and feedback will appear here.</p></div>;
 const schemaHint=schemaErrorHint([result.error??'',...(result.checks??[]).filter(c=>!c.passed).map(c=>c.message)],question?questionTables(question.id):undefined);
 return <div className="space-y-3" aria-live="polite">
  {(result.error||result.message)&&<div className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-sm',result.error||result.passed===false?'border-rose-500/25 bg-rose-500/5':result.passed?'border-emerald-500/25 bg-emerald-500/5':'border-border bg-muted/30')}>
    {result.error||result.passed===false?<XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500"/>:result.passed?<CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500"/>:<Terminal className="mt-0.5 h-5 w-5 shrink-0 text-primary"/>}<div className="min-w-0 flex-1"><p className="break-words font-medium">{result.error||result.message}</p><p className="mt-1 text-xs text-muted-foreground">{result.errorCode==='engine-load'?'Engine did not start':`${formatSqlTime(result.elapsedMs)} ${result.errorCode?'before stopping':'SQL execution'}`}{result.totalMs!==undefined?` · ${formatSqlTime(result.totalMs)} total`:''}</p></div></div>}
  {!!result.checks?.length&&<TestCaseResults checks={result.checks}/>}
  {schemaHint&&<div role="note" className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-sm leading-relaxed"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"/><div><strong>Schema hint: </strong>{schemaHint}</div></div>}
  {result.caseHint&&<div role="note" className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-sm leading-relaxed"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"/><div><strong>Text comparison hint: </strong>{result.caseHint}</div></div>}
  <div className={cn('grid min-w-0 gap-3',result.actual&&result.expected&&'xl:grid-cols-2')}>
   {result.actual&&<DataTable table={result.actual} title="Your output" limit={100}/>}
   {result.expected&&<DataTable table={result.expected} title={expectedOnly?'Expected sample output':'Expected sample output'} limit={100}/>}
  </div>
 </div>;
}
function TestCaseResults({checks}:{checks:NonNullable<Response['checks']>}){
 const accepted=checks.filter(c=>c.passed).length;
 const firstFailed=checks.findIndex(c=>!c.passed);
 return <section aria-label="Test case results" className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h3 className="text-sm font-semibold">Test cases</h3>
   <span className={cn('text-sm font-bold tabular-nums',accepted===checks.length?'text-emerald-600 dark:text-emerald-400':'text-foreground')}>{accepted}/{checks.length} passed</span>
  </div>
  <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="SQL tests passed" aria-valuemin={0} aria-valuemax={checks.length} aria-valuenow={accepted}><div className="h-full rounded-full bg-emerald-500" style={{width:`${100*accepted/checks.length}%`}}/></div>
  <div role="list" aria-label="Individual test statuses" className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
   {checks.map((check,i)=><div key={check.name} role="listitem" aria-label={`Test ${i+1}: ${check.name}, ${check.passed?'passed':'failed'}`} title={`${check.name} — ${check.passed?'Passed':'Failed'}`} className={cn('flex items-center justify-center gap-1 rounded-md border px-1 py-2 text-[10px] font-semibold tabular-nums',check.passed?'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300':'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300')}>
    {check.passed?<CheckCircle2 aria-hidden className="h-3 w-3 shrink-0"/>:<XCircle aria-hidden className="h-3 w-3 shrink-0"/>}{String(i+1).padStart(2,'0')}
   </div>)}
  </div>
  {firstFailed>=0&&<div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3"><p className="text-xs font-semibold">First failed case · {firstFailed+1}. {checks[firstFailed].name}</p><p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{checks[firstFailed].message}</p></div>}
  <details className="rounded-lg border border-border">
   <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-primary">View all {checks.length} test results</summary>
   <div className="divide-y divide-border border-t border-border">
    {checks.map((check,i)=><div key={check.name} className="flex items-start gap-2 p-3"><span className={cn('mt-0.5',check.passed?'text-emerald-500':'text-rose-500')}>{check.passed?<CheckCircle2 className="h-4 w-4"/>:<XCircle className="h-4 w-4"/>}</span><div><p className="text-xs font-semibold">{i+1}. {check.name} · {check.passed?'Passed':'Failed'}</p><p className="mt-1 break-words text-xs text-muted-foreground">{check.message}</p></div></div>)}
   </div>
  </details>
  <p className="text-[11px] text-muted-foreground">The output tables below show the sample database only. All {checks.length} cases must pass for acceptance.</p>
 </section>;
}
function DatabaseExplorer({expanded=false,questionId}:{expanded?:boolean;questionId?:string}){
 const required=questionId?questionTables(questionId):undefined;
 const isPractice=questionId!==undefined;
 // The keyed Practice explorer remounts on every question change, so selecting
 // an optional table for one problem cannot leak into the next problem.
 const [tableName,setTableName]=useState<string|null>(()=>isPractice?(required?.[0]??null):'employees');
 const [showRelationships,setShowRelationships]=useState(expanded);
 const table=TABLES.find(t=>t.name===tableName);
 const tableButton=(name:string,relevant:boolean)=>(
  <button type="button" key={name} onClick={()=>setTableName(name)} aria-pressed={tableName===name} aria-label={`Inspect ${name} table`} data-relevant={relevant?'true':'false'} className={cn('flex min-w-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-xs transition-colors',tableName===name?'border-primary/40 bg-primary/10 font-semibold text-primary':relevant?'border-primary/20 bg-primary/5 text-foreground hover:border-primary/40':'border-transparent bg-muted/50 text-muted-foreground hover:text-foreground')}>
   {relevant&&<Database aria-hidden className="h-3 w-3 shrink-0 text-primary"/>}{name}{tableName===name&&<Check aria-hidden className="h-3 w-3 shrink-0"/>}
  </button>
 );
 return <section aria-label="Practice database" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><Database className="h-4 w-4 text-primary"/> Practice database</h3><button type="button" onClick={()=>setShowRelationships(v=>!v)} aria-expanded={showRelationships} className="text-xs font-medium text-primary hover:underline">{showRelationships?'Hide relationships':'View relationships'}</button></div>
   {isPractice&&<div className="space-y-2 rounded-lg border border-primary/15 bg-primary/5 p-3">
    <p className="text-xs font-semibold">{required?.length?'Tables for this question':required?'No existing table required':'Choose a practice table'}</p>
    {required?.length?<><div className="flex flex-wrap gap-1.5" role="group" aria-label="Relevant tables">{required.map(t=>tableButton(t,true))}</div><p className="text-xs leading-relaxed text-muted-foreground">{required.length>1?'Select each relevant table to inspect its columns and records before writing your query.':'The relevant table opens automatically. Inspect its columns and sample records before writing your query.'}</p></>:<p className="text-xs leading-relaxed text-muted-foreground">{required?'This exercise creates its own data or generates rows without reading the sample tables. You can start in the editor below.':'Inspect the table names, columns and records before writing your query.'}</p>}
   </div>}
   {showRelationships&&<SchemaView/>}
   {isPractice&&<p className="text-[11px] font-medium text-muted-foreground">Other practice tables</p>}
   <div className="flex flex-wrap gap-1.5" role="group" aria-label={isPractice?'Other practice tables':'All practice tables'}>{TABLES.filter(t=>!required?.includes(t.name)).map(t=>tableButton(t.name,false))}</div>
   {table&&<div className="min-w-0 space-y-2" aria-label={`Schema for ${table.name}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold"><span className="text-primary">{table.name}</span> <span className="text-xs font-normal text-muted-foreground">schema</span></h4><span className="text-xs text-muted-foreground">{table.rows.length} sample rows</span></div>
    <p className="text-xs text-muted-foreground">{table.description}</p>
    <div className="flex flex-wrap gap-1.5">{table.columns.map((c,i)=><span key={c} className="rounded-md border border-border bg-muted/20 px-2 py-1 font-mono text-[10px]"><span className="font-semibold">{c}</span> <span className="text-muted-foreground">{table.fields[i].split(' ')[0]} {table.fields[i].includes('PRIMARY KEY')?'PK':table.fields[i].includes('REFERENCES')?'FK':''}</span></span>)}</div>
    <DataTable table={{columns:table.columns,rows:table.rows}} title={table.name} limit={table.rows.length}/>
   </div>}
 </section>;
}
function Learning({module,progress,markQuiz,onPractice,onNext,toPlayground,busy,onExecute,result,runStatus,onCancel}:{module:Module;progress:Progress;markQuiz:(id:string)=>void;onPractice:()=>void;onNext:()=>void;toPlayground:(sql:string)=>void;busy:boolean;onExecute:(request:Request)=>void;result:Response|null;runStatus:SqlRunStatus|null;onCancel:()=>void}){
 const [answer,setAnswer]=useState<number|null>(null);
 return <div className="space-y-4 min-w-0">
  <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center gap-2"><span className={cn('text-xs font-semibold',levelStyle[module.level])}>{module.level}</span><span className="text-xs text-muted-foreground">· {module.questions.length} exercises</span>{progress.quizzes.includes(module.id)&&<span className="ml-auto flex items-center gap-1 text-xs text-emerald-500"><CheckCircle2 className="h-4 w-4"/> Concept checked</span>}</div>
    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{module.title}</h2><p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{module.subtitle}</p>
    <h3 className="mb-3 mt-6 flex items-center gap-2 text-sm font-semibold"><BookOpen className="h-4 w-4 text-primary"/> Understand the concept</h3>
    <div className="grid gap-2 sm:grid-cols-2">{module.concepts.map((concept,i)=><div key={i} className="flex gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-3"><span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-primary"/><p className="text-sm leading-relaxed">{concept}</p></div>)}</div>
    <h3 className="mb-3 mt-6 flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4 text-primary"/> Visual walkthrough</h3>
    <VisualLesson key={module.id} module={module}/>
  </section>
  <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
   <div><h3 className="text-lg font-semibold">{module.example.title}</h3><p className="mt-1 text-xs text-muted-foreground">Worked example · click Run example to see the real data</p></div>
   <SqlCode sql={module.example.sql}/>
   <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={()=>onExecute({kind:'run',sql:module.example.sql})} className="gap-2"><Play className="h-4 w-4"/> Run example</Button><Button variant="outline" disabled={busy} onClick={()=>toPlayground(module.example.sql)} className="gap-2"><Code2 className="h-4 w-4"/> Edit in playground</Button></div>
   <p className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-sm leading-relaxed">{module.example.why}</p>
   <Feedback result={result} busy={busy} label="Inspect the example output" runStatus={runStatus} onCancel={onCancel}/>
  </section>
  <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
    <h3 className="flex items-center gap-2 text-lg font-semibold"><CircleHelp className="h-5 w-5 text-primary"/> Quick concept check</h3><p className="text-sm font-medium">{module.quiz.question}</p>
    <div className="grid gap-2 sm:grid-cols-2">{module.quiz.choices.map((choice,i)=><button type="button" key={choice} aria-pressed={answer===i} onClick={()=>{setAnswer(i);if(i===module.quiz.correct)markQuiz(module.id);}} className={cn('flex min-w-0 items-center gap-2 rounded-lg border p-3 text-left text-sm transition-colors',answer===i?(i===module.quiz.correct?'border-emerald-500/50 bg-emerald-500/10':'border-rose-500/50 bg-rose-500/5'):'border-border hover:border-primary/40 hover:bg-muted/40')}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-border text-xs font-semibold">{String.fromCharCode(65+i)}</span><span className="flex-1">{choice}</span>{answer===i&&(i===module.quiz.correct?<CheckCircle2 className="h-4 w-4 text-emerald-500"/>:<XCircle className="h-4 w-4 text-rose-500"/>)}</button>)}</div>
    {answer!==null&&<p role="status" className={cn('rounded-lg p-3 text-sm',answer===module.quiz.correct?'bg-emerald-500/10':'bg-rose-500/5')}><strong>{answer===module.quiz.correct?'Correct! ':'Not quite. '}</strong>{module.quiz.why}</p>}
    <div className="flex flex-wrap justify-between gap-2 pt-2"><Button disabled={busy} onClick={onPractice} className="gap-2">Practice {module.questions.length} questions <ArrowRight className="h-4 w-4"/></Button><Button variant="ghost" disabled={busy||MODULES[MODULES.length-1]?.id===module.id} onClick={onNext} className="gap-1">Next lesson <ChevronRight className="h-4 w-4"/></Button></div>
  </section>
 </div>;
}

const PAGE_SIZE=8;
function PracticeBank({module,question,solvedSet,busy,pickQuestion,pickModule}:{module:Module;question:Question;solvedSet:Set<string>;busy:boolean;pickQuestion:(q:Question)=>void;pickModule:(m:Module,q:Question)=>void}){
 const [open,setOpen]=useState(false);
 const [search,setSearch]=useState('');
 const [level,setLevel]=useState<'All'|Module['level']>('All');
 const [difficulty,setDifficulty]=useState<'All'|Question['difficulty']>('All');
 const [status,setStatus]=useState<'All'|'Unsolved'|'Accepted'>('All');
 const [page,setPage]=useState(0);
 const counts=useMemo(()=>levels.map(l=>{
  const questions=ALL_QUESTIONS.filter(x=>x.module.level===l);
  return {level:l,count:questions.length,solved:questions.filter(x=>solvedSet.has(x.question.id)).length};
 }),[solvedSet]);
 const matches=useMemo(()=>{
  const term=search.trim().toLowerCase();
  return ALL_QUESTIONS.filter(({module:m,question:q})=>
    (level==='All'||m.level===level)&&(difficulty==='All'||q.difficulty===difficulty)&&
    (status==='All'||(status==='Accepted'?solvedSet.has(q.id):!solvedSet.has(q.id)))&&
    (!term||(m.title+' '+q.title+' '+q.prompt+' '+m.level+' '+q.difficulty).toLowerCase().includes(term)));
 },[search,level,difficulty,status,solvedSet]);
 const pages=Math.max(1,Math.ceil(matches.length/PAGE_SIZE));
 const currentPage=Math.min(page,pages-1);
 const showBank=open||search.trim().length>0;
 const reset=()=>{setSearch('');setLevel('All');setDifficulty('All');setStatus('All');setPage(0);};
 const selectLevel=(l:'All'|Module['level'])=>{setLevel(l);setOpen(true);setPage(0);};
 const selectQuestion=(m:Module,q:Question)=>{pickModule(m,q);setOpen(false);setSearch('');};
 return <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><p className="flex items-center gap-1.5 text-xs font-semibold text-primary"><BookMarked className="h-3.5 w-3.5"/> SQL question bank</p><h2 className="mt-1 text-lg font-bold sm:text-xl">Practice questions</h2><p className="mt-1 text-xs text-muted-foreground">{QUESTION_COUNT} exercises · beginner to advanced · real query execution</p></div>
   <Button variant="outline" size="sm" disabled={busy} aria-expanded={showBank} onClick={()=>{if(showBank){setOpen(false);reset();}else{reset();setOpen(true);}}} className="gap-1.5"><ListChecks className="h-4 w-4"/>{showBank?'Close question bank':`Browse all ${QUESTION_COUNT} questions`}</Button>
  </div>
  <div className="grid grid-cols-3 gap-2">{counts.map(c=><button key={c.level} type="button" disabled={busy} onClick={()=>selectLevel(c.level)} aria-pressed={showBank&&level===c.level} className={cn('min-w-0 space-y-1 rounded-xl border p-2.5 text-left transition-colors sm:p-3',showBank&&level===c.level?'border-primary/40 bg-primary/10':'border-border bg-muted/20 hover:bg-muted/50')}><span className={cn('block text-[10px] font-bold sm:text-xs',levelStyle[c.level])}>{c.level==='Foundation'?'Beginner':c.level}</span><span className="block text-base font-bold tabular-nums sm:text-lg">{c.solved}<span className="text-xs font-normal text-muted-foreground"> / {c.count}</span></span><div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{width:`${100*c.solved/c.count}%`}}/></div><span className="block text-[10px] text-muted-foreground">accepted</span></button>)}</div>
  <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><input value={search} onChange={e=>{if(!showBank){setLevel('All');setDifficulty('All');setStatus('All');}setSearch(e.target.value);setOpen(true);setPage(0);}} disabled={busy} placeholder={`Search all ${QUESTION_COUNT} questions by topic or keyword`} aria-label="Search SQL questions" className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"/></div>
  {showBank?<div className="space-y-3">
   <div className="grid gap-2 sm:grid-cols-3">
    <label className="space-y-1 text-xs font-medium text-muted-foreground"><span>Level</span><select aria-label="Filter SQL level" value={level} disabled={busy} onChange={e=>{setLevel(e.target.value as typeof level);setPage(0);}} className="w-full rounded-lg border border-border bg-background p-2.5 text-sm text-foreground"><option value="All">All levels</option><option value="Foundation">Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
    <label className="space-y-1 text-xs font-medium text-muted-foreground"><span>Difficulty</span><select aria-label="Filter SQL difficulty" value={difficulty} disabled={busy} onChange={e=>{setDifficulty(e.target.value as typeof difficulty);setPage(0);}} className="w-full rounded-lg border border-border bg-background p-2.5 text-sm text-foreground"><option value="All">All difficulties</option><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
    <label className="space-y-1 text-xs font-medium text-muted-foreground"><span>Status</span><select aria-label="Filter SQL status" value={status} disabled={busy} onChange={e=>{setStatus(e.target.value as typeof status);setPage(0);}} className="w-full rounded-lg border border-border bg-background p-2.5 text-sm text-foreground"><option value="All">All questions</option><option>Unsolved</option><option>Accepted</option></select></label>
   </div>
   <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-muted-foreground" role="status">{matches.length} matching questions</p><Button variant="ghost" size="sm" disabled={busy} onClick={reset}>Reset filters</Button></div>
   {matches.length?<div className="divide-y divide-border rounded-xl border border-border">{matches.slice(currentPage*PAGE_SIZE,(currentPage+1)*PAGE_SIZE).map(({module:m,question:q})=><button key={q.id} type="button" disabled={busy} onClick={()=>selectQuestion(m,q)} className={cn('flex w-full min-w-0 items-center gap-2 p-3 text-left transition-colors hover:bg-muted/50',q.id===question.id?'bg-primary/5':'')}><span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-semibold',solvedSet.has(q.id)?'bg-emerald-500/10 text-emerald-500':'bg-muted text-muted-foreground')}>{solvedSet.has(q.id)?<CheckCircle2 aria-label="Accepted" className="h-4 w-4"/>:ALL_QUESTIONS.findIndex(x=>x.question.id===q.id)+1}</span><span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-snug">{q.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{m.title}</span></span><span className={cn('rounded-md px-2 py-1 text-[10px] font-semibold',difficultyStyle[q.difficulty])}>{q.difficulty}</span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground"/></button>)}</div>:<p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No matching exercises. Try changing the filters.</p>}
   {matches.length>PAGE_SIZE&&<div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><Button variant="outline" size="sm" disabled={busy||currentPage===0} onClick={()=>setPage(currentPage-1)}><ArrowLeft className="mr-1.5 h-3.5 w-3.5"/>Previous page</Button><span>Page {currentPage+1} of {pages}</span><Button variant="outline" size="sm" disabled={busy||currentPage===pages-1} onClick={()=>setPage(currentPage+1)}>Next page<ArrowRight className="ml-1.5 h-3.5 w-3.5"/></Button></div>}
  </div>:<div className="space-y-2">
   <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-semibold">{module.title}</span><span className="text-muted-foreground">{module.questions.filter(q=>solvedSet.has(q.id)).length}/{module.questions.length} accepted</span></div>
   <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{module.questions.map((q,i)=><button key={q.id} type="button" disabled={busy} aria-pressed={q.id===question.id} onClick={()=>pickQuestion(q)} className={cn('flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs leading-relaxed',q.id===question.id?'border-primary/40 bg-primary/10 font-semibold text-primary':'border-border text-muted-foreground hover:bg-muted/50')}><span className="shrink-0 tabular-nums">{solvedSet.has(q.id)?<CheckCircle2 className="h-3.5 w-3.5 text-emerald-500"/>:i+1}</span><span className="min-w-0 flex-1">{q.title}</span></button>)}</div>
  </div>}
 </section>;
}

function Academy({uid}:{uid:string}){
 const [progress,setProgress]=useState(()=>loadProgress(uid));
 const [moduleId,setModuleId]=useState(progress.lastModule);
 const module=MODULES.find(m=>m.id===moduleId)||MODULES[0];
 const [view,setView]=useState<View>('learn');
 useReadingActivity(uid,'sql',module.id,module.title,view==='learn');
 const [questionId,setQuestionId]=useState(module.questions[0].id);
 const question=module.questions.find(q=>q.id===questionId)||module.questions[0];
 const [drafts,setDrafts]=useState<Record<string,string>>(()=>{
  const values:Record<string,string>={};
  for(const {question} of ALL_QUESTIONS){const saved=readSqlDraft(uid,question.id);if(saved!==undefined)values[question.id]=saved;}
  return values;
 });
 const [draftStatuses,setDraftStatuses]=useState<Record<string,boolean>>({});
 const [playDraft,setPlayDraft]=useState(()=>{
  const saved=readSqlDraft(uid,'playground');
  return {code:saved??'SELECT name, salary FROM employees\nORDER BY salary DESC, id;',saved:saved!==undefined?true:undefined as boolean|undefined};
 });
 const playSql=playDraft.code;
 const [result,setResult]=useState<Response|null>(null);
 const [runStatus,setRunStatus]=useState<SqlRunStatus|null>(null);
 const abortRef=useRef<AbortController|null>(null);
 const mountedRef=useRef(false);
 useEffect(()=>{mountedRef.current=true;prepareSqlEngine();return ()=>{mountedRef.current=false;abortRef.current?.abort();disposeSqlEngine();};},[]);
 const stopSql=()=>abortRef.current?.abort();
 const [busy,setBusy]=useState(false);
 const busyRef=useRef(false);
 const [hint,setHint]=useState(false),[solution,setSolution]=useState(false),[confirmReset,setConfirmReset]=useState(false);
 const [storageOk,setStorageOk]=useState(true);
 const mainRef=useRef<HTMLDivElement>(null);
 const code=drafts[question.id]??'';
 const questionContext=questionTables(question.id);
 const draftSaved=draftStatuses[question.id]??(drafts[question.id]!==undefined?true:undefined);
 const solvedSet=useMemo(()=>new Set(progress.solved),[progress.solved]);
 const completeModules=MODULES.filter(m=>progress.quizzes.includes(m.id)&&m.questions.every(q=>solvedSet.has(q.id))).length;
 const percent=Math.round(solvedSet.size/QUESTION_COUNT*100);
 useEffect(()=>{try{localStorage.setItem(storageKey(uid),JSON.stringify(progress));setStorageOk(true);}catch{setStorageOk(false);}},[progress,uid]);
 const resetResult=()=>{setResult(null);setHint(false);setSolution(false);setConfirmReset(false);};
 const pickModule=(m:Module,nextView:View='learn',q?:Question)=>{
  if(busyRef.current)return;setModuleId(m.id);setQuestionId(q?.id||m.questions[0].id);setProgress(p=>({...p,lastModule:m.id}));setView(nextView);resetResult();
 };
 const pickQuestion=(q:Question)=>{if(busyRef.current)return;setQuestionId(q.id);resetResult();};
 const changeView=(v:View)=>{if(busyRef.current)return;setView(v);resetResult();};
 const markQuiz=(id:string)=>{recordActivity(uid,{id:activityId('sql-lesson',id),section:'sql',kind:'lesson',item:id,title:MODULES.find(m=>m.id===id)?.title??'SQL lesson quiz'});setProgress(p=>p.quizzes.includes(id)?p:{...p,quizzes:[...p.quizzes,id]});};
 const reveal=()=>{setSolution(true);setProgress(p=>p.revealed.includes(question.id)?p:{...p,revealed:[...p.revealed,question.id]});};
 const run=async(request:Request)=>{
   if(busyRef.current)return;
   busyRef.current=true;setBusy(true);setResult(null);setRunStatus({phase:'loading'});
   const controller=new AbortController();abortRef.current=controller;
   try{
    const response=await executeSql(request,status=>{if(mountedRef.current)setRunStatus(status);},controller.signal);if(!mountedRef.current||abortRef.current!==controller)return;setResult(response);
    // Operational failures and cancellations are not graded attempts.
    if(request.kind==='check'&&typeof response.passed==='boolean')recordActivity(uid,{section:'sql',kind:'practice',item:request.question.id,title:request.question.title,attempted:1,correct:response.passed===true?1:0,accepted:response.passed===true,assisted:progress.revealed.includes(request.question.id)});
    if(request.kind==='run'&&!response.errorCode)recordActivity(uid,{section:'sql',kind:'run',item:request.question?.id??'playground',title:request.question?.title??'SQL query executed'});
    if(request.kind==='check'&&response.passed){
      const id=request.question.id;
      savePracticeDraft(uid,'SQL',id,'sql',request.sql,progress.revealed.includes(id)?'Accepted (assisted)':'Accepted');
      setProgress(p=>p.solved.includes(id)?p:{...p,solved:[...p.solved,id],assisted:p.revealed.includes(id)?[...new Set([...p.assisted,id])]:p.assisted});
    }
   }finally{if(abortRef.current===controller){abortRef.current=null;busyRef.current=false;if(mountedRef.current){setBusy(false);setRunStatus(null);}}}
 };
 const changeCode=(v:string)=>{if(!busyRef.current&&v.length<=MAX_SQL_LENGTH){
  const saved=saveSqlDraft(uid,question.id,v);
  setDrafts(p=>({...p,[question.id]:v}));setDraftStatuses(p=>({...p,[question.id]:saved}));setResult(null);
 }};
 const changePlaySql=(v:string)=>{if(!busyRef.current&&v.length<=MAX_SQL_LENGTH){setPlayDraft({code:v,saved:saveSqlDraft(uid,'playground',v)});setResult(null);}};
 const runPractice=(check:boolean,sql=code)=>{if(sql.trim())void run({kind:check?'check':'run',sql,question});};
 const nextIndex=module.questions.findIndex(q=>q.id===question.id);
 const nextLesson=()=>{const next=MODULES[MODULES.indexOf(module)+1];if(next)pickModule(next);};
 const nextQuestion=()=>{const q=module.questions[nextIndex+1];if(q)pickQuestion(q);else{const next=MODULES[MODULES.indexOf(module)+1];if(next)pickModule(next,'practice');}};
 const resume=()=>{
  const first=MODULES.find(m=>!progress.quizzes.includes(m.id)||m.questions.some(q=>!solvedSet.has(q.id)))||MODULES[0];
  if(!progress.quizzes.includes(first.id))pickModule(first);else pickModule(first,'practice',first.questions.find(q=>!solvedSet.has(q.id)));
 };
 return <div className="mx-auto max-w-[1650px] space-y-4 px-3 pb-28 pt-4 sm:px-6 sm:pt-6 md:pb-10">
  <header className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#101d30] p-5 text-slate-100 shadow-lg sm:p-7">
   <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(6,182,212,0.22),transparent_56%)]"/>
   <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
    <div className="min-w-0 max-w-2xl">
     <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200"><Database className="h-4 w-4"/> PrepTrack learning lab</div>
     <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">SQL Academy</h1>
     <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">Learn SQL from your first SELECT to advanced placement queries. Visual lessons, real databases, and hands-on practice.</p>
     <div className="mt-4 flex flex-wrap gap-2"><Button className="bg-cyan-400 font-semibold text-slate-950 hover:bg-cyan-300" disabled={busy} onClick={resume}>Continue learning <ArrowRight className="ml-1.5 h-4 w-4"/></Button><Button variant="outline" className="border-white/20 bg-white/5 text-slate-100 hover:bg-white/10 hover:text-white" disabled={busy} onClick={()=>changeView('playground')}><Terminal className="mr-1.5 h-4 w-4"/> SQL playground</Button></div>
    </div>
    <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">{[{value:MODULES.length,label:'Lessons'},{value:QUESTION_COUNT,label:'Query exercises'},{value:solvedSet.size,label:'Accepted'},{value:completeModules,label:'Modules complete'}].map(stat=><div key={stat.label} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3"><p className="text-xl font-bold tabular-nums text-white sm:text-2xl">{stat.value}</p><p className="mt-1 text-[11px] text-slate-300">{stat.label}</p></div>)}</div>
   </div>
   <div className="relative mt-5"><div className="mb-2 flex items-center justify-between text-xs text-slate-300"><span>Practice progress · {solvedSet.size}/{QUESTION_COUNT} exercises</span><strong className="text-cyan-200">{percent}%</strong></div><div role="progressbar" aria-label="SQL practice progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-[width]" style={{width:`${percent}%`}}/></div></div>
  </header>
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-2.5 py-2">
   <div role="tablist" aria-label="SQL learning modes" className="flex max-w-full gap-1 overflow-x-auto">
    {([{id:'learn',label:'Learn',icon:BookOpen},{id:'practice',label:'Practice',icon:Code2},{id:'playground',label:'Playground',icon:Terminal}] as const).map(item=><button type="button" key={item.id} role="tab" aria-selected={view===item.id} disabled={busy} onClick={()=>changeView(item.id)} className={cn('flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm',view===item.id?'bg-primary/10 text-primary':'text-muted-foreground hover:bg-muted/50 hover:text-foreground')}><item.icon className="h-4 w-4"/>{item.label}</button>)}
   </div>
   <span className="flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5 text-emerald-500"/> SQLite runs on your device</span>
  </div>
  <div className="grid min-w-0 gap-4 xl:grid-cols-[256px_minmax(0,1fr)]">
   <aside className="min-w-0 space-y-3">
    <div className="rounded-xl border border-border bg-card p-3 xl:hidden"><label htmlFor="sql-mobile-module" className="mb-1.5 block text-xs font-semibold">Choose a lesson</label><select id="sql-mobile-module" disabled={busy} value={module.id} onChange={e=>{const m=MODULES.find(m=>m.id===e.target.value);if(m)pickModule(m,view==='practice'?'practice':'learn');}} className="w-full rounded-lg border border-border bg-background p-2.5 text-sm">{MODULES.map((m,i)=><option key={m.id} value={m.id}>{i+1}. {m.title} ({m.questions.filter(q=>solvedSet.has(q.id)).length}/{m.questions.length})</option>)}</select></div>
    <div className="hidden rounded-xl border border-border bg-card p-3 xl:block">
      <h2 className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold"><GraduationCap className="h-4 w-4 text-primary"/> Learning roadmap</h2>
      <div className="space-y-2">{MODULES.map((m,i)=>{
        const count=m.questions.filter(q=>solvedSet.has(q.id)).length;const complete=progress.quizzes.includes(m.id)&&count===m.questions.length;
        const prior=MODULES[i-1];const heading=!prior||prior.level!==m.level;
        return <div key={m.id}>{heading&&<p className={cn('mb-1.5 mt-3 px-1 text-[10px] font-bold uppercase tracking-wider',levelStyle[m.level])}>{m.level}</p>}<button disabled={busy} type="button" title={m.title} aria-current={m.id===module.id?'step':undefined} onClick={()=>pickModule(m,view==='practice'?'practice':'learn')} className={cn('flex w-full items-center gap-2 rounded-lg border p-2.5 text-left transition-colors',m.id===module.id?'border-primary/35 bg-primary/10':'border-transparent hover:bg-muted/50')}><span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-semibold',complete?'bg-emerald-500/10 text-emerald-500':'bg-muted text-muted-foreground')}>{complete?<Check className="h-4 w-4"/>:i+1}</span><span className="min-w-0 flex-1"><span className="block text-xs font-semibold leading-snug">{m.title}</span><span className="mt-1 block text-[10px] text-muted-foreground">{count}/{m.questions.length} solved · {m.level}</span></span>{m.id===module.id&&<ChevronRight className="h-4 w-4 shrink-0 text-primary"/>}</button></div>;
      })}</div>
    </div>
    <div className="rounded-xl border border-border bg-card p-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><Trophy className="h-4 w-4 text-primary"/> Learning record</h3><div className="mt-3 space-y-2 text-xs"><div className="flex justify-between"><span className="text-muted-foreground">Concept checks</span><strong>{progress.quizzes.length}/{MODULES.length}</strong></div><div className="flex justify-between"><span className="text-muted-foreground">Independent solves</span><strong>{progress.solved.filter(id=>!progress.assisted.includes(id)).length}</strong></div><div className="flex justify-between"><span className="text-muted-foreground">Solved after solution</span><strong>{progress.assisted.length}</strong></div></div><p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{storageOk?'Progress is saved for your account on this device.':'Storage unavailable; your progress will last for this session only.'}</p></div>
   </aside>
   <div ref={mainRef} className="min-w-0 space-y-4" role="region" aria-label="SQL Academy workspace">
    {view==='learn'&&<Learning key={module.id} module={module} progress={progress} markQuiz={markQuiz} onPractice={()=>changeView('practice')} onNext={nextLesson} toPlayground={sql=>{changePlaySql(sql);changeView('playground');}} busy={busy} onExecute={req=>void run(req)} result={result} runStatus={runStatus} onCancel={stopSql}/>}
    {view==='practice'&&<>
     <PracticeBank module={module} question={question} solvedSet={solvedSet} busy={busy} pickQuestion={pickQuestion} pickModule={(m,q)=>pickModule(m,'practice',q)}/>
     <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="flex flex-wrap items-center gap-2"><span className={cn('rounded-md px-2 py-1 text-[10px] font-semibold',difficultyStyle[question.difficulty])}>{question.difficulty}</span><span className="text-xs text-muted-foreground">Question {nextIndex+1} of {module.questions.length}</span>{solvedSet.has(question.id)&&<span className="flex items-center gap-1 text-xs font-medium text-emerald-500"><CheckCircle2 className="h-4 w-4"/> Accepted</span>}</div><h2 className="mt-2 text-xl font-bold">{question.title}</h2></div><div className="flex gap-1"><Button variant="outline" size="icon" aria-label="Previous question" disabled={busy||nextIndex===0} onClick={()=>pickQuestion(module.questions[nextIndex-1])}><ArrowLeft className="h-4 w-4"/></Button><Button variant="outline" size="icon" aria-label="Next question" disabled={busy||(nextIndex===module.questions.length-1&&MODULES[MODULES.length-1]?.id===module.id)} onClick={nextQuestion}><ArrowRight className="h-4 w-4"/></Button></div></div>
      <p className="text-sm leading-7">{question.prompt}</p>
      <p className="rounded-lg bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">{question.verify?'Write a SQL statement or script that makes the requested change. The grader compares database state; each attempt begins fresh.':`Return the requested columns in their stated order. Column aliases do not matter. ${question.ordered?'Row order is checked.':'Row order is ignored; duplicates still matter.'} Equivalent correct queries are accepted. Text comparisons are case-sensitive by default.`} <strong className="font-semibold text-foreground">Check answer runs {SQL_TEST_CASE_COUNT} test cases.</strong></p>
      <DatabaseExplorer key={question.id} questionId={question.id}/>
      <Editor key={question.id} value={code} onChange={changeCode} onRun={sql=>runPractice(false,sql)} onCheck={sql=>runPractice(true,sql)} busy={busy} label="Write your SQL solution" defaultTable={questionContext?.length===1?questionContext[0]:undefined} draftSaved={draftSaved}/>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy||!code.trim()} onClick={()=>runPractice(false)} className="gap-2"><Play className="h-4 w-4"/> Run query</Button><Button disabled={busy||!code.trim()} onClick={()=>runPractice(true)} className="gap-2"><CheckCircle2 className="h-4 w-4"/> Check answer</Button><Button variant="ghost" disabled={busy||!code} onClick={()=>setConfirmReset(v=>!v)} className="gap-1 text-muted-foreground"><RotateCcw className="h-4 w-4"/> Clear</Button></div>
      {confirmReset&&<div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-3 text-xs"><p className="flex-1">Clear only this question’s draft?</p><Button size="sm" variant="outline" onClick={()=>setConfirmReset(false)}>Cancel</Button><Button size="sm" variant="destructive" onClick={()=>{changeCode('');setConfirmReset(false);}}>Clear draft</Button></div>}
      <div className="flex flex-wrap gap-2 border-t border-border pt-3"><Button size="sm" variant="outline" onClick={()=>setHint(v=>!v)} className="gap-1.5"><Lightbulb className="h-4 w-4 text-amber-500"/>{hint?'Hide hint':'Get hint'}</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void run({kind:'expected',question})} className="gap-1.5"><Table2 className="h-4 w-4"/> Expected output</Button><Button size="sm" variant="outline" onClick={()=>solution?setSolution(false):reveal()} className="gap-1.5"><Eye className="h-4 w-4"/>{solution?'Hide solution':'Reveal solution'}</Button></div>
      {hint&&<div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-sm"><strong className="text-amber-600 dark:text-amber-300">Hint: </strong>{question.hint}</div>}
      {solution&&<div className="space-y-2 rounded-xl border border-border p-3"><p className="text-xs font-semibold">Reference solution · first solve after viewing is marked assisted</p><SqlCode sql={question.solution}/><p className="text-sm leading-relaxed">{question.explanation}</p><Button size="sm" variant="outline" disabled={busy} onClick={()=>changeCode(question.solution+';')}>Load reference into editor</Button></div>}
      <Feedback result={result} busy={busy} label="Run or check your answer" expectedOnly={!result?.actual} question={question} runStatus={runStatus} onCancel={stopSql}/>
      {result?.passed&&<div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3"><div className="flex-1"><h3 className="text-sm font-semibold">Correct on all {result.checks?.length??SQL_TEST_CASE_COUNT} test cases</h3><p className="mt-1 text-xs text-muted-foreground">{question.explanation}</p></div><Button disabled={busy||(nextIndex===module.questions.length-1&&MODULES[MODULES.length-1]?.id===module.id)} onClick={nextQuestion}>Next <ArrowRight className="ml-1 h-4 w-4"/></Button></div>}
     </section>
    </>}
    {view==='playground'&&<section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
     <div><div className="flex items-center gap-2 text-xs font-semibold text-primary"><Terminal className="h-4 w-4"/> Free practice</div><h2 className="mt-1 text-2xl font-semibold">SQL playground</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Experiment with the same sample database using actual SQLite. Write up to 16 statements in a single run. Queries and changes are local; every new run starts with fresh seed data. SQLite syntax differs from MySQL, PostgreSQL and SQL Server.</p></div>
     <DatabaseExplorer expanded/>
     <Editor key="playground" value={playSql} onChange={changePlaySql} onRun={sql=>void run({kind:'run',sql})} busy={busy} label="SQL playground editor" draftSaved={playDraft.saved}/>
     <div className="flex flex-wrap gap-2"><Button disabled={busy||!playSql.trim()} onClick={()=>void run({kind:'run',sql:playSql})} className="gap-2"><Play className="h-4 w-4"/> Execute SQL</Button><Button variant="outline" disabled={busy} onClick={()=>changePlaySql('SELECT * FROM employees;')}>Load SELECT example</Button></div>
     <Feedback result={result} busy={busy} label="Execute a query to see your output" runStatus={runStatus} onCancel={stopSql}/>
    </section>}
   </div>
  </div>
  <p className="text-center text-[11px] leading-relaxed text-muted-foreground">Practice database: fictional records · SQLite · browser-only execution · no AI credits or backend database access</p>
 </div>;
}
export default function SQLAcademyPage(){
 const {user}=useFirebaseAuth();
 return <Academy uid={user?.uid||'guest'} key={user?.uid||'guest'}/>;
}

