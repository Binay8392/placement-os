import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInterviewSpeechSession, recognitionConstructor, recognitionErrorMessage, speechSnapshot} from '../src/lib/interviewSpeech.ts';
const part=(transcript,isFinal=false)=>({0:{transcript},isFinal});
const fake=()=>({lang:'',continuous:false,interimResults:false,maxAlternatives:0,onstart:null,onresult:null,onerror:null,onend:null,starts:0,stops:0,aborts:0,
  start(){this.starts++;},stop(){this.stops++;},abort(){this.aborts++;}});
function setup(base='',language='en-IN',timeouts={start:10000,stop:2000}) {
  const r=fake(); const snapshots=[]; const phases=[]; const finishes=[];
  const session=createInterviewSpeechSession(r,base,language,{onPhase:p=>phases.push(p),onSnapshot:s=>snapshots.push(s),onFinish:m=>finishes.push(m)},timeouts);
  return {r,snapshots,phases,finishes,session};
}
test('regression: successive interim hypotheses replace instead of concatenate',()=>{
  const {r,snapshots,session}=setup(); session.start();r.onstart();
  for(const words of ['Thank','Thank you','Thank you for','Thank you for giving','Thank you for giving me this opportunity']) r.onresult({results:[part(words)]});
  r.onresult({results:[part('Thank you for giving me this opportunity.',true)]}); r.onend();
  assert.equal(snapshots.at(-1).text,'Thank you for giving me this opportunity.');
  assert.equal(snapshots.at(-1).interim,false);
});
test('entire session snapshot preserves final segments and corrects interim changes',()=>{
  const base='Typed introduction.';
  assert.deepEqual(speechSnapshot(base,[part('I am Binay.',true),part('I work with react')]),{text:'Typed introduction. I am Binay. I work with react',interim:true});
  assert.deepEqual(speechSnapshot(base,[part('I am Binay.',true),part('I work with React.',true)]),{text:'Typed introduction. I am Binay. I work with React.',interim:false});
  assert.deepEqual(speechSnapshot(base,[part('I am Binay.',true)]),{text:'Typed introduction. I am Binay.',interim:false});
});
test('genuinely spoken repeats and punctuation are preserved',()=>{
  assert.equal(speechSnapshot('',[part('very very',true),part('important',true),part('.',true)]).text,'very very important.');
  assert.equal(speechSnapshot('typed  text  ',[]).text,'typed  text  ');
});
test('stop really stops and accepts a delayed final result before ending',()=>{
  const {r,snapshots,phases,finishes,session}=setup('My answer:','en-GB'); session.start();r.onstart();r.onresult({results:[part('I studied')]});session.stop();session.stop();
  assert.equal(r.stops,1);assert.equal(r.lang,'en-GB');assert.equal(r.continuous,true);assert.equal(r.interimResults,true);
  r.onresult({results:[part('I studied computer science.',true)]});r.onend();
  assert.equal(snapshots.at(-1).text,'My answer: I studied computer science.');assert.deepEqual(phases,['starting','listening','finishing']);assert.equal(finishes.length,1);assert.equal(r.aborts,0);
});
test('multiple mic sessions append new speech only once and preserve edits',()=>{
  const first=setup('Typed.');first.session.start();first.r.onstart();first.r.onresult({results:[part('First sentence.',true)]});first.r.onend();
  const second=setup(first.snapshots.at(-1).text.replace('First','Corrected'));second.session.start();second.r.onstart();second.r.onresult({results:[part('Second')]});second.r.onresult({results:[part('Second sentence.',true)]});second.r.onend();
  assert.equal(second.snapshots.at(-1).text,'Typed. Corrected sentence. Second sentence.');
});
test('disposing on question change / unmount aborts the microphone and ignores queued events',()=>{
  const {r,snapshots,finishes,session}=setup();session.start();r.onstart();const oldResult=r.onresult;const oldEnd=r.onend;session.dispose();session.dispose();oldResult({results:[part('Wrong question',true)]});oldEnd();
  assert.equal(r.aborts,1);assert.equal(snapshots.length,0);assert.equal(finishes.length,0);assert.equal(r.onresult,null);
});
test('permission and service errors close the recognizer without losing prior results',()=>{
  const {r,snapshots,finishes,session}=setup('Typed');session.start();r.onstart();r.onresult({results:[part('spoken')]});const oldEnd=r.onend;r.onerror({error:'not-allowed'});oldEnd();
  assert.equal(snapshots.at(-1).text,'Typed spoken');assert.equal(finishes.length,1);assert.match(finishes[0],/Microphone access was denied/);assert.equal(r.aborts,1);assert.match(recognitionErrorMessage('network'),/could not connect/);
});
test('missing onend after stop has a bounded fallback and retains latest draft',async()=>{
  const {r,snapshots,finishes,session}=setup('', 'en-IN',{start:100,stop:10});session.start();r.onstart();r.onresult({results:[part('last draft')]});session.stop();await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(finishes.length,1);assert.equal(r.aborts,1);assert.equal(snapshots.at(-1).text,'last draft');assert.match(finishes[0],/incomplete/);
});
test('start timeout handles a recognizer that never starts',async()=>{
  const {r,finishes,session}=setup('', 'en-IN',{start:10,stop:10});session.start();await new Promise(resolve=>setTimeout(resolve,30));assert.equal(r.aborts,1);assert.match(finishes[0],/did not start/);
});
test('unsupported browser and prefixed constructor fallback',()=>{
  assert.equal(recognitionConstructor({}),undefined);const R=function(){};assert.equal(recognitionConstructor({webkitSpeechRecognition:R}),R);
});
