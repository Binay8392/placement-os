import type { CaseStage,CheckProgress,Request,Response,SqlFailure } from './engine';

export type SqlRunStatus =
 | {phase:'loading'}
 | {phase:'running'}
 | {phase:'checking';completed:number;total:number;step:'reference'|'submission'|'starting'};

export type WorkerMessage =
 | {kind:'ready'}
 | {kind:'engine-error';message:string}
 | {kind:'result';result:Response}
 | CheckProgress | CaseStage;

type WorkerPort=Pick<Worker,'onmessage'|'onerror'|'onmessageerror'|'postMessage'|'terminate'>;
type Timer=ReturnType<typeof setTimeout>;
type Clock={now:()=>number;setTimeout:(callback:()=>void,ms:number)=>Timer;clearTimeout:(timer:Timer)=>void};
const browserClock:Clock={now:()=>performance.now(),setTimeout:(fn,ms)=>setTimeout(fn,ms),clearTimeout:timer=>clearTimeout(timer)};
export const SQL_TIMEOUTS={startup:45000,query:8000,caseStall:10000,checkTotal:60000,idle:120000} as const;
type Options={onStatus?:(status:SqlRunStatus)=>void;signal?:AbortSignal};
type Pending={request:Request;resolve:(result:Response)=>void;options:Options;requestedAt:number;startedAt:number|null;progress:SqlRunStatus;abort:()=>void};

