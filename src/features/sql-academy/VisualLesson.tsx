import { useState } from 'react';
import { ArrowRight, ArrowDown, Database, Filter, GitMerge, ListOrdered, Calculator, Layers3, KeyRound } from 'lucide-react';
import { TABLES, RELATIONSHIPS } from './database';
import type { Module } from './curriculum';
import type { ResultTable } from './engine';
import { cn } from '@/lib/utils';

export function DataTable({ table, limit=12, highlight, title }: {table:ResultTable;limit?:number;highlight?:(row:(string|number|null)[])=>boolean;title?:string}) {
  return <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
    {title&&<div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2"><span className="text-xs font-semibold">{title}</span><span className="text-[10px] text-muted-foreground">{table.rows.length} rows</span></div>}
    {table.columns.length===0?<p className="p-4 text-sm text-muted-foreground">No result table. Add a SELECT to inspect data.</p>:<div className="max-h-[370px] overflow-auto"><table className="w-full min-w-max text-left text-xs">
      <thead className="sticky top-0 z-[1] bg-muted text-muted-foreground"><tr>{table.columns.map((c,i)=><th key={i} scope="col" className="border-b border-border px-3 py-2.5 font-mono font-semibold">{c}</th>)}</tr></thead>
      <tbody>{table.rows.slice(0,limit).map((row,i)=><tr key={i} className={cn('border-b border-border/60 last:border-0 odd:bg-muted/15',highlight?.(row)&&'bg-emerald-500/10 odd:bg-emerald-500/10')}>{row.map((v,j)=><td key={j} className="max-w-[260px] whitespace-pre-wrap break-words px-3 py-2 font-mono">{v===null?<span className="rounded bg-amber-500/10 px-1 text-amber-600 dark:text-amber-300">NULL</span>:String(v)}</td>)}</tr>)}</tbody>
    </table>{!table.rows.length&&<div className="p-4 text-center text-xs text-muted-foreground">0 rows match.</div>}</div>}
    {table.rows.length>limit&&<p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">Showing {limit} of {table.rows.length} rows</p>}
  </div>;
}
const employees=TABLES.find(t=>t.name==='employees')!;
const departments=TABLES.find(t=>t.name==='departments')!;
const customers=TABLES.find(t=>t.name==='customers')!;
const sample=employees.rows.map(r=>[r[0],r[1],r[2],r[3],r[6]]);
const arrow=<ArrowRight className="hidden h-4 w-4 shrink-0 text-primary sm:block"/>;
export function SchemaView(){
 return <div className="space-y-3">
   <div className="grid gap-2 sm:grid-cols-2">{RELATIONSHIPS.map(([a,ak,b,bk,kind])=><div key={a+b+bk} className="flex min-w-0 items-center gap-1.5 rounded-lg border border-border bg-card p-2 text-[11px]">
    <div className="min-w-0 flex-1"><p className="truncate font-semibold text-primary">{a}</p><p className="truncate font-mono text-muted-foreground"><KeyRound className="mr-1 inline h-3 w-3"/>{ak}</p></div>
    <div className="flex shrink-0 flex-col items-center"><span className="text-[9px] font-medium text-muted-foreground">{kind}</span><ArrowRight className="h-4 w-4 text-primary"/></div>
    <div className="min-w-0 flex-1 text-right"><p className="truncate font-semibold">{b}</p><p className="truncate font-mono text-muted-foreground">{bk}</p></div>
   </div>)}</div>
   <p className="text-xs leading-relaxed text-muted-foreground">Primary keys identify parent rows. Foreign keys can repeat on the many side. The assignments and order_items tables connect parent records through composite keys.</p>
 </div>;
}
function Toggle({values,value,onChange}:{values:string[];value:string;onChange:(value:string)=>void}){
 return <div className="flex flex-wrap gap-1 rounded-lg bg-muted/50 p-1">{values.map(v=><button key={v} type="button" onClick={()=>onChange(v)} aria-pressed={value===v} className={cn('rounded-md px-3 py-1.5 text-xs font-medium transition-colors',value===v?'bg-background text-primary shadow-sm ring-1 ring-border':'text-muted-foreground hover:text-foreground')}>{v}</button>)}</div>;
}
export function VisualLesson({module}:{module:Module}){
 const [threshold,setThreshold]=useState(60000);
 const [join,setJoin]=useState('LEFT JOIN');
 const [sort,setSort]=useState('DESC');
 const [setOp,setSetOp]=useState('UNION');
 const grouped=departments.rows.map(d=>[d[1],sample.filter(e=>e[2]===d[0]).length] as [string,number]);
 return <div className="space-y-4">
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-4">
   {module.steps.map((step,i)=><div key={step} className="relative flex min-w-0 items-center gap-2 rounded-xl border border-primary/15 bg-primary/5 p-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-sm font-bold text-primary">{i+1}</span><span className="flex-1 break-words text-xs font-semibold">{step}</span>{i<3&&<ArrowRight className="h-4 w-4 shrink-0 text-primary/60"/>}</div>)}
  </div>
  {module.id==='select'&&<div className="grid min-w-0 items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
    <DataTable title="Source: employees" table={{columns:['id','name','salary'],rows:sample.slice(0,5).map(r=>[r[0],r[1],r[3]])}}/>
    <div className="flex items-center justify-center gap-1 text-xs font-semibold text-primary"><Database className="h-4 w-4"/> SELECT {arrow}</div>
    <DataTable title="Projected columns" table={{columns:['name','monthly_salary'],rows:sample.slice(0,5).map(r=>[r[1],r[3]])}}/>
   </div>}
  {module.id==='filters'&&<div className="space-y-3 rounded-xl border border-border p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="sql-threshold" className="flex items-center gap-2 text-sm font-semibold"><Filter className="h-4 w-4 text-primary"/> Salary threshold: {threshold.toLocaleString('en-IN')}</label><span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">{sample.filter(r=>Number(r[3])>=threshold).length} / {sample.length} matches</span></div>
    <input id="sql-threshold" type="range" min={40000} max={95000} step={5000} value={threshold} onChange={e=>setThreshold(Number(e.target.value))} className="w-full accent-primary"/>
    <div className="grid gap-3 lg:grid-cols-2"><DataTable title="Source rows (matches highlighted)" table={{columns:['name','salary'],rows:sample.map(r=>[r[1],r[3]])}} highlight={r=>Number(r[1])>=threshold}/><DataTable title={'WHERE salary >= '+threshold} table={{columns:['name','salary'],rows:sample.filter(r=>Number(r[3])>=threshold).map(r=>[r[1],r[3]])}}/></div>
   </div>}
  {module.id==='sort'&&<div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-semibold"><ListOrdered className="h-4 w-4 text-primary"/> Change ranking direction</span><Toggle values={['DESC','ASC']} value={sort} onChange={setSort}/></div><DataTable title={'ORDER BY salary '+sort+', id ASC'} table={{columns:['id','name','salary'],rows:[...sample].sort((a,b)=>(sort==='DESC'?Number(b[3])-Number(a[3]):Number(a[3])-Number(b[3]))||Number(a[0])-Number(b[0])).map(r=>[r[0],r[1],r[3]])}}/></div>}
  {module.id==='expressions'&&<DataTable title="salary + COALESCE(bonus, 0)" table={{columns:['name','salary','bonus','total'],rows:sample.map(r=>[r[1],r[3],r[4],Number(r[3])+Number(r[4]??0)])}}/>}
  {module.id==='aggregation'&&<div className="grid gap-3 lg:grid-cols-2"><DataTable title="Employees grouped by department" table={{columns:['department','count'],rows:grouped}}/><div className="space-y-3 rounded-xl border border-border bg-card p-4"><p className="flex items-center gap-2 text-sm font-semibold"><Calculator className="h-4 w-4 text-primary"/> Headcount by department</p>{grouped.map(([name,count])=><div key={name} className="space-y-1"><div className="flex justify-between text-xs"><span>{name}</span><strong>{count}</strong></div><div className="h-2.5 rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500" style={{width:`${count/Math.max(1,...grouped.map(x=>x[1]))*100}%`}}/></div></div>)}</div></div>}
  {module.id==='joins'&&<div className="space-y-3 rounded-xl border border-border p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex gap-2 text-sm font-semibold"><GitMerge className="h-4 w-4 text-primary"/> Try the join type</span><Toggle values={['LEFT JOIN','INNER JOIN']} value={join} onChange={setJoin}/></div>
   <div className="grid gap-2 sm:grid-cols-2"><div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3"><p className="font-semibold text-sm">employees</p><code className="text-xs text-muted-foreground">department_id</code><p className="mt-2 text-xs">All {sample.length} staff rows</p></div><div className="rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-3"><p className="font-semibold text-sm">departments</p><code className="text-xs text-muted-foreground">id (PK)</code><p className="mt-2 text-xs">{departments.rows.length} departments</p></div></div>
   <div className="flex justify-center"><ArrowDown className="h-5 w-5 text-primary"/></div>
   <DataTable title={join+' result'} table={{columns:['employee','department_id','department'],rows:sample.filter(r=>join==='LEFT JOIN'||r[2]!==null).map(r=>[r[1],r[2],departments.rows.find(d=>d[0]===r[2])?.[1]??null])}} highlight={r=>r[2]===null}/>
   <p className="text-xs text-muted-foreground">{join==='LEFT JOIN'?'Unassigned employee stays; unmatched department is NULL.':'Only matched employees remain; the unassigned row disappears.'}</p>
  </div>}
  {module.id==='sets'&&<div className="space-y-3"><Toggle values={['UNION','UNION ALL','INTERSECT','EXCEPT']} value={setOp} onChange={setSetOp}/><div className="grid gap-2 sm:grid-cols-2"><div className="rounded-xl border border-cyan-400/30 p-3"><span className="text-xs font-semibold">A · Customer cities</span><div className="mt-2 flex flex-wrap gap-1">{customers.rows.map((r,i)=><span key={i} className="rounded-md bg-cyan-500/10 px-2 py-1 text-xs">{r[2]}</span>)}</div></div><div className="rounded-xl border border-indigo-400/30 p-3"><span className="text-xs font-semibold">B · Department locations</span><div className="mt-2 flex flex-wrap gap-1">{departments.rows.map((r,i)=><span key={i} className="rounded-md bg-indigo-500/10 px-2 py-1 text-xs">{r[2]}</span>)}</div></div></div>
   <div className="rounded-xl border border-primary/20 bg-primary/5 p-3"><p className="text-xs font-semibold text-primary">Result · {setOp}</p><div className="mt-2 flex flex-wrap gap-1">{(()=>{const a=customers.rows.map(r=>String(r[2])),b=departments.rows.map(r=>String(r[2]));const all=setOp==='UNION ALL'?[...a,...b]:setOp==='INTERSECT'?[...new Set(a.filter(v=>b.includes(v)))]:setOp==='EXCEPT'?[...new Set(a.filter(v=>!b.includes(v)))]:[...new Set([...a,...b])];return all.map((v,i)=><span key={i} className="rounded-md border border-primary/20 bg-background px-2 py-1 text-xs">{v}</span>);})()}</div></div></div>}
  {module.id==='windows'&&<div className="space-y-2"><p className="text-xs text-muted-foreground">Equal salaries share a dense rank; ROW_NUMBER still gives each row a unique number (id breaks ties).</p><DataTable title="Compare ranks on the same rows" table={{columns:['name','salary','ROW_NUMBER','DENSE_RANK'],rows:(()=>{const rows=[...sample].sort((a,b)=>Number(b[3])-Number(a[3])||Number(a[0])-Number(b[0]));const unique=[...new Set(rows.map(r=>r[3]))];return rows.map((r,i)=>[r[1],r[3],i+1,unique.indexOf(r[3])+1]);})()}}/></div>}
  {module.id==='schema'&&<SchemaView/>}
  {['subqueries','functions','cte','dml','interview'].includes(module.id)&&<div className="rounded-xl border border-border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground"><Layers3 className="mr-2 inline h-4 w-4 text-primary"/>Follow the four steps above, then run the worked example below to inspect the actual output table.</div>}
 </div>;
}
