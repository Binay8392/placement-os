import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Code2, Database, Download, FileText, FolderGit2, Github, Loader2, LockKeyhole, RefreshCw, Unplug } from 'lucide-react';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { useStore } from '@/lib/store';
import { getUserCodingAttempts } from '@/features/coding-lab/utils/codingLabFirebase';
import type { AssessmentAttempt } from '@/features/coding-lab/types';
import { collectPortfolio } from '@/features/github-sync/collect';
import { makeExportFiles, makeZip } from '@/features/github-sync/exportFiles';
import type { PracticeSource } from '@/features/github-sync/practiceArchive';
import { Button } from '@/components/ui/button';

type Repo={id:number;fullName:string;private:boolean;branch:string;url:string};
type Connection={connected:boolean;login?:string;repositories?:Repo[];installUrl?:string};
type SyncResult={unchanged:boolean;files:number;url:string;commit?:string};
const groups:{id:PracticeSource;label:string;icon:typeof Database}[]=[
  {id:'SQL',label:'SQL Academy',icon:Database},
  {id:'War-Room',label:'Code War Room',icon:Code2},
  {id:'Coding-Lab',label:'Coding Lab',icon:FileText},
];
const official='https://www.preptrackos.online';

export default function GitHubSyncPage(){
  const {user}=useFirebaseAuth();
  return user?<Portfolio key={user.uid} user={user}/>:null;
}
function Portfolio({user}:{user:NonNullable<ReturnType<typeof useFirebaseAuth>['user']>}){
  const attempts=useStore(s=>s.codingAttempts);
  const [remote,setRemote]=useState<AssessmentAttempt[]>([]);
  const [reading,setReading]=useState(true);
  const [configured,setConfigured]=useState<boolean|null>(null);
  const [connection,setConnection]=useState<Connection>({connected:false});
  const [selected,setSelected]=useState<number|null>(null);
  const [sources,setSources]=useState<PracticeSource[]>(['SQL','War-Room','Coding-Lab']);
  const [includeBank,setIncludeBank]=useState(true);
  const [publicConsent,setPublicConsent]=useState(false);
  const [busy,setBusy]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [result,setResult]=useState<SyncResult|null>(null);
  const [version,setVersion]=useState(0);
  const [remoteWarning,setRemoteWarning]=useState(false);
  const portfolio=useMemo(()=>collectPortfolio(user.uid,[...(attempts||[]),...remote]),[user.uid,attempts,remote,version]);
  const records=portfolio.entries.filter(e=>sources.includes(e.source));
  const questions=includeBank?portfolio.questions.filter(q=>sources.includes(q.source)):[];
  const files=useMemo(()=>makeExportFiles(records,questions),[portfolio,sources,includeBank]);
  const chosen=connection.repositories?.find(r=>r.id===selected);
  const hasContent=records.length>0||questions.length>0;
  const totalBytes=files.reduce((n,f)=>n+new TextEncoder().encode(f.content).length,0);
  const uploadTooLarge=totalBytes>2500000||files.length>1500||files.some(f=>new TextEncoder().encode(f.content).length>250000);
  const api=async(action:string,body?:unknown)=>{
    const token=await user.getIdToken();
    const response=await fetch('/api/github-sync?action='+encodeURIComponent(action),{
      method:'POST',credentials:'same-origin',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),
    });
    let data;try{data=await response.json();}catch{throw Error('GitHub Sync is not available on this deployment. You can still download the ZIP.');}
    if(!response.ok)throw Error(data.error||'Could not complete this request.');
    return data;
  };
  const refreshConnection=async()=>{
    const configResponse=await fetch('/api/github-sync',{cache:'no-store'});
    if(!configResponse.ok){setConfigured(false);throw Error('GitHub Sync is unavailable on this deployment.');}
    let cfg;try{cfg=await configResponse.json();}catch{setConfigured(false);throw Error('GitHub Sync API is unavailable.');}
    setConfigured(!!cfg.configured);
    if(!cfg.configured){setConnection({connected:false});return;}
    if(window.location.origin!==official){setConnection({connected:false});return;}
    const c:Connection=await api('status');
    setConnection(c);
    setSelected(old=>c.repositories?.some(r=>r.id===old)?old:c.repositories?.find(r=>r.private)?.id??c.repositories?.[0]?.id??null);
  };
  useEffect(()=>{
    let active=true;
    getUserCodingAttempts(user.uid,200,true).then(data=>{if(active)setRemote(data.filter(a=>a.userId===user.uid));}).catch(()=>{if(active)setRemoteWarning(true);}).finally(()=>{if(active)setReading(false);});
    void refreshConnection().catch(err=>{if(active){setConfigured(old=>old===null?false:old);setConnection({connected:false});setError(err.message);}});
    const query=new URLSearchParams(window.location.search);
    if(query.get('connection')==='failed')setError('GitHub authorization was cancelled or could not be completed. Try connecting again.');
    if(query.get('connection'))window.history.replaceState({},'',window.location.pathname);
    const refresh=()=>setVersion(v=>v+1);
    window.addEventListener('focus',refresh);window.addEventListener('storage',refresh);
    return()=>{active=false;window.removeEventListener('focus',refresh);window.removeEventListener('storage',refresh);};
  },[user.uid]);
  const perform=async(task:string,fn:()=>Promise<void>)=>{
    if(busy)return;setBusy(task);setError('');setNotice('');setResult(null);
    try{await fn();}catch(err){setError(err instanceof Error?err.message:'Something went wrong.');}finally{setBusy(null);}
  };
  const connect=()=>void perform('connect',async()=>{
    const data=await api('connect');const url=new URL(data.url);
    if(url.origin!=='https://github.com'||url.pathname!=='/login/oauth/authorize')throw Error('Invalid authorization URL.');
    window.location.assign(url.toString());
  });
  const sync=()=>void perform('sync',async()=>{
    const data:SyncResult=await api('sync',{repoId:selected,files,allowPublic:publicConsent});setResult(data);
  });
  const download=()=>{
    const blob=makeZip(files);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='PrepTrackOS-Portfolio.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Portfolio ZIP prepared.');
  };
  const toggle=(id:PracticeSource)=>{setResult(null);setSources(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);};
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
    <section className="relative overflow-hidden rounded-2xl border border-indigo-400/20 bg-[#10192b] p-5 text-slate-100 sm:p-8">
      <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" aria-hidden="true"/>
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div><div className="mb-3 flex items-center gap-2 text-sm font-medium text-indigo-200"><Github className="h-5 w-5"/> Developer portfolio</div><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">GitHub Sync</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">Turn your PrepTrackOS practice into a personal code repository. Export your latest saved solutions and question descriptions in an organized portfolio.</p></div>
        <div className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium">{connection.connected?'GitHub connected':configured?'Not connected':configured===null?'Checking availability':'ZIP export available'}</div>
      </div>
      <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[['Saved entries',portfolio.entries.length],['Selected files',hasContent?files.length:0],['Available questions',portfolio.questions.length]].map(([label,value])=><div key={label} className="rounded-xl border border-white/10 bg-white/5 p-3"><p className="text-xs text-slate-300">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p></div>)}
      </div>
    </section>
    {error&&<div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
    {notice&&<div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">{notice}</div>}
    <div className="grid gap-5 lg:grid-cols-[1fr_.9fr]">
      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><FolderGit2 className="h-5 w-5 text-primary"/> Export content</h2><Button variant="ghost" size="sm" onClick={()=>setVersion(v=>v+1)} disabled={!!busy}><RefreshCw className="h-4 w-4 mr-1"/> Refresh</Button></div>
        {groups.map(({id,label,icon:Icon})=><label key={id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 hover:bg-muted/30">
          <input type="checkbox" checked={sources.includes(id)} onChange={()=>toggle(id)} disabled={!!busy} className="h-4 w-4 accent-violet-600"/>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5"/></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="text-xs text-muted-foreground">{portfolio.entries.filter(e=>e.source===id).length} saved code entries</span></span>
        </label>)}
        {sources.length>0&&<label className="flex cursor-pointer items-start gap-3 rounded-xl bg-muted/40 p-3 text-sm"><input type="checkbox" checked={includeBank} disabled={!!busy} onChange={e=>{setIncludeBank(e.target.checked);setResult(null);}} className="mt-0.5 h-4 w-4 accent-violet-600"/><span>Include all {portfolio.questions.filter(q=>sources.includes(q.source)).length} question descriptions in selected sections, including unsolved ones.</span></label>}
        <p className="text-xs leading-relaxed text-muted-foreground">Exports saved code from this device and up to 200 recent, account-owned Coding Lab assessment records. Earlier session-only drafts cannot be recovered. Reference answers and private test cases are not included automatically.</p>
        {reading&&<p role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/> Loading assessment history…</p>}
        {remoteWarning&&<p className="text-xs text-amber-600">Could not load assessment history. Local records are still available.</p>}
        <Button variant="outline" className="w-full gap-2" onClick={download} disabled={!hasContent||!!busy||reading}><Download className="h-4 w-4"/> Download portfolio ZIP</Button>
      </section>
      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Github className="h-5 w-5"/> Repository</h2>
        {configured===null?<p className="flex gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/> Checking GitHub…</p>:!configured?<div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4"><p className="font-semibold text-sm">GitHub setup pending</p><p className="mt-1 text-sm text-muted-foreground">Automatic uploads require the administrator to register the PrepTrackOS GitHub App. The ZIP download is ready now.</p></div>:window.location.origin!==official?<p className="text-sm">Connect on <a className="text-primary underline" href={official+'/github-sync'}>the official website</a>.</p>:!connection.connected?<><p className="text-sm text-muted-foreground">Authorize your personal GitHub account. Choose only the repository you want PrepTrackOS to access.</p><Button className="w-full gap-2" onClick={connect} disabled={!!busy}>{busy==='connect'?<Loader2 className="h-4 w-4 animate-spin"/>:<Github className="h-4 w-4"/>} Connect GitHub</Button></>:<>
          <div className="flex items-center gap-3 rounded-xl border p-3"><Github className="h-6 w-6"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">@{connection.login}</p><p className="text-xs text-emerald-600">Authorized</p></div><Button size="sm" variant="ghost" disabled={!!busy} onClick={()=>void perform('disconnect',async()=>{await api('disconnect');setConnection({connected:false});setSelected(null);})}><Unplug className="h-4 w-4 mr-1"/> Disconnect</Button></div>
          <div className="space-y-2">
            <label htmlFor="github-repo" className="text-sm font-medium">Target repository</label>
            <select id="github-repo" value={selected??''} disabled={!!busy} onChange={e=>{setSelected(Number(e.target.value)||null);setPublicConsent(false);setResult(null);}} className="w-full min-w-0 rounded-lg border bg-background p-3 text-sm"><option value="">Select a repository</option>{connection.repositories?.map(r=><option key={r.id} value={r.id}>{r.fullName} · {r.private?'Private':'Public'}</option>)}</select>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="https://github.com/new" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline">Create a repository <ArrowUpRight className="h-3.5 w-3.5"/></a>
            {connection.installUrl&&<a href={connection.installUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline">Authorize repository <ArrowUpRight className="h-3.5 w-3.5"/></a>}
            <button type="button" disabled={!!busy} onClick={()=>void perform('refresh',refreshConnection)} className="inline-flex items-center gap-1 text-xs font-medium text-primary"><RefreshCw className="h-3.5 w-3.5"/> Refresh repos</button>
          </div>
          <p className="text-xs text-muted-foreground">New empty repositories are initialized automatically when you sync. Authorize the GitHub App for your repository first. Private repositories are recommended.</p>
          {chosen&&!chosen.private&&<label className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm"><input type="checkbox" checked={publicConsent} onChange={e=>setPublicConsent(e.target.checked)}/><span>I have reviewed the files and agree to publish them publicly.</span></label>}
          {uploadTooLarge&&<p className="text-sm text-amber-600">This selection exceeds the upload limit. Select fewer sources or download the ZIP.</p>}
          <Button className="w-full gap-2" disabled={!!busy||!chosen||!hasContent||reading||uploadTooLarge||(!chosen.private&&!publicConsent)} onClick={sync}>{busy==='sync'?<Loader2 className="h-4 w-4 animate-spin"/>:<Github className="h-4 w-4"/>}{busy==='sync'?'Uploading…':'Sync all selected files'}</Button>
        </>}
        {result&&<div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm"><p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-emerald-500"/>{result.unchanged?'Already up to date':'Synced successfully'}</p><a className="mt-2 inline-flex items-center gap-1 text-primary underline" href={result.url} target="_blank" rel="noreferrer">View on GitHub <ArrowUpRight className="h-3 w-3"/></a></div>}
        <div className="rounded-xl bg-muted/40 p-3"><p className="flex items-center gap-2 text-xs font-semibold"><LockKeyhole className="h-4 w-4"/> Your work, your repository</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Sync updates only the preptrack-sync folder. Review code for secrets before exporting; no passwords or GitHub tokens are included by PrepTrackOS. Connections expire within 8 hours.</p></div>
      </section>
    </div>
    {hasContent&&<section className="rounded-xl border bg-card p-4"><h2 className="mb-3 text-sm font-semibold">Files to export · {files.length}</h2><div className="max-h-64 overflow-auto rounded-lg bg-muted/40 p-3 font-mono text-xs leading-6" aria-label="Export file paths">{files.map(f=><div className="break-all" key={f.path}>{f.path}</div>)}</div></section>}
  </main>;
}
