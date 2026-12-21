export const SECTIONS = [
  'sql','cloud','war-room','coding-lab','dsa','aptitude','communication','games','interview','company','ai-tutor','planning','focus','other',
] as const;
export type Section = typeof SECTIONS[number];
export const SECTION_INFO:Record<Section,{label:string;path:string;color:string}>={
 sql:{label:'SQL Academy',path:'/sql-academy',color:'#22d3ee'},
 cloud:{label:'Cloud Computing',path:'/cloud-computing',color:'#2dd4bf'},
 'war-room':{label:'Code War Room',path:'/code-war-room',color:'#a78bfa'},
 'coding-lab':{label:'Coding Lab',path:'/coding-lab',color:'#818cf8'},
 dsa:{label:'DSA & coding tracker',path:'/dsa',color:'#60a5fa'},
 aptitude:{label:'Aptitude',path:'/aptitude',color:'#fbbf24'},
 communication:{label:'Communication',path:'/communication-assessment',color:'#f472b6'},
 games:{label:'Game Arena',path:'/game-arena',color:'#fb923c'},
 interview:{label:'Mock interviews',path:'/mock-interview',color:'#e879f9'},
 company:{label:'Company preparation',path:'/company-readiness',color:'#34d399'},
 'ai-tutor':{label:'AI tutor',path:'/ai-chat',color:'#c084fc'},
 planning:{label:'Tasks & habits',path:'/tasks',color:'#94a3b8'},
 focus:{label:'Focus timer',path:'/timer',color:'#38bdf8'},
 other:{label:'Other learning',path:'/daily-plan',color:'#a1a1aa'},
};
export type Kind = 'active'|'read'|'run'|'practice'|'test'|'lesson'|'solved'|'task'|'focus'|'habit'|'manual';
export interface Activity {
 id:string; section:Section; kind:Kind; item:string; title:string;
 at:number|null; day:string|null; updatedAt:number;
 seconds:number; attempted:number; correct:number|null; score:number|null;
 accepted:boolean; assisted:boolean; legacy:boolean;
 solvedIds:string[];
}
export type ActivityInput=Pick<Activity,'section'|'kind'|'item'|'title'> & Partial<Omit<Activity,'section'|'kind'|'item'|'title'>>;
const KINDS:Kind[]=['active','read','run','practice','test','lesson','solved','task','focus','habit','manual'];
export function localDay(value=Date.now()){
 const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function dayAgo(days:number,now=Date.now()){
 const d=new Date(now);d.setDate(d.getDate()-days);return localDay(d.getTime());
}
const safeInt=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.round(v))):0;
const clean=(v:unknown,max=150)=>typeof v==='string'?v.trim().slice(0,max):'';
export function activityId(...parts:string[]){return parts.map(p=>encodeURIComponent(p)).join(':').slice(0,700);}
export function newId(){return typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
export function normalizeActivity(i:ActivityInput,now=Date.now()):Activity|null{
 if(!i||!SECTIONS.includes(i.section)||!KINDS.includes(i.kind))return null;
 const item=clean(i.item,180),title=clean(i.title,120),id=clean(i.id||newId(),700);
 if(!item||!title||!id||id.includes('/')||id==='.'||id==='..')return null;
 const at=i.at===null?null:typeof i.at==='number'&&Number.isFinite(i.at)&&i.at>0&&i.at<=now+300000?i.at:now;
 const day=at===null?null:typeof i.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(i.day)?i.day:localDay(at);
 const attempted=safeInt(i.attempted,10000);
 const correct=i.correct===null||i.correct===undefined?null:safeInt(i.correct,attempted);
 const score=i.score===null||i.score===undefined?null:safeInt(i.score,100);
 const solvedIds=Array.isArray(i.solvedIds)?Array.from(new Set(i.solvedIds.map(x=>clean(x,180)).filter(Boolean))).slice(0,300):[];
 return {id,section:i.section,kind:i.kind,item,title,at,day,updatedAt:typeof i.updatedAt==='number'&&Number.isFinite(i.updatedAt)?i.updatedAt:now,seconds:safeInt(i.seconds,86400),attempted,correct,score,accepted:i.accepted===true,assisted:i.assisted===true,legacy:i.legacy===true,solvedIds};
}
export function mergeActivities(...groups:Activity[][]){
 const map=new Map<string,Activity>();
 for(const rows of groups)for(const row of rows){
   const old=map.get(row.id);
   if(!old||row.updatedAt>old.updatedAt||(row.updatedAt===old.updatedAt&&row.seconds>old.seconds))map.set(row.id,row);
 }
 return [...map.values()].sort((a,b)=>(b.at??0)-(a.at??0)||b.updatedAt-a.updatedAt);
}
export type Period=7|30|'all';
export function periodActivities(rows:Activity[],period:Period,now=Date.now()){
 if(period==='all')return rows;
 const cutoff=dayAgo(period-1,now),today=localDay(now);
 return rows.filter(r=>r.day!==null&&r.day>=cutoff&&r.day<=today);
}
const isMeaningful=(r:Activity)=>r.kind!=='active'||r.seconds>=15;
const isGraded=(r:Activity)=>!r.assisted&&r.correct!==null&&r.attempted>0&&['practice','test'].includes(r.kind);
const isAttempt=(r:Activity)=>r.kind==='practice'||r.kind==='test';
export function summarize(rows:Activity[],now=Date.now()){
 const days=new Set(rows.filter(r=>r.day&&isMeaningful(r)).map(r=>r.day!));
 const perSection=SECTIONS.map(section=>{
   const events=rows.filter(r=>r.section===section);
   const solved=new Set<string>(); const read=new Set<string>(); const lessons=new Set<string>();
   let attempts=0,questions=0,graded=0,correct=0,seconds=0,runs=0,tasks=0;
   for(const r of events){
     if(r.kind==='active'||r.kind==='focus')seconds+=r.seconds;
     if(isAttempt(r)){attempts++;questions+=r.attempted;}
     if(isGraded(r)){graded+=r.attempted;correct+=r.correct!;}
     if(r.kind==='run')runs++;
     if(r.kind==='task')tasks++;
     if(r.kind==='read')read.add(r.item);
     if(r.kind==='lesson')lessons.add(r.item);
     if(r.accepted||r.kind==='solved')solved.add(r.item);
     r.solvedIds.forEach(id=>solved.add(id));
   }
   return {section,seconds,attempts,questions,graded,correct,accuracy:graded?Math.round(correct/graded*100):null,solved:solved.size,read:read.size,lessons:lessons.size,runs,tasks,activeDays:new Set(events.filter(r=>r.day&&isMeaningful(r)).map(r=>r.day)).size,events:events.length,lastAt:events.reduce((n,r)=>Math.max(n,r.at??0),0)};
 });
 let streak=0,offset=days.has(dayAgo(0,now))?0:1;
 while(days.has(dayAgo(offset+streak,now)))streak++;
 let longest=0,chain=0,last:string|null=null;
 for(const date of [...days].sort()){
   const [y,m,d]=date.split('-').map(Number);const prev=localDay(new Date(y,m-1,d-1,12).getTime());
   chain=last===prev?chain+1:1;longest=Math.max(longest,chain);last=date;
 }
 return {perSection,seconds:perSection.reduce((n,r)=>n+r.seconds,0),attempts:perSection.reduce((n,r)=>n+r.attempts,0),questions:perSection.reduce((n,r)=>n+r.questions,0),solved:perSection.reduce((n,r)=>n+r.solved,0),read:perSection.reduce((n,r)=>n+r.read,0),lessons:perSection.reduce((n,r)=>n+r.lessons,0),runs:perSection.reduce((n,r)=>n+r.runs,0),tasks:perSection.reduce((n,r)=>n+r.tasks,0),activeDays:days.size,streak,longest,graded:perSection.reduce((n,r)=>n+r.graded,0),correct:perSection.reduce((n,r)=>n+r.correct,0)};
}
export function dailySeries(rows:Activity[],count:number,now=Date.now()){
 return Array.from({length:count},(_,i)=>{
  const day=dayAgo(count-1-i,now);const daily=rows.filter(r=>r.day===day);const s=summarize(daily,now);
  return {day,minutes:Math.round(s.seconds/60),seconds:s.seconds,attempts:s.attempts,questions:s.questions,activities:daily.filter(isMeaningful).length,learning:s.read+s.lessons};
 });
}
// Transparent practice-coverage index, not a prediction of hiring outcomes.
export function readiness(rows:Activity[],now=Date.now()){
 const s=summarize(rows,now),get=(id:Section)=>s.perSection.find(x=>x.section===id)!;
 const clamp=(v:number)=>Math.max(0,Math.min(100,Math.round(v)));
 const coding=clamp((get('war-room').solved+get('coding-lab').solved+get('dsa').solved)*4+get('dsa').lessons);
 const apt=get('aptitude'),games=get('games');const aptGraded=apt.graded+games.graded;
 const aptitude=aptGraded?clamp((apt.correct+games.correct)/aptGraded*100*Math.min(1,aptGraded/30)):0;
 const sql=get('sql'),cloud=get('cloud');const cs=clamp(sql.solved*3+sql.lessons*2+Math.min(40,cloud.correct));
 const consistency=clamp(summarize(periodActivities(rows,7,now),now).activeDays/7*100);
 const comm=get('communication'),iv=get('interview');
 const interview=clamp((comm.attempts+iv.attempts*3)*5);
 const breakdown=[{name:'Coding',value:coding,weight:40},{name:'Aptitude',value:aptitude,weight:20},{name:'CS fundamentals',value:cs,weight:20},{name:'Consistency',value:consistency,weight:10},{name:'Interview prep',value:interview,weight:10}];
 return {total:Math.round(breakdown.reduce((n,r)=>n+r.value*r.weight/100,0)),breakdown};
}
export function routeSection(path:string):Section|null{
 if(path==='/sql-academy')return 'sql';
 if(path==='/cloud-computing')return 'cloud';
 if(path==='/code-war-room')return 'war-room';
 if(path.startsWith('/coding-lab/capgemini'))return 'company';
 if(path.startsWith('/coding-lab'))return 'coding-lab';
 if(path==='/dsa'||path.startsWith('/dsa/')||path==='/leetcode')return 'dsa';
 if(path==='/aptitude'||path.startsWith('/aptitude/'))return 'aptitude';
 if(path==='/communication-assessment')return 'communication';
 if(path==='/game-arena'||path.startsWith('/game-arena/'))return 'games';
 if(path==='/mock-interview')return 'interview';
 if(path.startsWith('/company-')||path.startsWith('/company/'))return 'company';
 if(path==='/ai-chat')return 'ai-tutor';
 if(['/daily-plan','/tasks','/habits','/reflect','/calendar'].includes(path))return 'planning';
 if(path==='/resume-builder'||path==='/community'||path==='/placements')return 'other';
 return null;
}
export function routeReading(path:string){
 return /^\/aptitude\/learn\/[^/]+$/.test(path)||/^\/company\/[^/]+$/.test(path)||path==='/company-readiness';
}
