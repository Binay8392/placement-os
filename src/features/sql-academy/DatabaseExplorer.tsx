import { memo, useState } from 'react';
import { Check, Database } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TABLES, type TableDefinition } from './database';
import { questionTables } from './practiceContext';
import { SchemaView } from './VisualLesson';

const tableByName = new Map(TABLES.map(table => [table.name, table]));
const allTableNames = TABLES.map(table => table.name);
const Relationships = memo(SchemaView);

// This is a static sample preview. It never calls SQLite or the code editor.
// Keep the scroll viewport the same size for all eight tables, and replace its
// contents as a unit when the selection changes. This avoids stale table rows,
// sticky-header repaint work, document scroll jumps and nearby editor resizing.
const SampleTable = memo(function SampleTable({ table }: { table: TableDefinition }) {
 return <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
  <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
   <span className="font-mono text-xs font-semibold">{table.name}</span>
   <span className="text-[10px] tabular-nums text-muted-foreground">{table.rows.length} rows</span>
  </div>
  <div key={table.name} tabIndex={0} role="region" aria-label={`${table.name} sample records`}
    className="h-[240px] min-w-0 overflow-auto overscroll-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:h-[300px]"
    style={{ contain: 'layout paint', scrollbarGutter: 'stable', overflowAnchor: 'none' }}>
   <table className="w-full min-w-max text-left text-xs" aria-label={`${table.name} sample table`}>
    <thead className="bg-muted text-muted-foreground">
     <tr>{table.columns.map(column => <th key={column} scope="col" className="border-b border-border px-3 py-2.5 font-mono font-semibold">{column}</th>)}</tr>
    </thead>
    <tbody>{table.rows.map((row, index) => <tr key={index} className="border-b border-border/60 last:border-0 odd:bg-muted/15">
     {row.map((value, column) => <td key={column} className="max-w-[260px] whitespace-nowrap px-3 py-2 font-mono">
      {value===null ? <span className="rounded bg-amber-500/10 px-1 text-amber-600 dark:text-amber-300">NULL</span> : String(value)}
     </td>)}
    </tr>)}</tbody>
   </table>
  </div>
 </div>;
});

const SchemaPreview = memo(function SchemaPreview({ table }: { table: TableDefinition }) {
 return <div className="min-w-0 space-y-2" aria-label={`Schema for ${table.name}`} style={{ overflowAnchor: 'none' }}>
  <div className="flex items-center justify-between gap-2">
   <h4 className="min-w-0 truncate text-sm font-semibold"><span className="text-primary" aria-live="polite">{table.name}</span> <span className="text-xs font-normal text-muted-foreground">schema</span></h4>
   <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{table.rows.length} sample rows</span>
  </div>
  <p className="min-h-[3.75rem] sm:min-h-[2.5rem] text-xs leading-5 text-muted-foreground">{table.description}</p>
  <div className="flex h-[40px] min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1" aria-label={`${table.name} columns`}>
   {table.columns.map((column, index) => <span key={column} className="shrink-0 whitespace-nowrap rounded-md border border-border bg-muted/20 px-2 py-1 font-mono text-[10px]">
    <span className="font-semibold">{column}</span> <span className="text-muted-foreground">{table.fields[index].split(' ')[0]} {table.fields[index].includes('PRIMARY KEY')?'PK':table.fields[index].includes('REFERENCES')?'FK':''}</span>
   </span>)}
  </div>
  <SampleTable key={table.name} table={table}/>
 </div>;
});

interface ExplorerProps { expanded?: boolean; questionId?: string }

function Explorer({ expanded=false, questionId }: ExplorerProps) {
 const required = questionId!==undefined ? questionTables(questionId) : undefined;
 const isPractice = questionId!==undefined;
 const [tableName,setTableName] = useState<string|null>(()=>isPractice?(required?.[0]??null):'employees');
 const [showRelationships,setShowRelationships] = useState(expanded);
 const table = tableName ? tableByName.get(tableName) : undefined;
 const tableButton = (name:string,relevant:boolean) => {
  const selected = tableName===name;
  return <button type="button" key={name} onClick={()=>setTableName(name)} aria-pressed={selected}
    aria-label={`Inspect ${name} table`} data-relevant={relevant?'true':'false'}
    className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
      selected?'border-primary/40 bg-primary/10 text-primary':relevant?'border-primary/20 bg-primary/5 text-foreground hover:border-primary/40':'border-transparent bg-muted/50 text-muted-foreground hover:text-foreground')}>
   {relevant&&<Database aria-hidden className="h-3 w-3 shrink-0 text-primary"/>}
   {name}
   {/* Reserve the indicator space even when inactive, so neighbouring buttons
       never move under the user's pointer when switching tables. */}
   <Check aria-hidden className={cn('h-3 w-3 shrink-0',!selected&&'invisible')}/>
  </button>;
 };
 return <section aria-label="Practice database" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h3 className="flex items-center gap-2 text-sm font-semibold"><Database className="h-4 w-4 text-primary"/> Practice database</h3>
   <button type="button" onClick={()=>setShowRelationships(value=>!value)} aria-expanded={showRelationships} className="text-xs font-medium text-primary hover:underline">{showRelationships?'Hide relationships':'View relationships'}</button>
  </div>
  {isPractice&&<div className="space-y-2 rounded-lg border border-primary/15 bg-primary/5 p-3">
   <p className="text-xs font-semibold">{required?.length?'Tables for this question':required?'No existing table required':'Choose a practice table'}</p>
   {required?.length?<><div className="flex flex-wrap gap-1.5" role="group" aria-label="Relevant tables">{required.map(name=>tableButton(name,true))}</div>
    <p className="text-xs leading-relaxed text-muted-foreground">{required.length>1?'Select a table to inspect its columns and sample records.':'The relevant table opens automatically. Inspect its columns and sample records before writing your query.'}</p></>:<p className="text-xs leading-relaxed text-muted-foreground">{required?'This exercise creates its own data or generates rows without reading the sample tables. You can start in the editor below.':'Inspect the table names, columns and records before writing your query.'}</p>}
  </div>}
  {showRelationships&&<Relationships/>}
  {isPractice&&<p className="text-[11px] font-medium text-muted-foreground">Other practice tables</p>}
  <div className="flex flex-wrap gap-1.5" role="group" aria-label={isPractice?'Other practice tables':'All practice tables'}>
   {allTableNames.filter(name=>!required?.includes(name)).map(name=>tableButton(name,false))}
  </div>
  {table&&<SchemaPreview table={table}/>}
 </section>;
}

// Keep table state isolated from typing, grading progress and other Academy
// updates. A question change resets its default table without affecting drafts.
export const DatabaseExplorer = memo(function DatabaseExplorer(props:ExplorerProps) {
 return <Explorer key={props.questionId??'playground'} {...props}/>;
});
