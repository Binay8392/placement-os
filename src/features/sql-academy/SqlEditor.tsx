import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Annotation, Compartment, EditorState, Prec, Transaction } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { SQLite, sql } from '@codemirror/lang-sql';
import { acceptCompletion, completionStatus, startCompletion } from '@codemirror/autocomplete';
import { indentWithTab, redo, redoDepth, undo, undoDepth } from '@codemirror/commands';
import { openSearchPanel } from '@codemirror/search';
import { oneDark } from '@codemirror/theme-one-dark';
import { AlignLeft, Check, ChevronDown, CloudOff, Code2, Copy, Expand, Minimize2, Redo2, Search, Sparkles, Undo2, WrapText } from 'lucide-react';
import { TABLES } from './database';
import { MAX_SQL_LENGTH } from './editorDrafts';
import { cn } from '@/lib/utils';

const schema = Object.fromEntries(TABLES.map(table => [table.name, table.columns]));
const externalChange = Annotation.define<boolean>();
const theme = EditorView.theme({
  '&': {height:'100%',fontSize:'var(--sql-editor-font-size, 14px)',backgroundColor:'#0d1727',color:'#e2e8f0'},
  '&.cm-focused': {outline:'none'},
  '.cm-scroller': {fontFamily:'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',lineHeight:'1.7'},
  '.cm-content': {padding:'12px 0',caretColor:'#67e8f9'},
  '.cm-line': {padding:'0 12px'},
  '.cm-gutters': {backgroundColor:'#101c2e',color:'#71839c',borderRight:'1px solid #23334a'},
  '.cm-lineNumbers .cm-gutterElement': {padding:'0 10px 0 8px'},
  '.cm-activeLine': {backgroundColor:'#18273d'},
  '.cm-activeLineGutter': {backgroundColor:'#18273d',color:'#dbeafe'},
  '.cm-cursor, .cm-dropCursor': {borderLeftColor:'#67e8f9'},
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {backgroundColor:'#334c72'},
  '.cm-matchingBracket': {backgroundColor:'#164e63',outline:'1px solid #22d3ee'},
  '.cm-tooltip': {backgroundColor:'#132135',border:'1px solid #344861',borderRadius:'8px',boxShadow:'0 12px 30px #0005',overflow:'hidden'},
  '.cm-tooltip-autocomplete > ul': {maxHeight:'220px'},
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': {backgroundColor:'#4338ca',color:'#fff'},
  '.cm-completionLabel, .cm-completionDetail': {fontSize:'12px'},
  '.cm-panels': {backgroundColor:'#142237',color:'#e2e8f0'},
  '.cm-panel.cm-search': {padding:'8px',fontSize:'12px'},
  '.cm-panel.cm-search input, .cm-panel.cm-search button': {backgroundColor:'#0d1727',border:'1px solid #384b64',color:'#e2e8f0',borderRadius:'4px',padding:'4px'},
  '.cm-panel.cm-search input[type=checkbox]': {accentColor:'#818cf8'},
  '.cm-panel.cm-search label': {margin:'0 4px'},
  '.cm-panel.cm-search button:hover': {backgroundColor:'#243956'},
}, {dark:true});

export interface SqlEditorProps {
  value:string;
  onChange:(value:string)=>void;
  onRun:(sql:string)=>void;
  onCheck?:(sql:string)=>void;
  busy:boolean;
  label:string;
  defaultTable?:string;
  draftSaved?:boolean;
}

function ToolButton({label,children,onClick,disabled=false,pressed}:{label:string;children:ReactNode;onClick:()=>void;disabled?:boolean;pressed?:boolean}){
  return <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onMouseDown={event=>event.preventDefault()} onClick={onClick}
    className={cn('inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-35 sm:h-8',pressed&&'bg-cyan-400/15 text-cyan-200')}>
    {children}
  </button>;
}

