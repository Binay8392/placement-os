import { createCipheriv, createDecipheriv, createHash, randomBytes, createVerify, timingSafeEqual } from 'node:crypto';

export const ORIGIN = 'https://www.preptrackos.online';
const CALLBACK = ORIGIN + '/api/github-sync';
const STATE = '__Host-pt-gh-state', SESSION = '__Host-pt-gh-session';
const PROJECT = 'prep-track-os';
export class SyncError extends Error { constructor(status,message){super(message);this.status=status;} }
// Preserve the upstream status for recovery, without exposing the upstream response or token.
export class GitHubRequestError extends SyncError {
  constructor(status,body){
    super(status===401?401:status===403||status===404?403:status===409||status===422?409:502,
      status===401?'Your GitHub authorization expired or was revoked. Reconnect GitHub.':
      status===403||status===404?'GitHub denied repository access. Check app permissions, branch rules or rate limits.':
      status===409||status===422?'GitHub could not update this branch. Retry if it changed, or check repository branch rules.':
      'GitHub returned an error. Please try again.');
    this.upstreamStatus=status;
    this.emptyRepository=status===409&&typeof body?.message==='string'&&/^(?:git )?repository is empty\.?$/i.test(body.message.trim());
  }
}
const fail=(status,message)=>{throw new SyncError(status,message);};
const now=()=>Math.floor(Date.now()/1000);
const b64=v=>Buffer.from(v).toString('base64url');
const json64=v=>JSON.parse(Buffer.from(v,'base64url').toString('utf8'));
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export function settings(env=process.env){
  const {GITHUB_SYNC_CLIENT_ID:id,GITHUB_SYNC_CLIENT_SECRET:secret,GITHUB_SYNC_SESSION_SECRET:sessionSecret,GITHUB_SYNC_APP_SLUG:slug}=env;
  if(!id||!secret||!sessionSecret||sessionSecret.length<64||!slug||!/^[a-z0-9-]+$/.test(slug))return null;
  return {id,secret,key:createHash('sha256').update(sessionSecret).digest(),slug};
}
export function seal(payload,key,purpose){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(purpose));
  const data=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final()]);
  return [b64(iv),b64(cipher.getAuthTag()),b64(data)].join('.');
}
export function unseal(value,key,purpose){
  try{
    if(typeof value!=='string'||value.length>3500)return null;
    const [i,t,d,...extra]=value.split('.');if(extra.length||!i||!t||!d)return null;
    const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(i,'base64url'));
    decipher.setAAD(Buffer.from(purpose));decipher.setAuthTag(Buffer.from(t,'base64url'));
    const obj=JSON.parse(Buffer.concat([decipher.update(Buffer.from(d,'base64url')),decipher.final()]).toString());
    return Number.isFinite(obj.exp)&&obj.exp>now()?obj:null;
  }catch{return null;}
}
const cookie=(name,value,maxAge)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+maxAge;
function cookieValue(req,name){return (req.headers.get('cookie')||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(name+'='))?.slice(name.length+1);}
function reply(value,status=200,cookies=[]){
  const h=new Headers({...headers,'Content-Type':'application/json'});
  for(const c of cookies)h.append('Set-Cookie',c);
  return new Response(JSON.stringify(value),{status,headers:h});
}
function redirect(path,cookies=[]){
  const h=new Headers({...headers,Location:ORIGIN+path});for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:303,headers:h});
}
async function fetchJSON(url,opts={},timeout=15000){
  const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(timeout)});
  let body;try{body=await r.json();}catch{throw new SyncError(502,'An external service returned an invalid response.');}
  return {ok:r.ok,status:r.status,body};
}
let certs=null, certExpiry=0;
// Verify the Firebase-issued ID token with Google's published signing certificates.
export async function verifyFirebase(req){
  const auth=req.headers.get('authorization')||'';
  if(!auth.startsWith('Bearer ')||auth.length>10000)fail(401,'Sign in to PrepTrackOS first.');
  const token=auth.slice(7),parts=token.split('.');
  if(parts.length!==3)fail(401,'Invalid PrepTrack session.');
  let header,claims;try{header=json64(parts[0]);claims=json64(parts[1]);}catch{fail(401,'Invalid PrepTrack session.');}
  if(header?.alg!=='RS256'||typeof header.kid!=='string'||!claims||claims.aud!==PROJECT||claims.iss!=='https://securetoken.google.com/'+PROJECT||
    !Number.isFinite(claims.exp)||claims.exp<=now()||!Number.isFinite(claims.iat)||claims.iat>now()+30||
    !Number.isFinite(claims.auth_time)||claims.auth_time>now()+30||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>128||
    claims.firebase?.sign_in_provider==='anonymous')fail(401,'Invalid or expired PrepTrack session.');
  if(!certs||certExpiry<=now()){
    const response=await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',{redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)fail(503,'Could not verify your PrepTrack account. Try again.');
    certs=await response.json();const age=Number((response.headers.get('cache-control')||'').match(/max-age=(\d+)/)?.[1]||300);
    certExpiry=now()+Math.min(age,3600);
  }
  const cert=Object.hasOwn(certs,header.kid)?certs[header.kid]:null;
  if(!cert||!createVerify('RSA-SHA256').update(parts[0]+'.'+parts[1]).verify(cert,Buffer.from(parts[2],'base64url')))fail(401,'Invalid PrepTrack session.');
  if(claims.firebase?.sign_in_provider==='password'&&claims.email_verified!==true)fail(403,'Verify your email before connecting GitHub.');
  return claims.sub;
}
export async function github(token,path,method='GET',body){
  const result=await fetchJSON('https://api.github.com'+path,{method,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'PrepTrackOS-Sync','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(result.ok)return result.body;
  throw new GitHubRequestError(result.status,result.body);
}
async function repositories(session,gh=github){
  const result=[];let installationId;
  for(let page=1;page<=5;page++){
    const data=await gh(session.token,'/user/installations?per_page=100&page='+page);
    const installations=data.installations||[];
    const found=installations.find(i=>i.account?.id===session.githubId&&i.account?.type==='User'&&!i.suspended_at);
    if(found){installationId=found.id;break;}
    if(installations.length<100)break;
  }
  if(!installationId)return result;
  for(let page=1;page<=10;page++){
    const data=await gh(session.token,'/user/installations/'+installationId+'/repositories?per_page=100&page='+page);
    const repos=data.repositories||[];
    for(const repo of repos){
      if(repo.owner?.id===session.githubId&&!repo.archived&&!repo.disabled&&repo.permissions?.push!==false){
        result.push({id:repo.id,fullName:repo.full_name,private:!!repo.private,branch:repo.default_branch||'main',url:'https://github.com/'+repo.full_name});
      }
    }
    if(repos.length<100)break;
  }
  return result.sort((a,b)=>Number(b.private)-Number(a.private)||a.fullName.localeCompare(b.fullName));
}
const PATH=/^preptrack-sync\/(?:README\.md|progress\.json|(?:SQL|War-Room|Coding-Lab)\/[a-z0-9_-]{1,100}\/(?:question\.md|(?:solution|submitted)\.(?:sql|js|ts|py|cpp|c|java)))$/;
export function validateFiles(files){
  if(!Array.isArray(files)||files.length<3||files.length>1500)fail(400,'Select at least one practice item (maximum 1,500 files).');
  const seen=new Set();let size=0;
  for(const file of files){
    if(!file||typeof file.path!=='string'||!PATH.test(file.path)||typeof file.content!=='string'||seen.has(file.path))fail(400,'Invalid export file path or duplicate file.');
    seen.add(file.path);size+=Buffer.byteLength(file.content,'utf8');
    if(Buffer.byteLength(file.content,'utf8')>250000||size>2500000)fail(413,'This export is too large. Choose fewer items or download the ZIP.');
  }
  return files;
}
const isMissingRef=err=>err instanceof GitHubRequestError&&[404,409,422].includes(err.upstreamStatus);

async function ensureBranch(session,root,ref,files,gh){
  const refPath=root+'/git/ref/'+ref;
  try { return {obj:await gh(session.token,refPath),initialized:false}; }
  catch(error){
    if(!isMissingRef(error))throw error;
    // A missing default branch is not sufficient proof of an empty repository.
    // Verify the absence of branches before creating the first commit.
    let branches;
    try { branches=await gh(session.token,root+'/branches?per_page=1'); }
    catch(branchError){
      if(!(branchError instanceof GitHubRequestError&&branchError.emptyRepository))throw branchError;
      branches=[];
    }
    if(!Array.isArray(branches))throw error;
    if(branches.length){
      // Another client may have initialized the repo between the two reads.
      try{return {obj:await gh(session.token,refPath),initialized:false};}
      catch(retryError){
        if(!isMissingRef(retryError))throw retryError;
        fail(409,'The default branch is missing but the repository has other branches. Choose an existing default branch in GitHub repository settings, then retry.');
      }
    }
    const seed=files.find(f=>f.path==='preptrack-sync/README.md')||files[0];
    // Contents API creates the first branch/commit. No sha is supplied so
    // this operation cannot replace an existing file. The default branch is used.
    let initialized=false;
    const path=root+'/contents/'+seed.path.split('/').map(encodeURIComponent).join('/');
    try{
      await gh(session.token,path,'PUT',{message:'Initialize PrepTrackOS practice portfolio',content:Buffer.from(seed.content,'utf8').toString('base64')});
      initialized=true;
    }catch(seedError){
      if(!isMissingRef(seedError))throw seedError;
      // A simultaneous initialization may have won. Continue only if
      // GitHub now provides the expected branch; otherwise leave it alone.
      try{return {obj:await gh(session.token,refPath),initialized:false};}
      catch(retryError){
        if(!isMissingRef(retryError))throw retryError;
        fail(409,'GitHub could not initialize this repository. Retry shortly, or check repository branch rules.');
      }
    }
    // Give GitHub a short window to expose the newly created branch.
    for(let attempt=0;attempt<3;attempt++){
      if(attempt) await new Promise(resolve=>setTimeout(resolve,attempt*250));
      try{return {obj:await gh(session.token,refPath),initialized};}
      catch(retryError){if(!isMissingRef(retryError))throw retryError;}
    }
    fail(409,'The first portfolio file was created, but GitHub has not exposed the branch yet. Retry sync to finish uploading.');
  }
}
export async function pushFiles(session,repoId,files,allowPublic,gh=github){
  validateFiles(files);
  const available=await repositories(session,gh);
  const repo=available.find(r=>r.id===repoId);
  if(!repo)fail(403,'Choose a repository you own and have authorized.');
  const root='/repos/'+repo.fullName.split('/').map(encodeURIComponent).join('/');
  const current=await gh(session.token,root);
  if(current.owner?.id!==session.githubId||current.id!==repo.id||current.archived||current.disabled)fail(403,'Repository access changed.');
  if(!current.private&&allowPublic!==true)fail(400,'Confirm that these files can be published in a public repository.');
  const ref='heads/'+(current.default_branch||repo.branch).split('/').map(encodeURIComponent).join('/');
  const {obj,initialized}=await ensureBranch(session,root,ref,files,gh);
  const commit=await gh(session.token,root+'/git/commits/'+obj.object.sha);
  const tree=await gh(session.token,root+'/git/trees','POST',{base_tree:commit.tree.sha,tree:files.map(f=>({path:f.path,mode:'100644',type:'blob',content:f.content}))});
  if(tree.sha===commit.tree.sha)return {unchanged:!initialized,initialized,files:files.length,url:repo.url};
  const created=await gh(session.token,root+'/git/commits','POST',{message:'Sync PrepTrackOS practice portfolio',tree:tree.sha,parents:[obj.object.sha]});
  await gh(session.token,root+'/git/refs/'+ref,'PATCH',{sha:created.sha,force:false});
  return {unchanged:false,initialized,files:files.length,commit:created.sha,url:repo.url+'/commit/'+created.sha};
}
function equal(a,b){return typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));}
async function callback(req,url,cfg){
  const clear=cookie(STATE,'',0);
  try{
    if(!cfg||url.searchParams.has('error'))throw Error('denied');
    const state=unseal(cookieValue(req,STATE),cfg.key,STATE);
    const code=url.searchParams.get('code');
    if(!state||!code||!equal(state.state,url.searchParams.get('state')))throw Error('invalid state');
    const result=await fetchJSON('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:cfg.id,client_secret:cfg.secret,code,redirect_uri:CALLBACK,code_verifier:state.verifier})});
    const token=result.body?.access_token,ttl=Math.min(Number(result.body?.expires_in),28800);
    if(!result.ok||typeof token!=='string'||!token.startsWith('ghu_')||!Number.isFinite(ttl)||ttl<=0)throw Error('authorization failed');
    const profile=await github(token,'/user');
    if(!Number.isInteger(profile.id)||typeof profile.login!=='string')throw Error('invalid profile');
    const session=seal({uid:state.uid,githubId:profile.id,login:profile.login,token,exp:now()+ttl},cfg.key,SESSION);
    return redirect('/github-sync?connection=success',[clear,cookie(SESSION,session,ttl)]);
  }catch{return redirect('/github-sync?connection=failed',[clear]);}
}
export async function GET(req){
  const u=new URL(req.url),cfg=settings();
  if(u.searchParams.has('code')||u.searchParams.has('state')||u.searchParams.has('error'))return callback(req,u,cfg);
  return reply({configured:!!cfg});
}
export async function POST(req){
  try{
    if(req.headers.get('origin')!==ORIGIN)fail(403,'Use the official PrepTrackOS website.');
    const cfg=settings();
    if(!cfg)fail(503,'GitHub connection is awaiting one-time administrator configuration. ZIP export is available.');
    const uid=await verifyFirebase(req);
    const action=new URL(req.url).searchParams.get('action');
    if(action==='connect'){
      const state=b64(randomBytes(32)),verifier=b64(randomBytes(32));
      const url=new URL('https://github.com/login/oauth/authorize');
      url.search=new URLSearchParams({client_id:cfg.id,redirect_uri:CALLBACK,state,code_challenge:b64(createHash('sha256').update(verifier).digest()),code_challenge_method:'S256'}).toString();
      return reply({url:url.toString()},200,[cookie(STATE,seal({uid,state,verifier,exp:now()+600},cfg.key,STATE),600)]);
    }
    const session=unseal(cookieValue(req,SESSION),cfg.key,SESSION);
    if(action==='disconnect')return reply({connected:false},200,[cookie(SESSION,'',0),cookie(STATE,'',0)]);
    if(!session||session.uid!==uid){
      if(action==='status')return reply({connected:false},200,[cookie(SESSION,'',0)]);
      fail(401,'Connect your own GitHub account first.');
    }
    if(action==='status'){
      const repos=await repositories(session);
      return reply({connected:true,login:session.login,repositories:repos,installUrl:'https://github.com/apps/'+cfg.slug+'/installations/new'});
    }
    if(action==='sync'){
      const length=Number(req.headers.get('content-length')||0);if(length>4000000)fail(413,'Export is too large.');
      const raw=await req.text();if(Buffer.byteLength(raw)>4000000)fail(413,'Export is too large.');
      let data;try{data=JSON.parse(raw);}catch{fail(400,'Invalid export body.');}
      if(!Number.isSafeInteger(data?.repoId))fail(400,'Choose a repository first.');
      return reply(await pushFiles(session,data.repoId,data.files,data.allowPublic));
    }
    fail(400,'Unknown GitHub sync action.');
  }catch(err){
    if(err instanceof SyncError)return reply({error:err.message},err.status);
    return reply({error:'GitHub sync could not complete. Please try again.'},502);
  }
}
