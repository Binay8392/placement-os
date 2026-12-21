import { collection,getDocs } from 'firebase/firestore';
import { auth,firestore } from '@/lib/firebase';
import { ALL_QUESTIONS,MODULES } from '@/features/sql-academy/curriculum';
import { loadStore } from '@/features/cloud-computing/testEngine';
import { readPracticeRecords } from '@/features/github-sync/practiceArchive';
import { getGameAttempts } from '@/features/game-arena/storage';
import { getRecentAttempts } from '@/features/aptitude/utils/aptitudeFirebase';
import { getUserCodingAttempts } from '@/features/coding-lab/utils/codingLabFirebase';
import { DSA_VIDEOS } from '@/features/dsa/data/dsaVideos';
import { activityId,type ActivityInput } from './activity';
import { recordActivities,readSavedActivity } from './activityStore';
import { cloudActivity,aptitudeActivity,codingActivity,gameActivity,communicationActivity,videoActivity } from './adapters';

export function importDeviceHistory(uid:string){
 const items:ActivityInput[]=[];
 const known=readSavedActivity(uid).map(x=>x.event);
 const solved=(section:string,id:string)=>known.some(x=>x.section===section&&((x.item===id&&x.accepted)||x.solvedIds.includes(id)));
 try{
  const p=JSON.parse(localStorage.getItem('preptrack-sql-academy-v1:'+uid)||'null');
  if(p){
   for(const {question} of ALL_QUESTIONS)if(Array.isArray(p.solved)&&p.solved.includes(question.id)&&!solved('sql',question.id))items.push({id:activityId('legacy-sql',question.id),section:'sql',kind:'solved',item:question.id,title:question.title,at:null,accepted:true,assisted:Array.isArray(p.assisted)&&p.assisted.includes(question.id),legacy:true});
   for(const m of MODULES)if(Array.isArray(p.quizzes)&&p.quizzes.includes(m.id)&&!known.some(x=>x.section==='sql'&&x.kind==='lesson'&&x.item===m.id))items.push({id:activityId('legacy-sql-lesson',m.id),section:'sql',kind:'lesson',item:m.id,title:m.title,at:null,legacy:true});
  }
 }catch{}
 try{for(const s of loadStore(localStorage.getItem('preptrack-cloud-tests-v1:'+uid)).history)items.push(cloudActivity(s));}catch{}
 try{
  const rows=JSON.parse(localStorage.getItem('preptrack-communication-v1:'+uid)||'[]');
  if(Array.isArray(rows))for(const a of rows)if(a&&typeof a.date==='string'&&typeof a.type==='string'&&['repeat','read','grammar','jumbled','listen','reading','speak','story'].includes(a.type))items.push(communicationActivity(a));
 }catch{}
 try{for(const r of readPracticeRecords(uid)){
  const section=r.source==='War-Room'?'war-room':r.source==='Coding-Lab'?'coding-lab':null;
  if(section&&(r.submitted?.status==='Accepted'||r.submitted?.status==='Coding Lab ACCEPTED')&&!solved(section,r.id))items.push({id:activityId('legacy',section,r.id),section,kind:'solved',item:r.id,title:'Previously accepted problem',at:null,accepted:true,legacy:true});
 }}catch{}
 try{for(const a of getGameAttempts())if(a.userId===uid)items.push(gameActivity(a));}catch{}
 recordActivities(uid,items);
}
export async function importAccountHistory(uid:string){
 const results=await Promise.allSettled([
  getRecentAttempts(uid,200).then(rows=>rows.filter(a=>!a.userId||a.userId===uid).map(aptitudeActivity)),
  getUserCodingAttempts(uid,200,true).then(rows=>rows.filter(a=>!a.userId||a.userId===uid).map(codingActivity)),
  getDocs(collection(firestore,'users',uid,'dsaVideoProgress')).then(snap=>snap.docs.flatMap(d=>{
   const p=d.data();const video=DSA_VIDEOS.find(v=>v.id===d.id||v.videoId===d.id||v.id===p.videoId||v.videoId===p.videoId);
   if(!video||p.status!=='completed')return [];
   const timestamp=Date.parse(p.completedAt??'');return [videoActivity(video.id,video.title,Number.isFinite(timestamp)?timestamp:null)];
  })),
 ]);
 if(auth.currentUser?.uid!==uid)return;
 recordActivities(uid,results.flatMap(r=>r.status==='fulfilled'?r.value:[]));
}
