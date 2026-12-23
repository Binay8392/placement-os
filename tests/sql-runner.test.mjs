import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSqlRunner,SQL_TIMEOUTS} from '../src/features/sql-academy/runnerClient.ts';

const runReq={kind:'run',sql:'SELECT 1'};
const question={id:'q1',title:'Test',solution:'SELECT 1'};
const checkReq={kind:'check',sql:'SELECT 1',question};
function fixture(){
 let now=0,seq=0;const timers=new Map(),workers=[];
 const clock={now:()=>now,setTimeout(fn,ms){const id=++seq;timers.set(id,{at:now+ms,fn});return id;},clearTimeout(id){timers.delete(id);}};
 const advance=ms=>{
  const end=now+ms;
  while(true){
   const next=[...timers.entries()].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
   if(!next)break;
   now=next[1].at;timers.delete(next[0]);next[1].fn();
  }
  now=end;
 };
 const runner=createSqlRunner(()=>{
  const w={sent:[],terminated:false,onmessage:null,onerror:null,onmessageerror:null,
   postMessage(data){this.sent.push(data);},
   terminate(){this.terminated=true;},
   emit(data){this.onmessage?.({data});},
  };
  workers.push(w);return w;
 },25,clock);
 return {runner,workers,advance};
}
const ready=w=>w.emit({kind:'ready'});
const stage=(w,completed,step)=>w.emit({kind:'case-stage',completed,total:25,step});
const progress=(w,completed)=>w.emit({kind:'progress',completed,total:25});
const result=(w,r={elapsedMs:5,actual:{columns:['1'],rows:[[1]]}})=>w.emit({kind:'result',result:r});