export function SqlEditor(props:SqlEditorProps){
  const {value,busy,label,defaultTable,draftSaved}=props;
  const host=useRef<HTMLDivElement>(null);
  const editor=useRef<EditorView|null>(null);
  const latest=useRef(props);
  latest.current=props;
  const wrapConfiguration=useRef(new Compartment()).current;
  const readOnlyConfiguration=useRef(new Compartment()).current;
  const languageConfiguration=useRef(new Compartment()).current;
  const [wrap,setWrap]=useState(true);
  const [expanded,setExpanded]=useState(false);
  const [notice,setNotice]=useState('');
  const [copied,setCopied]=useState(false);
  const [formatting,setFormatting]=useState(false);
  const [position,setPosition]=useState({line:1,column:1});
  const [history,setHistory]=useState({undo:0,redo:0});
  const language=useMemo(()=>sql({dialect:SQLite,schema,upperCaseKeywords:true,defaultTable}),[defaultTable]);

  useEffect(()=>{
    if(!host.current)return;
    const view=new EditorView({
      parent:host.current,
      state:EditorState.create({
        doc:latest.current.value,
        extensions:[
          basicSetup,oneDark,theme,placeholder('Write your SQL query…'),
          languageConfiguration.of(language),
          wrapConfiguration.of(EditorView.lineWrapping),
          readOnlyConfiguration.of([EditorState.readOnly.of(latest.current.busy),EditorView.editable.of(!latest.current.busy)]),
          EditorView.contentAttributes.of({'aria-label':latest.current.label,'spellcheck':'false','autocapitalize':'off','autocorrect':'off'}),
          EditorState.tabSize.of(2),
          EditorState.changeFilter.of(tr=>!tr.docChanged||tr.newDoc.length<=MAX_SQL_LENGTH||tr.newDoc.length<tr.startState.doc.length),
          Prec.highest(keymap.of([
            {key:'Mod-Enter',run:current=>{const p=latest.current;const code=current.state.doc.toString();if(!p.busy&&code.trim())p.onRun(code);return true;}},
            {key:'Mod-Shift-Enter',run:current=>{const p=latest.current;const code=current.state.doc.toString();if(!p.busy&&code.trim()&&p.onCheck)p.onCheck(code);return true;}},
            {key:'Tab',run:acceptCompletion},
          ])),
          keymap.of([indentWithTab]),
          EditorView.updateListener.of(update=>{
            if(update.docChanged||update.selectionSet){
              const main=update.state.selection.main;
              const line=update.state.doc.lineAt(main.head);
              setPosition({line:line.number,column:main.head-line.from+1});
            }
            if(update.docChanged){
              setHistory({undo:undoDepth(update.state),redo:redoDepth(update.state)});
              setCopied(false);
              setNotice('');
              if(!update.transactions.some(tr=>tr.annotation(externalChange)))latest.current.onChange(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    editor.current=view;
    return ()=>{editor.current=null;view.destroy();};
    // The keyed editor instance owns its history; props are synchronized below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(()=>{
    const view=editor.current;
    if(!view||view.state.doc.toString()===value)return;
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value},annotations:[externalChange.of(true),Transaction.addToHistory.of(false)]});
  },[value]);
  useEffect(()=>{editor.current?.dispatch({effects:wrapConfiguration.reconfigure(wrap?EditorView.lineWrapping:[])});},[wrap,wrapConfiguration]);
  useEffect(()=>{editor.current?.dispatch({effects:readOnlyConfiguration.reconfigure([EditorState.readOnly.of(busy),EditorView.editable.of(!busy)])});},[busy,readOnlyConfiguration]);
  useEffect(()=>{editor.current?.dispatch({effects:languageConfiguration.reconfigure(language)});},[language,languageConfiguration]);
  useEffect(()=>{editor.current?.requestMeasure();},[expanded]);

  const focus=()=>editor.current?.focus();
  async function formatQuery(){
    const view=editor.current;
    if(!view||latest.current.busy||formatting)return;
    const source=view.state.doc.toString();
    if(!source.trim())return;
    setFormatting(true);
    try{
      const {formatSqlQuery}=await import('./editorFormat');
      if(editor.current!==view||latest.current.busy||view.state.doc.toString()!==source)return;
      const formatted=formatSqlQuery(source);
      if(formatted.length>MAX_SQL_LENGTH){setNotice('Formatted query exceeds the 20,000 character limit.');return;}
      if(formatted!==source)view.dispatch({changes:{from:0,to:view.state.doc.length,insert:formatted},annotations:Transaction.userEvent.of('input.format')});
      setNotice(formatted===source?'Query is already formatted.':'Query formatted. Undo to restore the original.');
      focus();
    }catch{
      if(editor.current===view)setNotice('Could not format this SQL. Your original query is unchanged.');
    }finally{if(editor.current===view)setFormatting(false);}
  }
  async function copyQuery(){
    try{await navigator.clipboard.writeText(editor.current?.state.doc.toString()??value);setCopied(true);setNotice('Query copied.');}
    catch{setNotice('Clipboard unavailable. Select the query and copy it manually.');}
  }
  function suggest(){
    const view=editor.current;
    if(!view||latest.current.busy)return;
    view.focus();
    // Keep focus on the code during pointer toolbar interactions. On keyboard
    // activation, allow CodeMirror's deferred blur cleanup to finish first.
    requestAnimationFrame(()=>{
      if(editor.current===view&&!latest.current.busy&&completionStatus(view.state)!=='active')startCompletion(view);
    });
  }
  function historyAction(action:typeof undo){
    const view=editor.current;
    if(view&&!latest.current.busy){action(view);focus();}
  }
  return <section aria-label="SQL code editor" className="min-w-0 overflow-hidden rounded-xl border border-[#34425a] bg-[#0d1727] text-slate-200 shadow-sm [--sql-editor-font-size:16px] sm:[--sql-editor-font-size:14px]">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#142237] px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-cyan-400/15 text-cyan-200"><Code2 aria-hidden className="h-4 w-4"/></span>
        <span className="font-mono text-xs font-semibold">query.sql</span>
        <span className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-200">SQLite</span>
      </div>
      <div role="group" aria-label="Editor view controls" className="flex items-center gap-0.5">
        <ToolButton label="Copy query" disabled={!value} onClick={()=>void copyQuery()}>{copied?<Check aria-hidden className="h-4 w-4 text-emerald-300"/>:<Copy aria-hidden className="h-4 w-4"/>}<span className="hidden sm:inline">{copied?'Copied':'Copy'}</span></ToolButton>
        <ToolButton label={expanded?'Restore editor height':'Expand editor'} pressed={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?<Minimize2 aria-hidden className="h-4 w-4"/>:<Expand aria-hidden className="h-4 w-4"/>}<span className="hidden sm:inline">{expanded?'Restore':'Expand'}</span></ToolButton>
      </div>
    </div>
    <div role="group" aria-label="SQL editor tools" className="flex flex-wrap items-center gap-0.5 border-b border-white/10 bg-[#111e30] px-2 py-1">
      <ToolButton label="Undo" disabled={busy||history.undo===0} onClick={()=>historyAction(undo)}><Undo2 aria-hidden className="h-4 w-4"/></ToolButton>
      <ToolButton label="Redo" disabled={busy||history.redo===0} onClick={()=>historyAction(redo)}><Redo2 aria-hidden className="h-4 w-4"/></ToolButton>
      <span aria-hidden className="mx-1 h-5 w-px bg-white/10"/>
      <ToolButton label="Format SQL" disabled={busy||formatting||!value.trim()} onClick={()=>void formatQuery()}><AlignLeft aria-hidden className="h-4 w-4"/><span>{formatting?'Formatting…':'Format'}</span></ToolButton>
      <ToolButton label="Show SQL suggestions" disabled={busy} onClick={suggest}><Sparkles aria-hidden className="h-4 w-4"/><span>Suggest</span><ChevronDown aria-hidden className="hidden h-3 w-3 sm:block"/></ToolButton>
      <span aria-hidden className="mx-1 h-5 w-px bg-white/10"/>
      <ToolButton label="Find in query" onClick={()=>{if(editor.current)openSearchPanel(editor.current);}}><Search aria-hidden className="h-4 w-4"/><span className="hidden sm:inline">Find</span></ToolButton>
      <ToolButton label="Toggle word wrap" pressed={wrap} onClick={()=>setWrap(v=>!v)}><WrapText aria-hidden className="h-4 w-4"/><span className="hidden sm:inline">Wrap</span></ToolButton>
    </div>
    <div ref={host} className={cn('min-w-0',expanded?'h-[min(68vh,720px)] min-h-[320px]':'h-[310px] sm:h-[360px]')}/>
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 bg-[#142237] px-3 py-2 text-[10px] text-slate-300">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="tabular-nums">Ln {position.line}, Col {position.column}</span>
        <span className="tabular-nums">{value.length.toLocaleString()} / {MAX_SQL_LENGTH.toLocaleString()} chars</span>
        <span className="hidden sm:inline">Spaces: 2</span>
      </div>
      <div className="flex items-center gap-2">
        {busy?<span className="text-amber-200">Read-only while running</span>:draftSaved===true?<span className="flex items-center gap-1 text-emerald-300"><Check aria-hidden className="h-3 w-3"/> Saved locally</span>:draftSaved===false?<span className="flex items-center gap-1 text-amber-200"><CloudOff aria-hidden className="h-3 w-3"/> Session only</span>:<span>Local editor</span>}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/5 bg-[#101c2e] px-3 py-2 text-[10px] text-slate-400">
      <span>Ctrl/⌘ + Enter · Run</span>
      {props.onCheck&&<span>Ctrl/⌘ + Shift + Enter · Check</span>}
      <span className="hidden sm:inline">Ctrl + Space · Suggestions</span>
      <span className="hidden lg:inline">Esc, then Tab · Leave editor</span>
    </div>
    {notice&&<p role="status" className="border-t border-white/10 bg-[#142237] px-3 py-2 text-xs text-slate-200">{notice}</p>}
  </section>;
}
