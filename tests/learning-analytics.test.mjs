import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activityId,normalizeActivity,mergeActivities,periodActivities,summarize,dailySeries,readiness,routeSection,routeReading,localDay } from '../src/features/learning-analytics/activity.ts';
const now=new Date(2026,11,21,13).getTime();
const event=(extras={})=>normalizeActivity({id:'example',section:'sql',kind:'practice',item:'q1',title:'SQL query',at:now,attempted:1,correct:1,accepted:true,...extras},now);
test('multiple attempts count but accepted problems deduplicate',()=>{
 const s=summarize([event(),event({id:'second'}),event({id:'third',correct:0,accepted:false})],now);
 assert.equal(s.attempts,3);assert.equal(s.questions,3);assert.equal(s.correct,2);assert.equal(s.solved,1);
});
test('assisted attempts count but do not inflate independent score',()=>{
 const s=summarize([event({assisted:true}),event({id:'second',correct:0,accepted:false})],now);
 assert.equal(s.questions,2);assert.equal(s.graded,1);assert.equal(s.correct,0);
});
test('read, run, completion and foreground time are distinct',()=>{
 const s=summarize([event({kind:'read',accepted:false}),event({id:'l',kind:'lesson',accepted:false}),event({id:'r',kind:'run',accepted:false}),event({id:'s',kind:'active',seconds:90,accepted:false}),event({id:'f',section:'focus',kind:'focus',seconds:30,accepted:false})],now);
 assert.equal(s.seconds,120);assert.equal(s.read,1);assert.equal(s.lessons,1);assert.equal(s.runs,1);assert.equal(s.graded,0);assert.equal(s.attempts,0);
});
test('older undated progress appears only in all-time totals',()=>{
 const r=event({at:null,kind:'solved',legacy:true});
 assert.equal(periodActivities([r],7,now).length,0);assert.equal(periodActivities([r],'all',now).length,1);assert.equal(summarize([r],now).streak,0);assert.equal(summarize([r],now).solved,1);
});
test('sync merge avoids duplication and uses newest cumulative duration',()=>{
 const a=event({kind:'active',seconds:15,updatedAt:1}),b=event({kind:'active',seconds:45,updatedAt:2});
 assert.equal(mergeActivities([a],[b],[a]).length,1);assert.equal(summarize(mergeActivities([a],[b])).seconds,45);
});
test('assessment solved IDs and single practice submissions deduplicate',()=>{
 const s=summarize([event({section:'coding-lab'}),event({id:'assessment',section:'coding-lab',item:'assessment',kind:'test',attempted:2,correct:2,accepted:false,solvedIds:['q1','q2']})],now);
 assert.equal(s.solved,2);assert.equal(s.questions,3);
});
test('streak and chart use calendar dates and do not count undated records',()=>{
 const yesterday=new Date(2026,11,20,13).getTime();
 const rows=[event(),event({id:'y',at:yesterday}),event({id:'old',at:null})];
 assert.equal(summarize(rows,now).streak,2);assert.equal(dailySeries(rows,7,now).reduce((n,x)=>n+x.attempts,0),2);
 assert.equal(localDay(now),'2026-12-21');
});
test('routes include all learning features but exclude private settings and analytics',()=>{
 for(const p of ['/sql-academy','/cloud-computing','/code-war-room','/coding-lab/assessment','/dsa/video/1','/aptitude/learn/quant','/communication-assessment','/game-arena/assessment','/mock-interview','/company/readiness','/ai-chat','/daily-plan','/resume-builder'])assert.ok(routeSection(p),p);
 for(const p of ['/analytics','/auth','/profile','/timer','/github-sync','/'])assert.equal(routeSection(p),null,p);
 assert.equal(routeReading('/aptitude/learn/quant'),true);
});
test('readiness is bounded and starts at zero with no evidence',()=>{
 assert.equal(readiness([],now).total,0);const rows=Array.from({length:200},(_,i)=>event({id:'p'+i,item:'q'+i}));assert.ok(readiness(rows,now).total<=100);
});
test('validation rejects invalid section, malformed ID and clamps counters',()=>{
 assert.equal(normalizeActivity({section:'unknown',kind:'practice',item:'q',title:'q'}),null);
 assert.equal(event({id:'bad/id'}),null);assert.equal(event({correct:20,attempted:3}).correct,3);
 assert.notEqual(activityId('x','a/b'),activityId('x','a%2Fb'));
});