test('slow engine startup has its own deadline and is not counted as query execution',async()=>{
 const f=fixture(),statuses=[];const p=f.runner.execute(runReq,{onStatus:s=>statuses.push(s.phase)});
 const w=f.workers[0];f.advance(32000);assert.deepEqual(w.sent,[]);
 ready(w);assert.deepEqual(w.sent,[runReq]);f.advance(30);result(w,{elapsedMs:30});
 assert.deepEqual(await p,{elapsedMs:30,totalMs:32030});assert.deepEqual(statuses,['loading','running']);
 assert.equal(w.terminated,false);
});
test('startup timeout identifies load failure, measures wall time, and retry starts fresh',async()=>{
 const f=fixture();const p=f.runner.execute(checkReq);const old=f.workers[0];
 f.advance(SQL_TIMEOUTS.startup);
 const r=await p;
 assert.equal(r.errorCode,'engine-load');assert.match(r.error,/Your SQL has not run/);assert.equal(r.elapsedMs,0);assert.equal(r.totalMs,45000);assert.equal(old.terminated,true);assert.equal(r.passed,undefined);
 const retry=f.runner.execute(runReq);const w=f.workers[1];ready(w);result(w);assert.equal((await retry).actual.rows[0][0],1);
});
test('loading failure messages are not mistaken for SQL errors',async()=>{
 const f=fixture(),p=f.runner.execute(runReq);f.advance(120);
 f.workers[0].emit({kind:'engine-error',message:'Binary could not load.'});
 const r=await p;assert.equal(r.errorCode,'engine-load');assert.equal(r.totalMs,120);assert.equal(r.elapsedMs,0);
});
test('warm engine is reused for later requests and disposed after bounded idle time',async()=>{
 const f=fixture();f.runner.prepare();const w=f.workers[0];ready(w);
 const p=f.runner.execute(runReq);result(w);await p;
 f.advance(2000);const q=f.runner.execute(checkReq);assert.equal(f.workers.length,1);assert.deepEqual(w.sent,[runReq,checkReq]);
 result(w,{elapsedMs:100,passed:true});assert.equal((await q).passed,true);
 f.advance(SQL_TIMEOUTS.idle);assert.equal(w.terminated,true);
});
test('query timeout uses actual execution time and retires the blocked worker',async()=>{
 const f=fixture();const p=f.runner.execute(runReq);f.advance(3000);const w=f.workers[0];ready(w);f.advance(SQL_TIMEOUTS.query);
 const r=await p;assert.equal(r.errorCode,'timeout');assert.equal(r.elapsedMs,8000);assert.equal(r.totalMs,11000);assert.equal(w.terminated,true);
});
test('reference test stall is reported as engine error instead of wrong answer',async()=>{
 const f=fixture();const p=f.runner.execute(checkReq);const w=f.workers[0];ready(w);stage(w,0,'reference');f.advance(SQL_TIMEOUTS.caseStall);
 const r=await p;assert.equal(r.errorCode,'reference-error');assert.match(r.error,/reference test stalled/);assert.equal(r.passed,undefined);assert.equal(w.terminated,true);
});
test('submission stall identifies the exact test number without marking it wrong',async()=>{
 const f=fixture();const p=f.runner.execute(checkReq);const w=f.workers[0];ready(w);
 stage(w,0,'reference');stage(w,0,'submission');progress(w,1);stage(w,1,'reference');stage(w,1,'submission');f.advance(SQL_TIMEOUTS.caseStall);
 const r=await p;assert.equal(r.errorCode,'timeout');assert.match(r.error,/test case 2 \(1\/25/);assert.equal(r.passed,undefined);
});
test('25 genuine progressing cases can finish beyond the old 30-second limit',async()=>{
 const f=fixture(),statuses=[];const p=f.runner.execute(checkReq,{onStatus:s=>statuses.push(s)});const w=f.workers[0];ready(w);
 for(let i=0;i<25;i++){stage(w,i,'reference');f.advance(600);stage(w,i,'submission');f.advance(900);progress(w,i+1);}
 result(w,{elapsedMs:37500,passed:true,checks:Array.from({length:25},()=>({passed:true}))});
 const r=await p;assert.equal(r.passed,true);assert.equal(r.totalMs,37500);assert.equal(r.checks.length,25);assert.equal(statuses.at(-1).completed,25);
});
test('overall check ceiling remains in force even while cases progress',async()=>{
 const f=fixture();const p=f.runner.execute(checkReq);const w=f.workers[0];ready(w);
 for(let i=0;i<10;i++){stage(w,i,'reference');f.advance(3000);stage(w,i,'submission');f.advance(3000);progress(w,i+1);}
 const r=await p;assert.equal(r.errorCode,'timeout');assert.match(r.error,/60-second execution limit/);assert.equal(r.totalMs,60000);assert.equal(w.terminated,true);
});
test('duplicate status events cannot postpone a stuck case',async()=>{
 const f=fixture();const p=f.runner.execute(checkReq);const w=f.workers[0];ready(w);stage(w,0,'submission');
 f.advance(5000);stage(w,0,'submission');f.advance(5000);
 assert.equal((await p).errorCode,'timeout');
});
test('cancellation works during load and execution, with a clean restart and no stale results',async()=>{
 const f=fixture();const a=new AbortController(),p=f.runner.execute(runReq,{signal:a.signal});f.advance(25);const w=f.workers[0];const oldMessage=w.onmessage;a.abort();
 assert.equal((await p).errorCode,'cancelled');assert.equal(w.terminated,true);
 const b=new AbortController(),q=f.runner.execute(checkReq,{signal:b.signal});const w2=f.workers[1];ready(w2);
 oldMessage({data:{kind:'result',result:{passed:true,elapsedMs:1}}});
 f.advance(50);b.abort();const r=await q;assert.equal(r.errorCode,'cancelled');assert.equal(r.elapsedMs,50);assert.equal(r.passed,undefined);
});
test('concurrent request is rejected and cannot affect active execution',async()=>{
 const f=fixture(),p=f.runner.execute(runReq);assert.equal((await f.runner.execute(checkReq)).errorCode,'busy');
 ready(f.workers[0]);result(f.workers[0]);assert.equal((await p).actual.rows[0][0],1);
});
test('cancelling synchronously from a status callback leaves no stale deadline',async()=>{
 const f=fixture(),a=new AbortController();const p=f.runner.execute(runReq,{signal:a.signal,onStatus:s=>{if(s.phase==='running')a.abort();}});
 ready(f.workers[0]);assert.equal((await p).errorCode,'cancelled');
 const q=f.runner.execute(runReq);f.advance(1000);ready(f.workers[1]);f.advance(7100);result(f.workers[1]);assert.equal((await q).error,undefined);
});
test('ordinary SQL errors keep the engine available for the next attempt',async()=>{
 const f=fixture(),p=f.runner.execute(runReq);const w=f.workers[0];ready(w);
 result(w,{elapsedMs:3,error:'no such column',errorCode:'query'});assert.equal((await p).errorCode,'query');assert.equal(w.terminated,false);
 const q=f.runner.execute(runReq);result(w);assert.equal((await q).actual.rows[0][0],1);assert.equal(f.workers.length,1);
});
