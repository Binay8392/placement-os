import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const dir=await mkdtemp(join(tmpdir(),'preptrack-cloud-'));
after(()=>rm(dir,{recursive:true,force:true}));
for(const name of ['questions','testEngine']){
 const source=await readFile(new URL(`../src/features/cloud-computing/${name}.ts`,import.meta.url),'utf8');
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/(questions|testEngine)['"]/g,"from './$1.mjs'");
 await writeFile(join(dir,name+'.mjs'),out);
}
const {QUESTIONS,TOPICS,QUESTION_BY_ID}=await import(pathToFileURL(join(dir,'questions.mjs')).href);
const {TESTS,startSession,transition,updateStore,loadStore,stats,optionOrder,formatTime}=await import(pathToFileURL(join(dir,'testEngine.mjs')).href);
const start=1_000_000;
test('100 unique questions, 4 distinct options and explanations, 10 per topic',()=>{
 assert.equal(QUESTIONS.length,100);assert.equal(TOPICS.length,10);
 assert.equal(new Set(QUESTIONS.map(x=>x.id)).size,100);assert.equal(new Set(QUESTIONS.map(x=>x.prompt)).size,100);
 for(const topic of TOPICS)assert.equal(QUESTIONS.filter(q=>q.topic===topic.id).length,10);
 for(const q of QUESTIONS){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options[q.correct]);assert.ok(q.explanation.length>20);}
});
test('test presets select correct, balanced, unique question counts and deadlines',()=>{
 for(const t of TESTS){const s=startSession(t.id,start);assert.equal(s.questionIds.length,t.count);assert.equal(new Set(s.questionIds).size,t.count);assert.equal(s.deadline-start,t.minutes*60000);
 for(const topic of TOPICS)assert.equal(s.questionIds.filter(id=>QUESTION_BY_ID[id].topic===topic.id).length,t.count/10);}
 for(const topic of TOPICS){const s=startSession(topic.id,start);assert.equal(s.questionIds.length,10);assert.ok(s.questionIds.every(id=>QUESTION_BY_ID[id].topic===topic.id));assert.equal(s.durationMs,600000);}
});
test('option shuffling is stable across reload and produces valid permutations',()=>{
 const s=startSession('full',start);
 const correctPositions=new Set();
 for(const id of s.questionIds){const order=optionOrder(s.id,id);assert.deepEqual([...order].sort(),[0,1,2,3]);assert.deepEqual(order,optionOrder(s.id,id));correctPositions.add(order.indexOf(QUESTION_BY_ID[id].correct));}
 assert.equal(correctPositions.size,4);
});
test('split dwell time follows navigation, revisits and clear/mark actions',()=>{
 let s=startSession('foundations',start);const [q1,q2]=s.questionIds;
 s=transition(s,{type:'answer',value:0},start+4000);
 s=transition(s,{type:'navigate',index:1},start+7000);
 s=transition(s,{type:'mark'},start+11000);
 s=transition(s,{type:'answer',value:2},start+14000);
 s=transition(s,{type:'clear'},start+15000);
 s=transition(s,{type:'navigate',index:0},start+18000);
 s=transition(s,{type:'submit'},start+22000);
 assert.equal(s.timeMs[q1],11000);assert.equal(s.timeMs[q2],11000);assert.deepEqual(s.marked,[q2]);assert.equal(stats(s).elapsedMs,22000);
 assert.equal(stats(s).correct,1);assert.equal(stats(s).skipped,9);assert.equal(stats(s).averageMs,11000);
});
test('accuracy and score distinguish incorrect and skipped answers',()=>{
 let s=startSession('quick',start);
 s=transition(s,{type:'answer',value:0},start+1000);
 s=transition(s,{type:'navigate',index:1},start+2000);
 s=transition(s,{type:'answer',value:2},start+3000);
 s=transition(s,{type:'submit'},start+3500);
 const a=stats(s);assert.equal(a.correct,1);assert.equal(a.wrong,1);assert.equal(a.skipped,18);assert.equal(a.accuracy,50);assert.equal(a.score,5);
 assert.equal(a.topics.reduce((n,t)=>n+t.timeMs,0),a.elapsedMs);
});
test('reload retains answer, flags, current index and exact remaining deadline',()=>{
 let s=startSession('security',start);s=transition(s,{type:'answer',value:1},start+2000);s=transition(s,{type:'mark'},start+3000);s=transition(s,{type:'navigate',index:1},start+4000);
 const store=loadStore(JSON.stringify({active:s,history:[]}),start+16000);
 assert.equal(store.active.current,1);assert.deepEqual(store.active.answers,s.answers);assert.deepEqual(store.active.marked,s.marked);assert.equal(store.active.deadline,s.deadline);assert.equal(store.active.timeMs[s.questionIds[1]],12000);
});
test('expiry while disconnected clamps time and auto-submits once, refusing late answers',()=>{
 const s=startSession('security',start);const store=loadStore(JSON.stringify({active:s,history:[]}),s.deadline+30000);
 assert.equal(store.active,null);assert.equal(store.history.length,1);const done=store.history[0];
 assert.equal(done.reason,'timeout');assert.equal(done.finishedAt,s.deadline);assert.equal(stats(done).elapsedMs,s.durationMs);assert.equal(done.timeMs[s.questionIds[0]],s.durationMs);
 assert.deepEqual(transition(done,{type:'answer',value:0},s.deadline+100000),done);
 assert.deepEqual(updateStore(store,{type:'tick'},s.deadline+200000),store);
});
test('invalid persisted sessions are ignored and clock regression cannot make negative time',()=>{
 assert.deepEqual(loadStore('invalid'),{active:null,history:[]});
 assert.deepEqual(loadStore(JSON.stringify({active:{questionIds:['unknown']},history:[false]})),{active:null,history:[]});
 let s=startSession('quick',start);s=transition(s,{type:'tick'},start+1000);s=transition(s,{type:'tick'},start-1000);assert.equal(stats(s).elapsedMs,1000);
 assert.equal(formatTime(90*60000),'1:30:00');assert.equal(formatTime(61_500),'01:01');assert.equal(formatTime(1,true),'00:01');
});
