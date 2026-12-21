import { useEffect,useState } from 'react';
import { collection,doc,limit,onSnapshot,orderBy,query,writeBatch } from 'firebase/firestore';
import { auth,firestore } from '@/lib/firebase';
import { mergeActivities,normalizeActivity,type Activity } from './activity';
import { ACTIVITY_CHANGED,SYNC_CHANGED,deviceSaveFailed,markActivitySynced,readSavedActivity,signalSyncChanged } from './activityStore';

const col=(uid:string)=>collection(firestore,'users',uid,'learningActivity');
const working=new Set<string>();
const errors=new Map<string,string>();
export async function flushActivity(uid:string){
 if(!uid||auth.currentUser?.uid!==uid||working.has(uid)||!navigator.onLine)return;
 const pending=readSavedActivity(uid).filter(r=>r.pending).slice(0,75).map(r=>r.event);
 if(!pending.length)return;
 working.add(uid);signalSyncChanged();
 try{
  const batch=writeBatch(firestore);
  for(const event of pending)batch.set(doc(col(uid),event.id),event);
  await batch.commit();
  markActivitySynced(uid,pending);errors.delete(uid);
 }catch{errors.set(uid,'Cloud sync unavailable');}
 finally{working.delete(uid);signalSyncChanged();}
}
export function useAnalyticsData(uid:string){
 const [state,setState]=useState<{uid:string;rows:Activity[];pending:number;syncing:boolean;error:string}>({uid:'',rows:[],pending:0,syncing:false,error:''});
 const [remote,setRemote]=useState<{uid:string;rows:Activity[];confirmed:boolean;error:boolean}>({uid:'',rows:[],confirmed:false,error:false});
 useEffect(()=>{
  if(!uid)return;
  const update=()=>{const saved=readSavedActivity(uid);setState({uid,rows:saved.map(x=>x.event),pending:saved.filter(x=>x.pending).length,syncing:working.has(uid),error:errors.get(uid)||''});};
  update();void flushActivity(uid);
  for(const event of [ACTIVITY_CHANGED,SYNC_CHANGED,'storage','online','offline'])window.addEventListener(event,update);
  const unsubscribe=onSnapshot(query(col(uid),orderBy('updatedAt','desc'),limit(3000)),{includeMetadataChanges:true},snap=>{
   const rows=snap.docs.flatMap(d=>{const event=normalizeActivity(d.data() as Activity);return event&&event.id===d.id?[event]:[];});
   setRemote({uid,rows,confirmed:!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites,error:false});
  },()=>setRemote(prev=>({uid,rows:prev.uid===uid?prev.rows:[],confirmed:false,error:true})));
  return ()=>{unsubscribe();for(const event of [ACTIVITY_CHANGED,SYNC_CHANGED,'storage','online','offline'])window.removeEventListener(event,update);};
 },[uid]);
 const local=state.uid===uid?state:{rows:[],pending:0,syncing:false,error:''};
 const cloud=remote.uid===uid?remote:{rows:[],confirmed:false,error:false};
 const syncLabel=deviceSaveFailed(uid)&&local.pending?'Browser storage unavailable · keep this tab open':local.error||cloud.error?'Saved on this device · cloud unavailable':!navigator.onLine?'Offline · saved on this device':local.pending?'Saved on this device · '+local.pending+' pending':cloud.confirmed?'Cloud synced':'Connecting to cloud';
 return {rows:mergeActivities(local.rows,cloud.rows),pending:local.pending,syncLabel,syncing:local.syncing,confirmed:cloud.confirmed&&!local.pending&&!local.error&&!cloud.error};
}
