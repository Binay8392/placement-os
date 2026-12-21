import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {savePracticeDraft,readPracticeRecords,readPracticeDraft} from '../src/features/github-sync/practiceArchive.ts';
import {makeExportFiles,makeZip} from '../src/features/github-sync/exportFiles.ts';
import {settings,seal,unseal,validateFiles,pushFiles,GET,POST,GitHubRequestError} from '../server/githubSync.mjs';
const db=new Map();
Object.defineProperty(globalThis,'localStorage',{value:{get length(){return db.size},key:i=>[...db.keys()][i]??null,getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)},configurable:true});
const entry={source:'SQL',id:'select-1',title:'Select employees',topic:'Basics',prompt:'Return all names.',language:'sql',code:'SELECT name FROM employees;',submitted:{code:'SELECT * FROM employees;',status:'Accepted'}};
const files=makeExportFiles([entry]);
test('account isolation and draft vs submission',()=>{
  assert.equal(savePracticeDraft('alice','SQL','select-1','sql','SELECT 1','Accepted'),true);
  savePracticeDraft('alice','SQL','select-1','sql','SELECT 2');
  savePracticeDraft('bob','SQL','select-1','sql','PRIVATE');
  assert.equal(readPracticeDraft('alice','SQL','select-1','sql'),'SELECT 2');
  assert.deepEqual(readPracticeRecords('alice').map(r=>r.submitted.code),['SELECT 1']);
  assert.equal(readPracticeRecords('bob')[0].code,'PRIVATE');
  assert.equal(savePracticeDraft('alice','SQL','../escape','sql','bad'),false);
});
test('export deterministic and separates latest from submitted; ZIP extracts',async()=>{
  assert.deepEqual(makeExportFiles([entry]),files);
  assert.equal(files.find(f=>f.path.endsWith('solution.sql')).content,entry.code);
  assert.equal(files.find(f=>f.path.endsWith('submitted.sql')).content,entry.submitted.code);
  assert.equal(JSON.parse(files.find(f=>f.path.endsWith('progress.json')).content)[0].status,'Draft changed since Accepted');
  assert.deepEqual(validateFiles(files),files);
  const dir=await mkdtemp(join(tmpdir(),'pt-sync-'));
  try{const path=join(dir,'portfolio.zip');await writeFile(path,Buffer.from(await makeZip(files).arrayBuffer()));assert.match(execFileSync('unzip',['-t',path],{encoding:'utf8'}),/No errors detected/);}finally{await rm(dir,{recursive:true,force:true});}
});
test('path and duplicate validation',()=>{
  assert.throws(()=>validateFiles([...files,{path:'.github/workflows/evil.yml',content:'x'}]),/Invalid/);
  assert.throws(()=>validateFiles([...files,files[0]]),/duplicate/);
  assert.throws(()=>validateFiles([...files,{path:'preptrack-sync/SQL/a/solution.sql',content:'x'.repeat(250001)}]),/large/);
});
test('sealed sessions are purpose-bound, authenticated and expire',()=>{
  const key=randomBytes(32),payload={uid:'alice',exp:Math.floor(Date.now()/1000)+60};
  const token=seal(payload,key,'state');assert.deepEqual(unseal(token,key,'state'),payload);
  assert.equal(unseal(token,key,'session'),null);
  assert.equal(unseal(token,randomBytes(32),'state'),null);
  assert.equal(unseal(seal({...payload,exp:1},key,'state'),key,'state'),null);
});
function mock({pub=false,owner=5,unchanged=false,empty=false,refStatus=409,branchStatus=0,otherBranch=false,seedConflict=false,seedDenied=false,patchConflict=false}={}){
  const calls=[];
  const repo={id:10,full_name:'alice/practice',private:!pub,owner:{id:owner},default_branch:'main'};
  let initialized=!empty;
  return {calls,gh:async(token,path,method='GET',body)=>{
    calls.push({path,method,body});
    if(path.startsWith('/user/installations?'))return {installations:[{id:2,account:{id:5,type:'User'}}]};
    if(path.includes('/installations/2/repositories'))return {repositories:[repo]};
    if(path==='/repos/alice/practice')return repo;
    if(path.includes('/git/ref/')){
      if(!initialized)throw new GitHubRequestError(refStatus,{message:refStatus===409?'Git Repository is empty.':'Not Found'});
      return {object:{sha:empty?'seed':'old'}};
    }
    if(path.endsWith('/branches?per_page=1')){
      if(branchStatus)throw new GitHubRequestError(branchStatus,{message:branchStatus===409?'Git Repository is empty.':'Forbidden'});
      return otherBranch?[{name:'another-branch'}]:initialized?[{name:'main'}]:[];
    }
    if(path.includes('/contents/')){
      assert.equal(method,'PUT');
      if(seedDenied)throw new GitHubRequestError(403,{message:'Forbidden'});
      initialized=true;
      if(seedConflict)throw new GitHubRequestError(422,{message:'File already exists'});
      return {commit:{sha:'seed'}};
    }
    if(path.endsWith('/git/commits/old')||path.endsWith('/git/commits/seed'))return {tree:{sha:'tree'}};
    if(path.endsWith('/git/trees'))return {sha:unchanged?'tree':'newtree'};
    if(path.endsWith('/git/commits'))return {sha:'newcommit'};
    if(path.includes('/git/refs/')){
      if(patchConflict)throw new GitHubRequestError(409,{message:'update is not a fast forward'});
      return {};
    }
    throw Error(path);
  }};
}
const session={githubId:5,token:'test'};
test('only authorized own repositories and explicit public consent',async()=>{
  await assert.rejects(pushFiles(session,10,files,false,mock({pub:true}).gh),/public/);
  await assert.rejects(pushFiles(session,10,files,true,mock({owner:7}).gh),/own/);
  await assert.rejects(pushFiles(session,11,files,true,mock().gh),/own/);
});
test('single non-force commit retains other files; unchanged remains unchanged',async()=>{
  const {gh,calls}=mock();const result=await pushFiles(session,10,files,false,gh);
  assert.equal(result.commit,'newcommit');assert.deepEqual(calls.at(-1).body,{sha:'newcommit',force:false});
  assert.equal(calls.find(c=>c.path.endsWith('/git/trees')).body.base_tree,'tree');
  const unchanged=mock({unchanged:true});assert.equal((await pushFiles(session,10,files,false,unchanged.gh)).unchanged,true);assert.equal(unchanged.calls.filter(c=>c.method==='PATCH').length,0);
});
test('empty repository initializes with a generated portfolio file then commits every selected file',async()=>{
  const {gh,calls}=mock({empty:true});const result=await pushFiles(session,10,files,false,gh);
  assert.equal(result.initialized,true);
  const seed=calls.find(c=>c.method==='PUT');
  assert.equal(seed.path,'/repos/alice/practice/contents/preptrack-sync/README.md');
  assert.equal(Buffer.from(seed.body.content,'base64').toString(),files.find(f=>f.path==='preptrack-sync/README.md').content);
  assert.equal('sha' in seed.body,false);
  assert.equal('branch' in seed.body,false);
  assert.equal(calls.filter(c=>c.method==='PUT').length,1);
  assert.equal(calls.find(c=>c.path.endsWith('/git/trees')).body.tree.length,files.length);
  assert.deepEqual(calls.find(c=>c.path.endsWith('/git/commits')).body.parents,['seed']);
  assert.deepEqual(calls.at(-1).body,{sha:'newcommit',force:false});
});
test('empty repository with no default ref and empty branch API response also works',async()=>{
  const {gh}=mock({empty:true,refStatus:404,branchStatus:409});
  assert.equal((await pushFiles(session,10,files,false,gh)).initialized,true);
});
test('existing repository is never reinitialized, including nonempty repo with missing default branch',async()=>{
  const existing=mock();await pushFiles(session,10,files,false,existing.gh);
  assert.equal(existing.calls.filter(c=>c.method==='PUT').length,0);
  const missing=mock({empty:true,refStatus:404,otherBranch:true});
  await assert.rejects(pushFiles(session,10,files,false,missing.gh),/default branch is missing/);
  assert.equal(missing.calls.filter(c=>c.method==='PUT').length,0);
});
test('do not initialize on access denial or absent public consent',async()=>{
  for(const opts of [{empty:true,refStatus:403},{empty:true,branchStatus:403},{empty:true,pub:true}]){
    const {gh,calls}=mock(opts);await assert.rejects(pushFiles(session,10,files,false,gh));
    assert.equal(calls.filter(c=>c.method==='PUT').length,0);
  }
});
test('simultaneous initialization is recovered without overwriting and denied seed stops',async()=>{
  const conflict=mock({empty:true,seedConflict:true});
  const result=await pushFiles(session,10,files,false,conflict.gh);
  assert.equal(result.initialized,false);assert.equal(result.commit,'newcommit');
  assert.equal(conflict.calls.filter(c=>c.method==='PUT').length,1);
  const denied=mock({empty:true,seedDenied:true});
  await assert.rejects(pushFiles(session,10,files,false,denied.gh),/denied/);
  assert.equal(denied.calls.filter(c=>c.method==='PATCH').length,0);
});
test('non-fast-forward update is never forced or turned into initialization',async()=>{
  const {gh,calls}=mock({patchConflict:true});
  await assert.rejects(pushFiles(session,10,files,false,gh),/could not update/);
  assert.equal(calls.filter(c=>c.method==='PUT').length,0);
  assert.deepEqual(calls.at(-1).body,{sha:'newcommit',force:false});
});
test('unconfigured endpoint and cross-origin protection',async()=>{
  assert.equal(settings({}),null);
  const response=await GET(new Request('https://www.preptrackos.online/api/github-sync'));
  assert.equal(typeof (await response.json()).configured,'boolean');
  assert.equal((await POST(new Request('https://www.preptrackos.online/api/github-sync?action=connect',{method:'POST',headers:{origin:'https://evil.example'}}))).status,403);
});
