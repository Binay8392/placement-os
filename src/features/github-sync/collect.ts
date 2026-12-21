import { ALL_QUESTIONS } from '@/features/sql-academy/curriculum';
import { readSqlDraft } from '@/features/sql-academy/editorDrafts';
import { CODE_WAR_ROOM_PROBLEMS } from '@/data/codeWarRoom';
import { PROBLEM_BANK } from '@/features/coding-lab/data/problemBank';
import type { AssessmentAttempt } from '@/features/coding-lab/types';
import { readPracticeRecords, type PracticeRecord } from './practiceArchive';
import type { ExportEntry, ExportQuestion } from './exportFiles';

const sqlQuestions:ExportQuestion[]=ALL_QUESTIONS.map(({module,question})=>({source:'SQL',id:question.id,title:question.title,prompt:question.prompt,topic:module.title}));
const warQuestions:ExportQuestion[]=CODE_WAR_ROOM_PROBLEMS.map(q=>({source:'War-Room',id:q.id,title:q.title,prompt:q.prompt+"\n\nConstraints:\n"+q.constraints.map(c=>"- "+c).join("\n")+"\n\nPublic examples:\n"+q.publicTestCases.map(t=>"Input: "+t.input+"\nExpected output: "+t.output).join("\n\n"),topic:q.categoryTitle}));
const labQuestions:ExportQuestion[]=PROBLEM_BANK.map(q=>({source:'Coding-Lab',id:q.id,title:q.title,prompt:q.description+'\n\nExpected behavior: '+q.expectedBehavior,topic:q.category}));
const lookup=new Map([...sqlQuestions,...warQuestions,...labQuestions].map(q=>[q.source+':'+q.id,q]));

export function collectPortfolio(uid:string, assessmentAttempts:AssessmentAttempt[]=[]){
  const key=(r:PracticeRecord)=>r.source+':'+r.id+':'+r.language;
  const map=new Map<string,PracticeRecord>();
  // Only completed assessment records that explicitly belong to this UID.
  for(const attempt of [...assessmentAttempts].filter(a=>a.userId===uid).sort((a,b)=>String(a.completedAt).localeCompare(String(b.completedAt)))){
    for(const p of Object.values(attempt.problemAttempts||{})){
      if(typeof p.code!=='string'||!p.code.trim()||p.code.length>60000||!['cpp','python','java','javascript'].includes(p.language))continue;
      const record:PracticeRecord={source:'Coding-Lab',id:p.problemId,language:p.language,code:p.code,submitted:{code:p.code,status:'Coding Lab '+p.status}};
      map.set(key(record),record);
    }
  }
  for(const rec of readPracticeRecords(uid)){
    const last=map.get(key(rec));
    map.set(key(rec),{...rec,submitted:rec.submitted??last?.submitted});
  }
  for(const q of sqlQuestions){
    const code=readSqlDraft(uid,q.id);
    const record:PracticeRecord={source:'SQL',id:q.id,language:'sql',code:code??''};
    const previous=map.get(key(record));
    if(code!==undefined)map.set(key(record),{...previous,...record,submitted:previous?.submitted});
  }
  const playground=readSqlDraft(uid,'playground');
  if(playground?.trim()){
    const rec:PracticeRecord={source:'SQL',id:'playground',language:'sql',code:playground};
    map.set(key(rec),rec);
  }
  const entries:ExportEntry[]=[];
  for(const rec of map.values()){
    const question=rec.source==='SQL'&&rec.id==='playground'?{title:'SQL Playground',topic:'Free practice',prompt:'Personal SQL playground query.'}:lookup.get(rec.source+':'+rec.id);
    if(!question||(!rec.code.trim()&&!rec.submitted?.code.trim()))continue;
    entries.push({...rec,title:question.title,topic:question.topic,prompt:question.prompt});
  }
  return {entries,sqlQuestions,questions:[...sqlQuestions,...warQuestions,...labQuestions]};
}
