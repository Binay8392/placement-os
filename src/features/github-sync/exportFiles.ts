import type { PracticeLanguage, PracticeRecord, PracticeSource } from './practiceArchive';

export interface ExportEntry extends PracticeRecord { title:string; prompt:string; topic:string; }
export interface ExportQuestion { source:PracticeSource; id:string; title:string; prompt:string; topic:string }
export interface ExportFile { path:string; content:string }
const extensions:Record<PracticeLanguage,string> = {sql:'sql',javascript:'js',typescript:'ts',python:'py',cpp:'cpp',c:'c',java:'java'};
const slug = (str:string) => str.toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100) || 'practice';
const root = 'preptrack-sync';
const questionKey=(q:ExportQuestion|ExportEntry)=>q.source+':'+q.id;
const questionDir=(q:ExportQuestion|ExportEntry)=>root+'/'+q.source+'/'+slug(q.id);
const singleLine=(s:string)=>s.replace(/[\r\n]+/g,' ').trim();
export function makeExportFiles(entries:ExportEntry[], questions:ExportQuestion[] = []):ExportFile[] {
  const map=new Map<string,ExportFile>();
  const put=(path:string,content:string)=>map.set(path,{path,content});
  const allQuestions=new Map<string,ExportQuestion>();
  for(const q of questions) allQuestions.set(questionKey(q),q);
  const progress:{source:string;id:string;language:string;status:string}[]=[];
  const ordered=[...entries].sort((a,b)=>(questionKey(a)+a.language).localeCompare(questionKey(b)+b.language));
  for(const item of ordered){
    allQuestions.set(questionKey(item),item);
    const dir=questionDir(item);
    const ext=extensions[item.language];
    if(!ext)continue;
    if(item.code.trim())put(dir+'/solution.'+ext,item.code);
    if(item.submitted?.code.trim() && item.submitted.code!==item.code)put(dir+'/submitted.'+ext,item.submitted.code);
    if(item.code.trim()||item.submitted?.code.trim())progress.push({source:item.source,id:item.id,language:item.language,status:item.submitted ? item.submitted.code===item.code?item.submitted.status:'Draft changed since '+item.submitted.status : 'Draft'});
  }
  for(const q of [...allQuestions.values()].sort((a,b)=>questionKey(a).localeCompare(questionKey(b)))){
    put(questionDir(q)+'/question.md','# '+singleLine(q.title)+'\n\nTopic: '+singleLine(q.topic)+'\n\n'+q.prompt+'\n');
  }
  put(root+'/README.md','# PrepTrackOS practice portfolio\n\nExported from your personal [PrepTrackOS](https://www.preptrackos.online/) workspace.\n\n- '+allQuestions.size+' question descriptions\n- '+progress.length+' saved language entries\n\nDrafts are not necessarily correct. Coding Lab results use its existing grader, which may simulate execution. See progress.json for saved status. Do not publish restricted assessment content or secrets.\n\nGenerated files in this folder may be updated on future syncs. Other repository files are not changed.\n');
  put(root+'/progress.json',JSON.stringify(progress,null,2)+'\n');
  return Array.from(map.values()).sort((a,b)=>a.path.localeCompare(b.path));
}

// A dependency-free, uncompressed ZIP for use when automatic sync is unavailable.
const bytes = (s:string)=>new TextEncoder().encode(s);
function crc32(data:Uint8Array){let crc=0xffffffff;for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
export function makeZip(files:ExportFile[]):Blob {
  const parts:Uint8Array[]=[];const central:Uint8Array[]=[];let offset=0;let centralSize=0;
  for(const file of files){
    const name=bytes(file.path),content=bytes(file.content),crc=crc32(content);
    const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);
    v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,content.length,true);v.setUint32(22,content.length,true);v.setUint16(26,name.length,true);h.set(name,30);
    const c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);
    cv.setUint32(16,crc,true);cv.setUint32(20,content.length,true);cv.setUint32(24,content.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);c.set(name,46);
    parts.push(h,content);central.push(c);offset+=h.length+content.length;centralSize+=c.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return new Blob([...parts,...central,end].map(p=>p.buffer as ArrayBuffer),{type:'application/zip'});
}
