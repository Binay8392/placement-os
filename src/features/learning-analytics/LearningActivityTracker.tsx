import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { useStore } from '@/lib/store';
import { activityId,localDay,newId,routeReading,routeSection,SECTION_INFO,type Section,type ActivityInput } from './activity';
import { recordActivity,recordActivities,readMarker } from './activityStore';
import { flushActivity } from './sync';
import { importDeviceHistory,importAccountHistory } from './history';

const foreground=()=>!document.hidden&&document.hasFocus();
const interactions=['pointerdown','keydown','scroll','touchstart','focus'] as const;
export function useReadingActivity(uid:string,section:Section,item:string,title:string,enabled:boolean){
 useEffect(()=>{
  if(!uid||!enabled)return;
  let seconds=0,last=Date.now(),lastInput=last;
  const touch=()=>{lastInput=Date.now();};
  const tick=()=>{const now=Date.now();if(foreground()&&now-lastInput<120000)seconds+=Math.min(5,Math.max(0,(now-last)/1000));last=now;if(seconds>=20)readMarker(uid,section,item,title,localDay(now));};
  const timer=window.setInterval(tick,5000);
  for(const name of interactions)window.addEventListener(name,touch,{passive:true});
  return ()=>{window.clearInterval(timer);for(const name of interactions)window.removeEventListener(name,touch);};
 },[uid,section,item,title,enabled]);
}
export default function LearningActivityTracker(){
 const {user}=useFirebaseAuth();
 const uid=user?.uid??'';
 const {pathname}=useLocation();
 const section=routeSection(pathname);
 useReadingActivity(uid,section??'other',pathname,section?SECTION_INFO[section].label+' lesson':'Learning resource',!!section&&routeReading(pathname));
 useEffect(()=>{
  if(!uid)return;
  importDeviceHistory(uid);void importAccountHistory(uid);
  const sync=()=>void flushActivity(uid);
  const timer=window.setInterval(sync,60000);
  window.addEventListener('online',sync);
  sync();
  return ()=>{window.clearInterval(timer);window.removeEventListener('online',sync);};
 },[uid]);
 useEffect(()=>{
  if(!uid||!section)return;
  const visit=newId();let day=localDay(),started=Date.now(),last=started,lastInput=started,seconds=0,saved=0,wasActive=foreground();
  const persist=()=>{if(seconds<=saved)return;recordActivity(uid,{id:activityId('active',visit,day),section,kind:'active',item:section,title:SECTION_INFO[section].label+' study',at:started,day,seconds:Math.floor(seconds)},true);saved=seconds;};
  const tick=()=>{
   const now=Date.now(),today=localDay(now);
   if(today!==day){persist();day=today;started=now;seconds=0;saved=0;last=now;}
   const active=foreground()&&now-lastInput<=120000&&!useStore.getState().activeTimer.isRunning;
   if(active&&wasActive)seconds+=Math.min(5,Math.max(0,(now-last)/1000));
   wasActive=active;last=now;
   if(seconds-saved>=15||!active)persist();
  };
  const touch=()=>{lastInput=Date.now();};
  const pause=()=>{tick();persist();};
  const timer=window.setInterval(tick,5000);
  for(const name of interactions)window.addEventListener(name,touch,{passive:true});
  document.addEventListener('visibilitychange',pause);
  window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);
  return ()=>{pause();window.clearInterval(timer);for(const name of interactions)window.removeEventListener(name,touch);document.removeEventListener('visibilitychange',pause);window.removeEventListener('blur',pause);window.removeEventListener('pagehide',pause);};
 },[uid,section,pathname]);
 useEffect(()=>{
  if(!uid)return;
  return useStore.subscribe((next,prev)=>{
   const items:ActivityInput[]=[];
   if(next.studySessions!==prev.studySessions)for(const s of next.studySessions)if(!prev.studySessions.some(p=>p.id===s.id))items.push({id:activityId('focus',s.id),section:'focus',kind:'focus',item:s.id,title:'Focus timer · '+s.category,seconds:s.duration});
   if(next.trackedTasks!==prev.trackedTasks)for(const t of next.trackedTasks)if(t.status==='Completed'&&!prev.trackedTasks.some(p=>p.id===t.id&&p.status==='Completed'))items.push({id:activityId('task',t.id,localDay()),section:'planning',kind:'task',item:t.id,title:'Completed task'});
   if(next.habits!==prev.habits)for(const h of next.habits)if(h.type==='good')for(const day of h.completedDates)if(!prev.habits.find(p=>p.id===h.id)?.completedDates.includes(day))items.push({id:activityId('habit',h.id,day),section:'planning',kind:'habit',item:h.id,title:'Habit completed',day,at:new Date(day+'T12:00:00').getTime()>Date.now()?Date.now():new Date(day+'T12:00:00').getTime()});
   if(next.dsaTopics!==prev.dsaTopics&&next.codingAttempts===prev.codingAttempts)for(const t of next.dsaTopics)if(t.status==='mastered'&&!prev.dsaTopics.some(p=>p.id===t.id&&p.status==='mastered'))items.push({id:activityId('dsa-manual',t.id),section:'dsa',kind:'manual',item:t.id,title:'DSA topic marked mastered'});
   if(next.leetCodeProgress!==prev.leetCodeProgress&&next.codingAttempts===prev.codingAttempts){const a=next.leetCodeProgress,b=prev.leetCodeProgress;if(a.easySolved+a.mediumSolved+a.hardSolved>b.easySolved+b.mediumSolved+b.hardSolved)items.push({section:'dsa',kind:'manual',item:'leetcode',title:'LeetCode progress updated'});}
   if(next.hrAnswers!==prev.hrAnswers)for(const h of next.hrAnswers)if(h.practiced&&!prev.hrAnswers.some(p=>p.questionId===h.questionId&&p.company===h.company&&p.practiced))items.push({id:activityId('hr-practice',h.company,h.questionId),section:'company',kind:'practice',item:h.questionId,title:'HR question marked practised',attempted:1});
   if(items.length)recordActivities(uid,items);
  });
 },[uid]);
 return null;
}
