import { useMemo,useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity as Pulse,ArrowUpRight,BarChart3,BookOpen,CheckCircle2,Clock3,Cloud,CloudOff,Code2,Flame,RefreshCw,Target,TrendingUp,Zap,CalendarDays,GraduationCap,Database,Gamepad2,MessageSquare,Mic,Brain,ListChecks,Timer } from 'lucide-react';
import { Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis } from 'recharts';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { SECTION_INFO,dailySeries,periodActivities,readiness,summarize,type Section,type Period,type Activity } from '@/features/learning-analytics/activity';
import { useAnalyticsData,flushActivity } from '@/features/learning-analytics/sync';

const icons={sql:Database,cloud:Cloud,'war-room':Code2,'coding-lab':Code2,dsa:Brain,aptitude:Target,communication:Mic,games:Gamepad2,interview:MessageSquare,company:GraduationCap,'ai-tutor':Zap,planning:ListChecks,focus:Timer,other:BookOpen};
const panel='rounded-2xl border border-border bg-card shadow-sm';
const duration=(s:number)=>s>=3600?Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m':s>=60?Math.floor(s/60)+'m':s>0?s+'s':'0m';
const number=(n:number)=>n.toLocaleString();
const dateLabel=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
const eventLabel=(r:Activity)=>r.kind==='solved'?'Previously solved':r.kind==='read'?'Reading activity':r.kind==='lesson'?'Lesson completed':r.kind==='focus'?'Focus session':r.kind==='run'?'Code executed':r.kind==='task'?'Task completed':r.kind==='habit'?'Habit logged':r.kind==='manual'?'Progress updated':r.assisted?'Assisted practice':r.accepted?'Accepted':r.kind==='test'?'Assessment completed':'Practice attempt';
function Metric({label,value,detail,Icon,color}:{label:string;value:string;detail:string;Icon:typeof Target;color:string}){
 return <div className={panel+' p-4 sm:p-5 min-w-0'}><div className="flex items-center gap-2 text-sm text-muted-foreground"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{color,backgroundColor:color+'18'}}><Icon className="h-4 w-4"/></span>{label}</div><p className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>;
}
function SectionCard({s}:{s:ReturnType<typeof summarize>['perSection'][number]}){
 const info=SECTION_INFO[s.section],Icon=icons[s.section];
 const has=s.events>0;
 return <Link to={info.path} className={panel+' group block min-w-0 p-4 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'}>
 <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{color:info.color,backgroundColor:info.color+'18'}}><Icon className="h-5 w-5"/></span><div className="min-w-0 flex-1"><h3 className="font-semibold leading-tight">{info.label}</h3><p className="mt-1 text-xs text-muted-foreground">{has?s.activeDays?number(s.activeDays)+' active days':'Saved progress':'No activity yet'}</p></div><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary"/></div>
 <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
 <div><p className="font-semibold tabular-nums">{duration(s.seconds)}</p><p className="text-[11px] text-muted-foreground">Active time</p></div>
 <div><p className="font-semibold tabular-nums">{s.questions||s.attempts||s.runs?number(s.questions||s.attempts||s.runs):'0'}</p><p className="text-[11px] text-muted-foreground">{s.questions?'Answered':s.attempts?'Attempts':s.runs?'Runs':'Attempts'}</p></div>
 <div><p className="font-semibold tabular-nums">{s.accuracy===null?number(s.solved||s.lessons||s.read||s.tasks):s.accuracy+'%'}</p><p className="text-[11px] text-muted-foreground">{s.accuracy!==null?'Accuracy':s.solved?'Solved':s.lessons?'Lessons':s.read?'Read':s.tasks?'Tasks':'Progress'}</p></div>
 </div>
 {has&&<p className="mt-3 text-xs text-muted-foreground">{[s.solved?number(s.solved)+' solved':'',s.lessons?number(s.lessons)+' lessons':'',s.read?number(s.read)+' reading topics':'',s.runs?number(s.runs)+' runs':'',s.tasks?number(s.tasks)+' tasks':''].filter(Boolean).join(' · ')||'Activity recorded'}</p>}
 </Link>;
}

