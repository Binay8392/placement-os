import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {savePracticeDraft,readPracticeRecords,readPracticeDraft} from '../src/features/github-sync/practiceArchive.ts';
import {makeExportFiles,makeZip} from '../src/features/github-sync/exportFiles.ts';
import {settings,seal,unseal,validateFiles,pushFiles,GET,POST} from '../server/githubSync.mjs';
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
function mock({pub=false,owner=5,unchanged=false}={}){
  const calls=[];
  const repo={id:10,full_name:'alice/practice',private:!pub,owner:{id:owner},default_branch:'main'};
  return {calls,gh:async(token,path,method='GET',body)=>{calls.push({path,method,body});if(path.startsWith('/user/installations?'))return {installations:[{id:2,account:{id:5,type:'User'}}]};if(path.includes('/installations/2/repositories'))return {repositories:[repo]};if(path==='/repos/alice/practice')return repo;if(path.includes('/git/ref/'))return {object:{sha:'old'}};if(path.endsWith('/git/commits/old'))return {tree:{sha:'tree'}};if(path.endsWith('/git/trees'))return {sha:unchanged?'tree':'newtree'};if(path.endsWith('/git/commits'))return {sha:'newcommit'};if(path.includes('/git/refs/'))return {};throw Error(path);}};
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
test('unconfigured endpoint and cross-origin protection',async()=>{
  assert.equal(settings({}),null);
  const response=await GET(new Request('https://www.preptrackos.online/api/github-sync'));
  assert.equal(typeof (await response.json()).configured,'boolean');
  assert.equal((await POST(new Request('https://www.preptrackos.online/api/github-sync?action=connect',{method:'POST',headers:{origin:'https://evil.example'}}))).status,403);
});
