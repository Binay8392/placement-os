import type { Database, SqlJsStatic, SqlValue } from 'sql.js';
import { seedSql, SQL_TEST_CASES, SQL_TEST_CASE_COUNT } from './database';
import type { Question } from './curriculum';
import { questionTables, textCaseHint } from './practiceContext';

export type OutputCell=string|number|null;
export type ResultTable={columns:string[];rows:OutputCell[][]};
export type Check={name:string;passed:boolean;message:string};
export type Request={kind:'run';sql:string;question?:Question}|{kind:'check';sql:string;question:Question}|{kind:'expected';question:Question};
export type CheckProgress={kind:'progress';completed:number;total:number};
export type CaseStage={kind:'case-stage';completed:number;total:number;step:'reference'|'submission'};
export type SqlFailure='engine-load'|'engine-crash'|'timeout'|'cancelled'|'busy'|'reference-error'|'query';
export interface Response {totalMs?:number;errorCode?:SqlFailure;actual?:ResultTable;expected?:ResultTable;checks?:Check[];elapsedMs:number;message?:string;error?:string;passed?:boolean;caseHint?:string;}
const MAX_ROWS=500;
const MAX_QUERY=20000;
const MAX_CHARS=120000;
const empty=():ResultTable=>({columns:[],rows:[]});
function asCell(v:SqlValue):OutputCell {
  if(v instanceof Uint8Array) return 'BLOB ('+v.length+' bytes)';
  return v;
}
function runStatements(db:Database,sql:string,onlyRead=false):ResultTable {
  if(!sql.trim())throw new Error('Write a SQL query first.');
  if(sql.length>MAX_QUERY)throw new Error('Query exceeds the 20,000 character limit.');
  if(onlyRead)db.run('PRAGMA query_only=ON;');
  let result=empty(), count=0, chars=0;
  for(const stmt of db.iterateStatements(sql)) {
    try {
      if(++count>16)throw new Error('Run up to 16 statements at a time.');
      if(onlyRead){
        const cleaned=stmt.getSQL().replace(/^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/,'');
        if(count!==1 || !/^(SELECT|WITH)\b/i.test(cleaned))throw new Error('This query exercise expects one SELECT or WITH statement. Use the playground for scripts.');
      }
      const columns=stmt.getColumnNames();
      const rows:OutputCell[][]=[];
      while(stmt.step()){
        if(rows.length>=MAX_ROWS)throw new Error('Output exceeds 500 rows. Add a LIMIT or narrower filter.');
        const row=stmt.get().map(asCell);
        chars+=row.reduce<number>((n,v)=>n+String(v).length,0);
        if(chars>MAX_CHARS)throw new Error('Output is too large. Select fewer columns or rows.');
        rows.push(row);
      }
      if(columns.length)result={columns,rows};
    }finally{stmt.free();}
  }
  if(!count)throw new Error('Write an executable SQL statement.');
  return result;
}
const normalize=(value:OutputCell)=>typeof value==='number'&&Number.isFinite(value)?Number(value.toPrecision(12)):value;
function canonical(table:ResultTable,ordered:boolean){
  const rows=table.rows.map(row=>JSON.stringify(row.map(normalize)));
  return ordered?rows:[...rows].sort();
}
export function compare(actual:ResultTable,expected:ResultTable,ordered=false):Check {
  if(actual.columns.length!==expected.columns.length)return {name:'Result',passed:false,message:`Expected ${expected.columns.length} columns but got ${actual.columns.length}. Check SELECT and column order.`};
  if(actual.rows.length!==expected.rows.length)return {name:'Result',passed:false,message:`Expected ${expected.rows.length} rows but got ${actual.rows.length}. Check filters, joins or grouping.`};
  const a=canonical(actual,ordered),b=canonical(expected,ordered);
  const passed=a.every((r,i)=>r===b[i]);
  return {name:'Result',passed,message:passed?'Values and row counts match.':ordered?'Values or row order differ. Check expressions and ORDER BY.':'One or more values differ. Check logic, column order, NULLs and duplicates.'};
}
const snapshot=(db:Database)=>{
  const objects=runStatements(db,"SELECT type,name,tbl_name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name");
  const tables=objects.rows.filter(row=>row[0]==='table').map(row=>String(row[1]));
  const data=tables.map(name=>{
    const rows=runStatements(db,'SELECT * FROM "'+name.replace(/"/g,'""')+'"');
    return [name,rows.columns,canonical(rows,false)];
  });
  return JSON.stringify([objects.rows,data]);
};
function database(SQL:SqlJsStatic,variant:number){
 const db=new SQL.Database();try{db.run(seedSql(variant));return db;}catch(error){db.close();throw error;}
}
function execute(SQL:SqlJsStatic,sql:string,variant:number,question?:Question){
 const db=database(SQL,variant);
 try{
   const output=runStatements(db,sql,!!question&&!question.verify);
   if(question?.verify){
     // An unfinished transaction is not an accepted persistent change.
     try{db.run('BEGIN; ROLLBACK;');}catch{throw new Error('Finish your transaction with COMMIT or ROLLBACK.');}
     if(runStatements(db,'PRAGMA foreign_key_check;').rows.length)throw new Error('A foreign-key constraint is violated.');
     return {table:runStatements(db,question.verify),state:snapshot(db)};
   }
   return {table:output};
 }finally{db.close();}
}
export function handleRequest(SQL:SqlJsStatic,request:Request,onProgress?:(progress:CheckProgress)=>void,onStage?:(stage:CaseStage)=>void):Response{
 const start=performance.now();
 try{
  if(request.kind==='expected'){
    return {expected:execute(SQL,request.question.solution,0,request.question).table,elapsedMs:Math.round(performance.now()-start)};
  }
  if(request.kind==='run'){
    const actual=execute(SQL,request.sql,0,request.question).table;
    return {actual,elapsedMs:Math.round(performance.now()-start),message:actual.columns.length?`${actual.rows.length} rows returned.`:'Statement completed. Add SELECT to inspect results; each run starts fresh.'};
  }
  const checks:Check[]=[];let actual:ResultTable|undefined,expected:ResultTable|undefined;
  for(const [variant,name] of SQL_TEST_CASES.entries()){
    onStage?.({kind:'case-stage',completed:variant,total:SQL_TEST_CASE_COUNT,step:'reference'});
    let want:ReturnType<typeof execute>;
    try{want=execute(SQL,request.question.solution,variant,request.question);}
    catch{return {elapsedMs:Math.round(performance.now()-start),errorCode:'reference-error',error:'A reference test could not run. Your answer has not been graded. Please retry or report this question.'};}
    if(variant===0)expected=want.table;
    onStage?.({kind:'case-stage',completed:variant,total:SQL_TEST_CASE_COUNT,step:'submission'});
    try{
      const got=execute(SQL,request.sql,variant,request.question);
      if(variant===0)actual=got.table;
      const checked=compare(got.table,want.table,request.question.ordered||!!request.question.verify);
      if(checked.passed&&request.question.verify&&got.state!==want.state){
        checked.passed=false;checked.message='The requested result matches, but other data or schema changes do not match the task.';
      }
      checks.push({...checked,name});
    }catch(error){checks.push({name,passed:false,message:error instanceof Error?error.message:String(error)});}
    onProgress?.({kind:'progress',completed:checks.length,total:SQL_TEST_CASE_COUNT});
  }
  const passedCount=checks.filter(c=>c.passed).length;
  const passed=passedCount===SQL_TEST_CASE_COUNT;
  // Diagnose only the public sample, not the additional test datasets. The
  // original SQL and equality semantics are unchanged; this is a teaching tip.
  const caseHint=!request.question.verify&&!checks[0]?.passed&&actual&&expected&&actual.columns.length===expected.columns.length
   ?textCaseHint(request.sql,request.question.solution,questionTables(request.question.id)):undefined;
  return {actual,expected,checks,passed,caseHint,elapsedMs:Math.round(performance.now()-start),message:passed?`Accepted — all ${SQL_TEST_CASE_COUNT} test cases passed.`:`${passedCount}/${SQL_TEST_CASE_COUNT} test cases passed. Review the feedback and try again.`};
 }catch(error){return {elapsedMs:Math.round(performance.now()-start),errorCode:request.kind==='expected'?'reference-error':'query',error:request.kind==='expected'?'The reference query could not run. Please retry or report this question.':error instanceof Error?error.message:String(error)};}
}