function LearningDashboard({uid}:{uid:string}){
 const {rows,pending,syncLabel,syncing,confirmed}=useAnalyticsData(uid);
 const [period,setPeriod]=useState<Period>('all');
 const [metric,setMetric]=useState<'minutes'|'attempts'>('minutes');
 const [filter,setFilter]=useState<'all'|Section>('all');
 const selected=useMemo(()=>periodActivities(rows,period),[rows,period]);
 const summary=useMemo(()=>summarize(selected),[selected]);
 const lifetime=useMemo(()=>summarize(rows),[rows]);
 const index=useMemo(()=>readiness(rows),[rows]);
 const days=useMemo(()=>dailySeries(rows,period===7?7:30),[rows,period]);
 const heat=useMemo(()=>dailySeries(rows,28),[rows]);
 const recent=selected.filter(r=>r.kind!=='active'&&(filter==='all'||r.section===filter)).slice(0,15);
 const undated=rows.filter(r=>r.at===null).length;
 const coverage=summary.perSection.filter(s=>s.events>0).length;
 const topSections=summary.perSection.filter(s=>s.seconds>0).sort((a,b)=>b.seconds-a.seconds);
 const maxSeconds=Math.max(1,...topSections.map(s=>s.seconds));
 return <main className="mx-auto max-w-[1680px] min-w-0 space-y-5 px-3 py-4 pb-24 sm:px-6 lg:py-6">
 <header className="relative overflow-hidden rounded-3xl border border-indigo-400/20 bg-[#11192b] px-5 py-6 text-slate-100 sm:px-8 sm:py-8">
 <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,81,255,.34),transparent_62%)]"/>
 <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
 <div className="min-w-0"><div className="mb-3 flex items-center gap-2 text-xs font-medium text-indigo-200"><Pulse className="h-4 w-4"/> Your learning intelligence</div><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Analytics Dashboard</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">Every practice attempt, lesson, and focused study session in one account-specific view.</p><div className="mt-4 flex flex-wrap items-center gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5"><span className={'h-2 w-2 rounded-full '+(confirmed?'bg-emerald-400':'bg-amber-400')}/>{syncLabel}</span><button type="button" disabled={syncing} onClick={()=>void flushActivity(uid)} className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 hover:bg-white/10 disabled:opacity-60"><RefreshCw className={'h-3 w-3 '+(syncing?'animate-spin':'')}/>{syncing?'Syncing':'Sync now'}</button></div></div>
 <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 xl:min-w-[325px]">
 <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{background:'conic-gradient(#8b82ff '+index.total+'%,rgba(255,255,255,.09) 0)'}}><div className="grid h-[82px] w-[82px] place-content-center rounded-full bg-[#172039] text-center"><span className="text-3xl font-bold tabular-nums">{index.total}</span><span className="text-xs text-slate-400">/ 100</span></div></div><div><p className="text-sm text-slate-300">Preparation index</p><p className="mt-1 font-semibold">{index.total>=75?'Strong coverage':index.total>=35?'Building momentum':'Getting started'}</p><p className="mt-1 max-w-[190px] text-xs text-slate-400">Practice coverage, not a hiring prediction.</p></div></div>
 </div></header>
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Your progress</h2><p className="text-xs text-muted-foreground">{coverage} of {summary.perSection.length} learning areas active in this period</p></div><div className="flex rounded-xl border border-border bg-card p-1 text-xs sm:text-sm" aria-label="Analytics date range">{([[7,'7 days'],[30,'30 days'],['all','All time']] as const).map(([p,label])=><button key={p} type="button" aria-pressed={p===period} onClick={()=>setPeriod(p)} className={'rounded-lg px-3 py-2 transition-colors '+(p===period?'bg-primary text-primary-foreground':'text-muted-foreground hover:bg-muted')}>{label}</button>)}</div></div>
 <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
 <Metric label="Study time" value={duration(summary.seconds)} detail="Active page time + focus timer" Icon={Clock3} color="#38bdf8"/>
 <Metric label="Questions answered" value={number(summary.questions)} detail={number(summary.attempts)+' practice / test attempts'} Icon={Target} color="#a78bfa"/>
 <Metric label="Problems solved" value={number(summary.solved)} detail="Unique accepted problem IDs" Icon={CheckCircle2} color="#34d399"/>
 <Metric label="Accuracy" value={summary.graded?Math.round(summary.correct/summary.graded*100)+'%':'—'} detail={summary.graded?summary.correct+' correct / '+summary.graded+' graded':'No independent graded attempts yet'} Icon={TrendingUp} color="#fbbf24"/>
 </div>
 <div className="grid gap-3 md:grid-cols-3">
 <Metric label="Learning activity" value={number(summary.read+summary.lessons)} detail={summary.read+' topics read · '+summary.lessons+' lessons completed'} Icon={BookOpen} color="#22d3ee"/>
 <Metric label="Current streak" value={lifetime.streak+' days'} detail={'Best: '+lifetime.longest+' days · lifetime'} Icon={Flame} color="#fb923c"/>
 <Metric label="Tasks completed" value={number(summary.tasks)} detail={summary.activeDays+' active days in this period'} Icon={ListChecks} color="#818cf8"/>
 </div>
 {undated>0&&<div className="rounded-xl border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">{undated} older progress records recovered.</span> Their original dates are unknown, so they appear in All time totals but not in streaks or daily charts.</div>}
 <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
 <section className={panel+' min-w-0 p-4 sm:p-5'}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold"><BarChart3 className="h-4 w-4 text-primary"/> Learning trend</h2><p className="mt-1 text-xs text-muted-foreground">Last {days.length} days · dated activity</p></div><div className="flex rounded-lg border border-border p-1 text-xs">{(['minutes','attempts'] as const).map(m=><button type="button" key={m} aria-pressed={metric===m} onClick={()=>setMetric(m)} className={'rounded-md px-3 py-1.5 '+(metric===m?'bg-primary/15 text-primary font-medium':'text-muted-foreground')}>{m==='minutes'?'Study time':'Attempts'}</button>)}</div></div>
 <div className="mt-5 h-[245px] min-w-0" role="img" aria-label={metric==='minutes'?'Daily study minutes chart':'Daily attempt chart'}><ResponsiveContainer width="100%" height="100%"><BarChart data={days} margin={{top:8,left:-18,right:4,bottom:0}}><CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4"/><XAxis dataKey="day" tickFormatter={dateLabel} tick={{fontSize:10,fill:'hsl(var(--muted-foreground))'}} axisLine={false} tickLine={false} minTickGap={20}/><YAxis allowDecimals={false} tick={{fontSize:11,fill:'hsl(var(--muted-foreground))'}} axisLine={false} tickLine={false}/><Tooltip labelFormatter={(d)=>dateLabel(String(d))} cursor={{fill:'hsl(var(--muted))',opacity:.6}} contentStyle={{background:'hsl(var(--card))',color:'hsl(var(--foreground))',border:'1px solid hsl(var(--border))',borderRadius:12,fontSize:12}}/><Bar name={metric==='minutes'?'Minutes':'Attempts'} dataKey={metric} fill={metric==='minutes'?'#8b79f6':'#2dd4bf'} radius={[4,4,0,0]} maxBarSize={24}/></BarChart></ResponsiveContainer></div>
 <div className="mt-4 border-t border-border pt-4"><div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-medium"><CalendarDays className="h-4 w-4 text-primary"/> Last 28 days</h3><span className="text-xs text-muted-foreground">Activity intensity</span></div><div className="mt-3 grid grid-cols-14 gap-1.5 sm:gap-2" style={{gridTemplateColumns:'repeat(14,minmax(0,1fr))'}}>{heat.map(d=><div key={d.day} title={dateLabel(d.day)+': '+duration(d.seconds)+' · '+d.attempts+' attempts'} aria-label={dateLabel(d.day)+': '+d.activities+' activity records'} className={'aspect-square rounded-[4px] border border-border/70 '+(d.activities===0?'bg-muted':d.seconds>=1800||d.attempts>=5?'bg-emerald-500':d.seconds>=600||d.attempts>=2?'bg-emerald-500/70':'bg-emerald-500/35')}/>)}</div></div>
 </section>
 <section className={panel+' p-4 sm:p-5'}><h2 className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4 text-primary"/> Preparation breakdown</h2><p className="mt-1 text-xs text-muted-foreground">All-time practice coverage and recent consistency</p><div className="mt-6 space-y-5">{index.breakdown.map(b=><div key={b.name}><div className="flex items-center justify-between text-sm"><span>{b.name} <span className="text-xs text-muted-foreground">({b.weight}% weight)</span></span><span className="font-semibold tabular-nums">{b.value}%</span></div><div role="progressbar" aria-label={b.name} aria-valuenow={b.value} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all" style={{width:b.value+'%'}}/></div></div>)}</div><p className="mt-5 text-xs leading-relaxed text-muted-foreground">Based on completed problems, graded quizzes, lesson milestones, interview practice and active days. Coding Lab metrics use its current grader; some exercises may use simulated results.</p></section>
 </div>
 <div><h2 className="text-lg font-semibold">Progress by learning area</h2><p className="mt-1 text-xs text-muted-foreground">Open any section to continue where you practise or study.</p></div>
 <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{summary.perSection.map(s=><SectionCard key={s.section} s={s}/>)}</div>
 <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
 <section className={panel+' p-5'}><h2 className="font-semibold">Study time distribution</h2><p className="mt-1 text-xs text-muted-foreground">Time spent in each learning area</p>{!topSections.length?<p className="mt-8 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Start practising or reading to see your study time here.</p>:<div className="mt-5 space-y-4">{topSections.map(s=><div key={s.section}><div className="flex items-center justify-between gap-3 text-sm"><span>{SECTION_INFO[s.section].label}</span><span className="shrink-0 font-medium tabular-nums">{duration(s.seconds)}</span></div><div className="mt-2 h-2 rounded-full bg-muted"><div className="h-full rounded-full" style={{width:s.seconds/maxSeconds*100+'%',background:SECTION_INFO[s.section].color}}/></div></div>)}</div>}</section>
 <section className={panel+' p-5 min-w-0'}><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Activity history</h2><p className="mt-1 text-xs text-muted-foreground">Latest completed learning actions</p></div><select aria-label="Filter activity by learning area" value={filter} onChange={e=>setFilter(e.target.value as 'all'|Section)} className="max-w-full rounded-lg border border-border bg-background p-2 text-xs"><option value="all">All areas</option>{summary.perSection.map(s=><option key={s.section} value={s.section}>{SECTION_INFO[s.section].label}</option>)}</select></div>
 {!recent.length?<p className="mt-6 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No completed actions for this filter yet. Your practice and learning progress will appear here automatically.</p>:<ul className="mt-4 divide-y divide-border">{recent.map(r=><li key={r.id} className="flex items-center gap-3 py-3"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{background:SECTION_INFO[r.section].color+'20',color:SECTION_INFO[r.section].color}}><Pulse className="h-4 w-4"/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{SECTION_INFO[r.section].label} · {eventLabel(r)} · {r.day?dateLabel(r.day):'Date unknown'}</p></div><p className="shrink-0 text-xs font-medium tabular-nums">{r.score!==null?r.score+'%':r.correct!==null&&r.attempted?r.correct+'/'+r.attempted:r.kind==='focus'?duration(r.seconds):''}</p></li>)}</ul>}
 </section></div>
 <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">{confirmed?<Cloud className="h-4 w-4 shrink-0"/>:<CloudOff className="h-4 w-4 shrink-0"/>}Analytics records activity metadata only, not your code, audio, interview answers or chats. Foreground study time pauses when the tab is hidden or idle for two minutes. Recent account history is imported when available. {pending>0?'Unsynced records remain on this browser and retry automatically.':''}</p>
 </main>;
}
export default function AnalyticsPage(){
 const {user}=useFirebaseAuth();
 return user?.uid?<LearningDashboard key={user.uid} uid={user.uid}/>:<div className="p-6 text-sm text-muted-foreground">Sign in to see your learning analytics.</div>;
}
