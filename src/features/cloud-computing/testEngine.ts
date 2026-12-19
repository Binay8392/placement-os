import { QUESTIONS, QUESTION_BY_ID, TOPICS } from './questions';

export type Session = {
 id: string; label: string; questionIds: string[]; durationMs: number; startedAt: number; deadline: number;
 current: number; lastAt: number; answers: Record<string,number>; marked: string[]; visited: string[];
 timeMs: Record<string,number>; finishedAt: number | null; reason: 'submitted' | 'timeout' | null;
};
export type TestStore = { active: Session | null; history: Session[] };
export const EMPTY_STORE: TestStore = {active:null,history:[]};
export const TESTS = [
 { id:'quick', label:'Quick sprint', count:20, minutes:20, description:'Two questions from every topic.' },
 { id:'standard', label:'Placement mock', count:50, minutes:50, description:'Five questions from every topic.' },
 { id:'full', label:'Full cloud exam', count:100, minutes:90, description:'Every question in the bank.' },
] as const;
function shuffle<T>(values: readonly T[], random:()=>number = Math.random): T[] {
 const result=[...values];
 for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
}
function seedRandom(seed: string) {
 let state=2166136261;
 for (const ch of seed) {state=Math.imul(state^ch.charCodeAt(0),16777619)>>>0;}
 return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
}
export function optionOrder(sessionId:string,questionId:string):number[]{
 return shuffle([0,1,2,3],seedRandom(sessionId+':'+questionId));
}
export function startSession(testId:string, now=Date.now(), random= Math.random):Session{
 const preset=TESTS.find(t=>t.id===testId),topic=TOPICS.find(t=>t.id===testId);
 if(!preset&&!topic) throw new Error('Unknown test');
 const selected=topic?shuffle(QUESTIONS.filter(q=>q.topic===topic.id),random)
  :shuffle(TOPICS.flatMap(t=>shuffle(QUESTIONS.filter(q=>q.topic===t.id),random).slice(0,preset!.count/TOPICS.length)),random);
 const questionIds=selected.map(q=>q.id), durationMs=(preset?.minutes??10)*60000;
 const id=now.toString(36)+'-'+Math.floor(random()*0x100000000).toString(36);
 return {id,label:preset?.label??topic!.title+' test',questionIds,durationMs,startedAt:now,deadline:now+durationMs,
  current:0,lastAt:now,answers:{},marked:[],visited:[questionIds[0]],timeMs:{},finishedAt:null,reason:null};
}
// Count wall-clock test time, including idle/background/refresh time, toward the question open at that moment.
// A deadline cannot be extended by switching pages or reloading. Clamp every delta to the deadline.
export function settle(session:Session, now=Date.now()):Session {
 if(session.finishedAt!==null)return session;
 const at=Math.max(session.lastAt,Math.min(now,session.deadline));
 const id=session.questionIds[session.current], delta=at-session.lastAt;
 if(delta===0&&now<session.deadline)return session;
 return {...session,lastAt:at,timeMs:{...session.timeMs,[id]:(session.timeMs[id]??0)+delta},
  ...(now>=session.deadline?{finishedAt:session.deadline,reason:'timeout' as const}:{})};
}
export type Action = {type:'answer';value:number}|{type:'clear'}|{type:'navigate';index:number}|{type:'mark'}|{type:'submit'}|{type:'tick'};
export function transition(original:Session, action:Action, now=Date.now()):Session{
 const s=settle(original,now);
 if(s.finishedAt!==null)return s;
 const currentId=s.questionIds[s.current];
 switch(action.type){
  case 'answer':return Number.isInteger(action.value)&&action.value>=0&&action.value<4?{...s,answers:{...s.answers,[currentId]:action.value}}:s;
  case 'clear':{const answers={...s.answers};delete answers[currentId];return {...s,answers};}
  case 'navigate':{
   if(!Number.isInteger(action.index)||action.index<0||action.index>=s.questionIds.length)return s;
   const id=s.questionIds[action.index];return {...s,current:action.index,visited:s.visited.includes(id)?s.visited:[...s.visited,id]};
  }
  case 'mark':return {...s,marked:s.marked.includes(currentId)?s.marked.filter(x=>x!==currentId):[...s.marked,currentId]};
  case 'submit':return {...s,finishedAt:s.lastAt,reason:'submitted'};
  default:return s;
 }
}
export function updateStore(store:TestStore, action:Action, now=Date.now()):TestStore {
 if(!store.active)return store;
 const active=transition(store.active,action,now);
 if(active===store.active)return store;
 if(active.finishedAt===null)return {...store,active};
 return {active:null,history:[active,...store.history.filter(x=>x.id!==active.id)].slice(0,50)};
}
export function stats(s:Session){
 const total=s.questionIds.length, answered=s.questionIds.filter(id=>s.answers[id]!==undefined).length;
 const correct=s.questionIds.filter(id=>s.answers[id]===QUESTION_BY_ID[id].correct).length;
 const elapsedMs=Math.max(0,(s.finishedAt??s.lastAt)-s.startedAt);
 const visited=s.visited.length;
 const topics=TOPICS.map(t=>{
  const ids=s.questionIds.filter(id=>QUESTION_BY_ID[id].topic===t.id);
  return {id:t.id,title:t.title,total:ids.length,correct:ids.filter(id=>s.answers[id]===QUESTION_BY_ID[id].correct).length,
   timeMs:ids.reduce((sum,id)=>sum+(s.timeMs[id]??0),0)};
 }).filter(t=>t.total>0);
 return {total,answered,correct,wrong:answered-correct,skipped:total-answered,score:Math.round(100*correct/total),
  accuracy:answered?Math.round(correct/answered*100):0,elapsedMs,averageMs:visited?elapsedMs/visited:0,topics};
}
export function formatTime(ms:number,ceil=false){
 const seconds=Math.max(0,(ceil?Math.ceil:Math.floor)(ms/1000)),hrs=Math.floor(seconds/3600),min=Math.floor(seconds%3600/60),sec=seconds%60;
 return hrs>0?(`${hrs}:${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`):(`${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`);
}
function validSession(s:unknown):s is Session{
 if(!s||typeof s!=='object')return false;
 const x=s as Session;
 if(typeof x.id!=='string'||typeof x.label!=='string'||!Array.isArray(x.questionIds)||!x.questionIds.length||new Set(x.questionIds).size!==x.questionIds.length||
 x.questionIds.some(id=>typeof id!=='string'||!Object.prototype.hasOwnProperty.call(QUESTION_BY_ID,id))||
 !Number.isInteger(x.current)||x.current<0||x.current>=x.questionIds.length||
 ![x.startedAt,x.deadline,x.lastAt,x.durationMs].every(Number.isFinite)||x.deadline!==x.startedAt+x.durationMs||x.lastAt<x.startedAt||x.lastAt>x.deadline||x.durationMs<=0||
 !x.answers||!x.timeMs||!Array.isArray(x.marked)||!Array.isArray(x.visited)||!x.visited.includes(x.questionIds[x.current])||
 ![...x.marked,...x.visited].every(id=>x.questionIds.includes(id)))return false;
 if(Object.entries(x.answers).some(([id,v])=>!x.questionIds.includes(id)||!Number.isInteger(v)||v<0||v>3))return false;
 if(Object.entries(x.timeMs).some(([id,v])=>!x.questionIds.includes(id)||!Number.isFinite(v)||v<0))return false;
 if(x.finishedAt===null)return x.reason===null;
 return Number.isFinite(x.finishedAt)&&x.finishedAt>=x.startedAt&&x.finishedAt<=x.deadline&&['submitted','timeout'].includes(x.reason??'');
}
export function loadStore(raw:string|null,now=Date.now()):TestStore{
 try{
  if(!raw)return EMPTY_STORE;
  const parsed=JSON.parse(raw);
  const history=Array.isArray(parsed.history)?parsed.history.filter((s:unknown)=>validSession(s)&&s.finishedAt!==null).slice(0,50):[];
  const active=validSession(parsed.active)&&parsed.active.finishedAt===null?parsed.active:null;
  return updateStore({active,history},{type:'tick'},now);
 }catch{return EMPTY_STORE;}
}
