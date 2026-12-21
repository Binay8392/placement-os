import { activityId, normalizeActivity, type Activity, type ActivityInput } from './activity';
export const ACTIVITY_CHANGED='preptrack:learning-activity-v1';
export const SYNC_CHANGED='preptrack:learning-activity-sync-v1';
const prefix=(uid:string)=>'preptrack-learning-v1:'+encodeURIComponent(uid)+':';
export type SavedActivity={event:Activity;pending:boolean};
const memory=new Map<string,SavedActivity>();
const storageErrors=new Set<string>();
export function deviceSaveFailed(uid:string){return storageErrors.has(uid);}
const validUid=(uid:string|undefined):uid is string=>!!uid&&uid!=='guest'&&uid!=='anonymous_student';
const signal=(name:string)=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(name));};
function load(key:string):SavedActivity|undefined{
 let stored:SavedActivity|undefined;
 try{const raw=JSON.parse(localStorage.getItem(key)||'null');if(raw?.event){const event=normalizeActivity(raw.event);if(event&&event.id===raw.event.id)stored={event,pending:raw.pending===true};}}catch{}
 const cached=memory.get(key);
 return !stored?cached:!cached?stored:cached.event.updatedAt>stored.event.updatedAt?cached:stored;
}
function put(key:string,value:SavedActivity){
 memory.set(key,value);
 try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
export function readSavedActivity(uid:string):SavedActivity[]{
 if(!validUid(uid))return [];
 const start=prefix(uid),keys=new Set<string>();
 try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(start))keys.add(k);}}catch{}
 for(const key of memory.keys())if(key.startsWith(start))keys.add(key);
 return [...keys].flatMap(key=>{const value=load(key);return value&&key===start+value.event.id?[value]:[];});
}
export function recordActivities(uid:string|undefined,items:ActivityInput[],replace=false){
 if(!validUid(uid))return;
 let changed=false;
 for(const item of items){
  const event=normalizeActivity(item);
  if(!event)continue;
  const key=prefix(uid)+event.id,old=load(key);
  if(old&&!replace)continue;
  if(old&&replace&&event.kind==='active'&&event.seconds<=old.event.seconds)continue;
  if(!put(key,{event,pending:true}))storageErrors.add(uid);changed=true;
 }
 if(changed)signal(ACTIVITY_CHANGED);
}
export function recordActivity(uid:string|undefined,item:ActivityInput,replace=false){recordActivities(uid,[item],replace);}
export function markActivitySynced(uid:string,events:Activity[]){
 for(const event of events){
  const key=prefix(uid)+event.id,old=load(key);
  if(old&&old.event.updatedAt===event.updatedAt&&old.event.seconds===event.seconds)put(key,{event:old.event,pending:false});
 }
 signal(ACTIVITY_CHANGED);
}
export function readMarker(uid:string|undefined,section:Activity['section'],item:string,title:string,day:string){
 recordActivity(uid,{id:activityId('read',section,item,day),section,kind:'read',item,title,day});
}
export function signalSyncChanged(){signal(SYNC_CHANGED);}