export function createSqlRunner(makeWorker:()=>WorkerPort,testCount:number,clock:Clock=browserClock){
 let worker:WorkerPort|null=null,ready=false,pending:Pending|null=null;
 let bootTimer:Timer|undefined,executionTimer:Timer|undefined,stallTimer:Timer|undefined,idleTimer:Timer|undefined;
 const clear=(timer:Timer|undefined)=>{if(timer!==undefined)clock.clearTimeout(timer);};
 const resetTimers=()=>{clear(bootTimer);clear(executionTimer);clear(stallTimer);clear(idleTimer);bootTimer=executionTimer=stallTimer=idleTimer=undefined;};
 const terminate=()=>{
  resetTimers();
  const old=worker;worker=null;ready=false;
  if(old){old.onmessage=null;old.onerror=null;old.onmessageerror=null;old.terminate();}
 };
 const scheduleIdle=()=>{
  clear(idleTimer);
  if(worker&&ready&&!pending)idleTimer=clock.setTimeout(terminate,SQL_TIMEOUTS.idle);
 };
 const notify=(status:SqlRunStatus)=>{
  if(!pending)return;
  pending.progress=status;
  try{pending.options.onStatus?.(status);}catch{/* UI observer must not break worker cleanup */}
 };
 const finish=(result:Response,discard=false)=>{
  const p=pending;
  if(!p)return;
  pending=null;
  p.options.signal?.removeEventListener('abort',p.abort);
  clear(executionTimer);clear(stallTimer);executionTimer=stallTimer=undefined;
  const totalMs=Math.max(0,Math.round(clock.now()-p.requestedAt));
  if(discard)terminate();else scheduleIdle();
  p.resolve({...result,totalMs});
 };
 const fail=(errorCode:SqlFailure,error:string)=>{
  const p=pending;
  if(!p){terminate();return;}
  const elapsedMs=p.startedAt===null?0:Math.max(0,Math.round(clock.now()-p.startedAt));
  finish({error,errorCode,elapsedMs},true);
 };
 const timeoutMessage=(total=false)=>{
  const state=pending?.progress;
  if(state?.phase==='checking'){
   const counts=`${state.completed}/${state.total} test cases completed`;
   if(total)return `Grading reached its 60-second execution limit (${counts}). Your answer has not been graded. Try again; if it stalls repeatedly, check the query for expensive joins or unbounded recursion.`;
   if(state.step==='reference')return `The reference test stalled (${counts}). This is a grading-engine issue, not a wrong answer. Retry the check.`;
   if(state.step==='submission')return `Your query stalled on test case ${Math.min(state.completed+1,state.total)} (${counts}). Check expensive joins, aggregations or whether recursive CTEs terminate.`;
   return `The grader stopped responding (${counts}). Your answer has not been graded. Retry the check.`;
  }
  if(pending?.request.kind==='expected')return 'The reference query did not finish within 8 seconds. Retry Expected output; this is not an error in your answer.';
  return 'Query execution timed out after 8 seconds. Check joins, expensive expressions or recursive CTE termination.';
 };
 const rearmStall=()=>{
  clear(stallTimer);
  if(pending?.request.kind==='check')stallTimer=clock.setTimeout(()=>{
   const reference=pending?.progress.phase==='checking'&&pending.progress.step==='reference';
   fail(reference?'reference-error':'timeout',timeoutMessage());
  },SQL_TIMEOUTS.caseStall);
 };
 const start=()=>{
  const p=pending;
  if(!p||!worker||!ready||p.startedAt!==null)return;
  clear(idleTimer);idleTimer=undefined;
  p.startedAt=clock.now();
  if(p.request.kind==='check'){
   notify({phase:'checking',completed:0,total:testCount,step:'starting'});
   if(pending!==p||!worker)return;
   executionTimer=clock.setTimeout(()=>fail('timeout',timeoutMessage(true)),SQL_TIMEOUTS.checkTotal);
   rearmStall();
  }else{
   notify({phase:'running'});
   if(pending!==p||!worker)return;
   executionTimer=clock.setTimeout(()=>fail(p.request.kind==='expected'?'reference-error':'timeout',timeoutMessage()),SQL_TIMEOUTS.query);
  }
  // A status callback may synchronously cancel this request.
  if(pending!==p||!worker)return;
  try{worker.postMessage(p.request);}catch{fail('engine-crash','Could not send the query to SQLite. Retry to restart the local engine.');}
 };
 const boot=()=>{
  if(worker)return;
  let port:WorkerPort;
  try{port=makeWorker();}
  catch{fail('engine-load','SQLite could not start in this browser. Refresh the page or try an updated browser.');return;}
  worker=port;ready=false;
  bootTimer=clock.setTimeout(()=>fail('engine-load','SQLite did not finish loading within 45 seconds. Check your connection and refresh or retry. Your SQL has not run.'),SQL_TIMEOUTS.startup);
  port.onerror=()=>{if(worker===port)fail(ready?'engine-crash':'engine-load',ready?'SQLite stopped responding. Retry to start a fresh local engine.':'SQLite could not load. Refresh the page or retry when connected. Your SQL has not run.');};
  port.onmessageerror=()=>{if(worker===port)fail('engine-crash','The SQL worker could not return data. Retry to start a fresh engine.');};
  port.onmessage=(event:MessageEvent<WorkerMessage>)=>{
   if(worker!==port)return;
   const data=event.data;
   if(data.kind==='engine-error'){fail('engine-load',data.message);return;}
   if(data.kind==='ready'){
    if(ready)return;
    clear(bootTimer);bootTimer=undefined;ready=true;
    if(pending)start();else scheduleIdle();
    return;
   }
   const p=pending;
   if(!p||p.startedAt===null)return;
   if(data.kind==='result'){const result=data.result;finish(result.errorCode==='engine-crash'?{...result,elapsedMs:Math.max(0,Math.round(clock.now()-p.startedAt))}:result,!!result.errorCode&&result.errorCode!=='query');return;}
   if((data.kind==='progress'||data.kind==='case-stage')&&p.progress.phase==='checking'){
    const before=p.progress;
    if(data.total!==testCount||!Number.isInteger(data.completed)||data.completed<before.completed||data.completed>testCount)return;
    // Only forward real progress or a new phase. Duplicate messages cannot
    // extend the deadline forever.
    if(data.kind==='progress'){
     if(data.completed<=before.completed)return;
     notify({phase:'checking',completed:data.completed,total:data.total,step:'starting'});
    }else{
     if(data.completed>=testCount||data.completed!==before.completed||data.step===before.step) return;
     if(before.step==='submission'&&data.step==='reference')return;
     notify({phase:'checking',completed:data.completed,total:data.total,step:data.step});
    }
    if(pending===p)rearmStall();
   }
  };
 };
 function execute(request:Request,options:Options={}):Promise<Response>{
  if(pending)return Promise.resolve({elapsedMs:0,totalMs:0,errorCode:'busy',error:'A SQL operation is already running. Wait for it or stop it first.'});
  if(options.signal?.aborted)return Promise.resolve({elapsedMs:0,totalMs:0,errorCode:'cancelled',error:'SQL operation stopped.'});
  return new Promise(resolve=>{
   const p:Pending={request,resolve,options,requestedAt:clock.now(),startedAt:null,progress:{phase:'loading'},abort:()=>{if(pending===p)fail('cancelled','SQL operation stopped. Your draft is unchanged.');}};
   pending=p;
   options.signal?.addEventListener('abort',p.abort,{once:true});
   if(ready)start();
   else{notify({phase:'loading'});if(pending===p)boot();}
  });
 }
 return {
  execute,
  prepare:()=>{if(!worker)boot();},
  dispose:()=>{if(pending)fail('cancelled','SQL operation stopped. Your draft is unchanged.');else terminate();},
 };
}
