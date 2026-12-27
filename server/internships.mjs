import { createHash, createHmac, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { verifyFirebase } from './githubSync.mjs';
const derive=promisify(scrypt);
export const OWNER='binayparamanik3@gmail.com';
const OWNER_UID='pt-internship-owner';
const COOKIE='__Host-pt-intern-admin';
const TTL=30*60;
const MAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLE={
 frontend:['Frontend Developer Intern','Both teams'],backend:['Backend Developer Intern','Both teams'],
 fullstack:['Full Stack Developer Intern','WebMitraa'],'ai-ml':['AI / ML Intern','PrepTrackOS'],
 'ui-ux':['UI/UX Design Intern','Both teams'],qa:['QA & Product Testing Intern','Both teams'],
 content:['Technical Content Intern','PrepTrackOS'],growth:['Community & Growth Intern','Both teams'],
 cloud:['Cloud & DevOps Intern','Both teams']
};
const NEXT={submitted:['under_review','rejected'],under_review:['shortlisted','rejected'],shortlisted:['selected','rejected'],selected:['active','rejected'],active:['completed','withdrawn'],completed:[],rejected:[],withdrawn:[]};
const KINDS=['offer','completion','certificate'];
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const today=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
const hash=v=>createHash('sha256').update(v).digest('hex');
const b64=v=>Buffer.from(v).toString('base64url');
const fail=(status,message)=>{const e=new Error(message);e.status=status;throw e};
const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers}});
function text(v,max,required=false){if(typeof v!=='string')fail(400,'Invalid text field.');const s=v.trim();if(s.length>max||required&&!s)fail(400,'Check the required fields and text lengths.');return s}
function date(v){if(v==='')return '';if(typeof v!=='string'||!DAY.test(v)||Number.isNaN(Date.parse(v+'T00:00:00Z'))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)fail(400,'Enter a valid date.');return v}
function validID(id){if(typeof id!=='string'||!/^([a-f0-9]{64})\/[a-z-]+$/.test(id)||!Object.hasOwn(ROLE,id.split('/')[1]))fail(400,'Invalid application reference.');return id}
const keyFor=id=>'records/'+validID(id)+'.json';
const validHash=v=>/^[a-f0-9]{48}:[a-f0-9]{128}$/.test(v||'');
function cfg(env){return /^[a-f0-9]{96}$/.test(env.PT_INTERNSHIP_SESSION_KEY||'')&&validHash(env.PT_INTERNSHIP_PASSPHRASE_HASH)&&validHash(env.PT_INTERNSHIP_OWNER_PASSWORD_HASH)}
const sessionCookie=(value,age)=>COOKIE+'='+value+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Strict';
function equal(a,b){const A=Buffer.from(a),B=Buffer.from(b);return A.length===B.length&&timingSafeEqual(A,B)}
const sign=(p,env)=>createHmac('sha256',env.PT_INTERNSHIP_SESSION_KEY).update(p).digest('base64url');
function makeGrant(identity,env){const p=b64(JSON.stringify({uid:identity.uid,email:identity.email,authTime:identity.authTime,owner:identity.ownerSession===true,exp:Date.now()+TTL*1000}));return p+'.'+sign(p,env)}
function readGrant(req,env){try{if(!cfg(env))return null;const raw=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);if(!raw||raw.length>2048)return null;const [p,m,...extra]=raw.split('.');if(extra.length||!p||!m||!equal(sign(p,env),m))return null;const g=JSON.parse(Buffer.from(p,'base64url'));return g.exp>Date.now()?g:null}catch{return null}}
function ownerIdentity(req,env){const g=readGrant(req,env);return g?.owner===true&&g.uid===OWNER_UID&&g.email===OWNER?{uid:OWNER_UID,email:OWNER,authTime:g.authTime,ownerSession:true}:null}
function unlocked(req,i,env){const g=readGrant(req,env);return !!g&&g.uid===i.uid&&g.email===i.email&&g.authTime===i.authTime&&g.owner===(i.ownerSession===true)}
async function passwordMatches(value,encoded){if(typeof value!=='string'||!value||value.length>256)return false;const [salt,digest]=encoded.split(':');return timingSafeEqual(await derive(value,salt,64),Buffer.from(digest,'hex'))}
export async function identity(req){let uid;try{uid=await verifyFirebase(req)}catch(e){if(e?.status===403)fail(403,'Verify your PrepTrackOS account email first.');throw e}const claims=JSON.parse(Buffer.from(req.headers.get('authorization').slice(7).split('.')[1],'base64url'));if(claims.email_verified!==true||typeof claims.email!=='string'||!MAIL.test(claims.email))fail(403,'Verify your PrepTrackOS account email first.');return {uid,email:claims.email.toLowerCase(),authTime:claims.auth_time}}
async function team(store){return (await store.read('access/team.json'))?.data?.emails||[]}
async function access(store,i,req,env){const owner=i.ownerSession===true;const admin=owner||(i.email!==OWNER&&(await team(store)).includes(i.email));return {owner,admin,unlocked:admin&&cfg(env)&&unlocked(req,i,env)}}
function needAdmin(a,owner=false){if(!a.admin||!a.unlocked||(owner&&!a.owner))fail(403,owner?'Only the unlocked owner can approve this action.':'Unlock the authorized internship workspace first.')}
async function clearAttempts(store,i){const key='access/attempts/'+hash(i.uid)+'.json';const current=await store.read(key);if(current){try{await store.write(key,{count:0,until:0},current.etag)}catch(e){if(e.status!==409)throw e}}}
async function reserve(store,i,max=5){
 const path='access/attempts/'+hash(i.uid)+'.json';
 for(let n=0;n<4;n++){const old=await store.read(path);const now=Date.now();let row=old?.data;if(!row||row.until<=now)row={count:0,until:now+15*60000};if(row.count>=max)fail(429,'Too many unlock attempts. Try again in 15 minutes.');try{await store.write(path,{count:row.count+1,until:row.until},old?.etag);return}catch(e){if(e.status!==409)throw e}}
 fail(429,'Please wait before retrying.');
}
const version=()=>randomUUID();
const stamp=()=>new Date().toISOString();
function applicantView(r){return {id:r.id,name:r.name,email:r.email,role:r.role,title:r.title,team:r.team,status:r.status,progress:r.progress,mentor:r.mentor,startDate:r.startDate,endDate:r.endDate,publicNote:r.publicNote,createdAt:r.createdAt,updatedAt:r.updatedAt,history:r.history.map(h=>({status:h.status,at:h.at})),documents:Object.fromEntries(Object.entries(r.documents).filter(([,d])=>d.state==='issued').map(([k,d])=>[k,{state:d.state,id:d.id,issuedAt:d.issuedAt}]))}}
function application(b,i){if(!Object.hasOwn(ROLE,b.role)||b.consent!==true)fail(400,'Choose a valid role and agree to share your application.');const name=text(b.name,100,true),education=text(b.education,150,true),availability=text(b.availability,50,true),motivation=text(b.motivation,600,true),portfolio=text(b.portfolio||'',220);if(motivation.length<20)fail(400,'Write at least 20 characters about your motivation.');if(portfolio){try{if(!['https:','http:'].includes(new URL(portfolio).protocol))throw Error()}catch{fail(400,'Use a valid portfolio URL.')}}const [title,team]=ROLE[b.role];const id=hash(i.uid)+'/'+b.role;const at=stamp();return {id,uid:i.uid,name,email:i.email,role:b.role,title,team,education,availability,motivation,portfolio,status:'submitted',progress:0,mentor:'',startDate:'',endDate:'',publicNote:'',internalNote:'',documents:{},history:[{status:'submitted',at}],createdAt:at,updatedAt:at,version:version()}}
function updateRecord(r,b,i){
 const status=b.status;if(!Object.hasOwn(NEXT,status)||status!==r.status&&!NEXT[r.status].includes(status))fail(400,'That stage change is not allowed.');
 const progress=Number(b.progress);if(!Number.isInteger(progress)||progress<0||progress>100)fail(400,'Progress must be between 0 and 100.');
 const startDate=date(b.startDate||''),endDate=date(b.endDate||'');if(startDate&&endDate&&endDate<startDate)fail(400,'End date cannot precede start date.');
 if(status==='active'&&(!startDate||!endDate||r.documents.offer?.state!=='issued'))fail(400,'Set internship dates and release the offer first.');
 if(status==='completed'&&(progress!==100||!startDate||!endDate||endDate>today()))fail(400,'Completion requires 100% progress and a completed internship date range.');
 if(['active','completed'].includes(r.status)&&(startDate!==r.startDate||endDate!==r.endDate))fail(400,'Internship dates cannot be changed after activation.');
 const at=stamp();
 return {...r,status,progress,mentor:text(b.mentor||'',100),startDate,endDate,publicNote:text(b.publicNote||'',600),internalNote:text(b.internalNote||'',1000),updatedAt:at,version:version(),history:status===r.status?r.history:[...r.history,{status,at,by:i.email}]}
}
function saveDraft(r,b,i){
 const kind=b.kind;if(!KINDS.includes(kind))fail(400,'Invalid document type.');
 if(r.documents[kind]?.state==='issued')fail(409,'An approved document cannot be overwritten.');
 if(kind==='offer'&&!['selected','active','completed'].includes(r.status))fail(400,'Select this candidate before creating an offer.');
 if(kind!=='offer'&&r.status!=='completed')fail(400,'Mark the internship completed before creating this document.');
 if(!r.startDate||!r.endDate)fail(400,'Set the internship start and end dates first.');
 const signatory=text(b.signatory,100,true),designation=text(b.designation,100,true),details=text(b.details,1500,true),mode=text(b.mode||'',80);
 const organization=text(b.organization,30,true);if(!['PrepTrackOS','WebMitraa'].includes(organization)||(r.team!=='Both teams'&&r.team!==organization))fail(400,'Select the correct issuing organization.');
 const draft={state:'draft',kind,id:randomUUID(),candidate:r.name,title:r.title,organization,startDate:r.startDate,endDate:r.endDate,mentor:r.mentor,signatory,designation,details,mode,createdAt:stamp(),createdBy:i.email};
 return {...r,documents:{...r.documents,[kind]:draft},updatedAt:stamp(),version:version()}
}
function release(r,b,i){
 const kind=b.kind;if(!KINDS.includes(kind))fail(400,'Invalid document type.');const d=r.documents[kind];if(d?.state!=='draft')fail(409,'Prepare a draft before approving.');
 if(kind==='offer'&&!['selected','active','completed'].includes(r.status)||kind!=='offer'&&r.status!=='completed')fail(400,'The current internship stage does not allow this document.');
 if(d.startDate!==r.startDate||d.endDate!==r.endDate||d.mentor!==r.mentor)fail(409,'Internship details changed. Save an updated draft before approval.');
 const issued={...d,state:'issued',issuedAt:stamp(),approvedBy:i.email};return {...r,documents:{...r.documents,[kind]:issued},updatedAt:stamp(),version:version()}
}
async function readList(store,prefix,cursor,view){
 const page=await store.scan(prefix,cursor);const keys=page.keys.filter(k=>k.startsWith(prefix));const result=[];for(let n=0;n<keys.length;n+=8){const group=await Promise.all(keys.slice(n,n+8).map(k=>store.read(k)));for(const item of group)if(item){const value=view(item.data);if(value)result.push(value)}}
 result.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));return {records:result,cursor:page.cursor}
}
async function pdf(document){
 const { jsPDF }=await import('jspdf');const out=new jsPDF({unit:'mm',format:'a4'});
 const names={offer:'Internship Offer Letter',completion:'Internship Completion Letter',certificate:'Certificate of Internship Completion'};
 const clean=v=>String(v||'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
 const d=document;let y=20;out.setFillColor(15,23,42);out.rect(0,0,210,12,'F');out.setTextColor(33,46,77);out.setFontSize(19);out.setFont('helvetica','bold');out.text(clean(d.organization),18,y);y+=12;out.setFontSize(22);out.text(names[d.kind],18,y,{maxWidth:174});y+=16;out.setDrawColor(105,82,204);out.line(18,y,192,y);y+=10;
 function line(s,size=11,bold=false){out.setFont('helvetica',bold?'bold':'normal');out.setFontSize(size);const lines=out.splitTextToSize(clean(s),174);for(const l of lines){if(y>265){out.addPage();y=20}out.text(l,18,y);y+=6}y+=3}
 line('Issued: '+d.issuedAt.slice(0,10)+'  |  Document ID: '+d.id,9);line(d.candidate,17,true);line(d.kind==='offer'?'Internship offer for '+d.title:'Internship completed as '+d.title,12,true);line('Period: '+d.startDate+' to '+d.endDate);if(d.mode)line('Work mode: '+d.mode);if(d.mentor)line('Mentor: '+d.mentor);line(d.details);y+=5;line(d.signatory,12,true);line(d.designation+' | '+d.organization,10);line('Electronically issued after approval in the PrepTrackOS internship portal. No handwritten signature is represented.',9);
 return new Uint8Array(out.output('arraybuffer'))
}
export function createHandler({store,authenticate=identity,env=process.env,pdfRenderer=pdf}){
 return async req=>{try{
  const url=new URL(req.url);const action=url.searchParams.get('action')||'mine';
  let b;
  if(req.method!=='GET'){
   if(!['POST','DELETE'].includes(req.method))fail(405,'Method not allowed.');
   if(req.headers.get('origin')!==url.origin)fail(403,'Request origin not allowed.');
   if(req.method==='DELETE')return reply({unlocked:false},200,{'Set-Cookie':sessionCookie('',0)});
   if(!req.headers.get('content-type')?.startsWith('application/json'))fail(415,'JSON required.');
   const raw=await req.text();if(raw.length>12000)fail(413,'Request is too large.');try{b=JSON.parse(raw)}catch{fail(400,'Invalid request.')}if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'Invalid request.');
   if(b.action==='owner-login'){
    if(!cfg(env))fail(503,'Administrator access is not configured.');
    const ip=(req.headers.get('x-vercel-forwarded-for')||'unknown').slice(0,120);
    const attempt={uid:'owner-login:'+ip};await reserve(store,attempt);await reserve(store,{uid:'owner-login-global'},60);
    const [accountOk,phraseOk]=await Promise.all([passwordMatches(b.password,env.PT_INTERNSHIP_OWNER_PASSWORD_HASH),passwordMatches(b.passphrase,env.PT_INTERNSHIP_PASSPHRASE_HASH)]);
    if(typeof b.email!=='string'||b.email.trim().toLowerCase()!==OWNER||!accountOk||!phraseOk)fail(403,'Incorrect owner credentials.');
    await clearAttempts(store,attempt);await clearAttempts(store,{uid:'owner-login-global'});
    const owner={uid:OWNER_UID,email:OWNER,authTime:Date.now(),ownerSession:true};
    return reply({owner:true,admin:true,unlocked:true,configured:true},200,{'Set-Cookie':sessionCookie(makeGrant(owner,env),TTL)})
   }
  }
  const administrative=req.method==='GET'?action!=='mine'&&(action!=='document'||url.searchParams.get('admin')==='1'):b.action!=='apply';
  const owner=administrative?ownerIdentity(req,env):null;
  if(req.method==='GET'&&action==='access'&&!owner&&!req.headers.get('authorization'))return reply({owner:false,admin:false,unlocked:false,configured:cfg(env)});
  const i=owner||await authenticate(req);
  if(req.method==='GET'){
   if(action==='mine')return reply(await readList(store,'records/'+hash(i.uid)+'/',url.searchParams.get('cursor'),r=>r.uid===i.uid?applicantView(r):null));
   if(action==='access'){const a=await access(store,i,req,env);return reply({...a,configured:cfg(env)})}
   if(action==='document'){
    const id=validID(url.searchParams.get('id'));const kind=url.searchParams.get('kind');if(!KINDS.includes(kind))fail(400,'Invalid document type.');
    const r=(await store.read(keyFor(id)))?.data;if(!r)fail(404,'Application not found.');
    if(r.uid!==i.uid)needAdmin(await access(store,i,req,env));
    const d=r.documents[kind];if(d?.state!=='issued')fail(404,'This document has not been approved.');
    const bytes=await pdfRenderer(d);return new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+kind+'-'+d.id+'.pdf"','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}});
   }
   const a=await access(store,i,req,env);needAdmin(a);
   if(action==='list')return reply(await readList(store,'records/',url.searchParams.get('cursor'),r=>r));
   if(action==='team'){needAdmin(a,true);return reply({emails:await team(store)})}
   fail(404,'Unknown operation.');
  }
  if(b.action==='apply'){
   const record=application(b,i);const path=keyFor(record.id);if(await store.read(path))fail(409,'You already applied for that role. Check My internships.');
   await store.write(path,record);return reply({record:applicantView(record)},201)
  }
  const a=await access(store,i,req,env);
  if(b.action==='unlock'){
   if(!a.admin||a.owner)fail(403,'This account is not an authorized teammate account.');
   if(!cfg(env))fail(503,'Administrator access is not configured.');
   if(typeof b.passphrase!=='string'||!b.passphrase||b.passphrase.length>256)fail(400,'Enter the admin passphrase.');
   await reserve(store,i);if(!await passwordMatches(b.passphrase,env.PT_INTERNSHIP_PASSPHRASE_HASH))fail(403,'Incorrect admin passphrase.');
   await clearAttempts(store,i);
   return reply({owner:a.owner,admin:true,unlocked:true,configured:true},200,{'Set-Cookie':sessionCookie(makeGrant(i,env),TTL)})
  }
  needAdmin(a);
  if(b.action==='team'){
   needAdmin(a,true);const email=text(b.email,160,true).toLowerCase();if(!MAIL.test(email)||email===OWNER)fail(400,'Enter a teammate’s separate account email.');
   const old=await store.read('access/team.json');const entries=new Set(old?.data.emails||[]);if(b.remove===true)entries.delete(email);else entries.add(email);if(entries.size>15)fail(400,'Maximum 15 teammates.');const emails=[...entries].sort();await store.write('access/team.json',{emails},old?.etag);return reply({emails})
  }
  const id=validID(b.id),path=keyFor(id),old=await store.read(path);if(!old)fail(404,'Application not found.');const r=old.data;if(b.version!==r.version)fail(409,'This record changed. Refresh before editing.');
  let updated;if(b.action==='update')updated=updateRecord(r,b,i);else if(b.action==='draft')updated=saveDraft(r,b,i);else if(b.action==='release'){needAdmin(a,true);updated=release(r,b,i)}else fail(400,'Unknown operation.');
  await store.write(path,updated,old.etag);return reply({record:updated})
 }catch(e){const status=Number.isInteger(e?.status)&&e.status>=400&&e.status<=599?e.status:503;return reply({error:status===503?'Internship service is temporarily unavailable. Please try again.':e.message},status)}}
}
