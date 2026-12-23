import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const temp=await mkdtemp(join(tmpdir(),'preptrack-sql-test-'));
after(()=>rm(temp,{recursive:true,force:true}));
for(const name of ['database','curriculum','engine','practiceContext','editorDrafts','editorFormat','wasmLoader']){
 const source=await readFile(new URL(`../src/features/sql-academy/${name}.ts`,import.meta.url),'utf8');
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/(database|curriculum|engine|practiceContext)['"]/g,"from './$1.mjs'").replace(/from ['"](?:sql-formatter|sql\.js)['"]/g,match=>`from ${JSON.stringify(import.meta.resolve(match.split(/['"]/)[1]))}`);
 await writeFile(join(temp,name+'.mjs'),out);
}
const {MODULES,ALL_QUESTIONS,QUESTION_COUNT}=await import(pathToFileURL(join(temp,'curriculum.mjs')).href);
const {handleRequest,compare}=await import(pathToFileURL(join(temp,'engine.mjs')).href);
const {TABLES,SQL_TEST_CASES,SQL_TEST_CASE_COUNT,tableRows,seedSql}=await import(pathToFileURL(join(temp,'database.mjs')).href);
const {QUESTION_TABLE_CONTEXT,questionTables,schemaErrorHint}=await import(pathToFileURL(join(temp,'practiceContext.mjs')).href);
const {readSqlDraft,saveSqlDraft,MAX_SQL_LENGTH}=await import(pathToFileURL(join(temp,'editorDrafts.mjs')).href);
const {formatSqlQuery}=await import(pathToFileURL(join(temp,'editorFormat.mjs')).href);
const {loadSqlEngine}=await import(pathToFileURL(join(temp,'wasmLoader.mjs')).href);
const wasmBinary=await readFile(new URL(import.meta.resolve('sql.js/dist/sql-wasm.wasm')));
const SQL=await loadSqlEngine('https://example.test/sql.wasm',async()=>new Response(wasmBinary));
test('SQLite loader rejects HTML fallback or HTTP failure and initializes from a real WASM download',async()=>{
 await assert.rejects(loadSqlEngine('https://example.test/sql.wasm',async()=>new Response('<html>SPA fallback</html>')),/Invalid SQLite binary/);
 await assert.rejects(loadSqlEngine('https://example.test/sql.wasm',async()=>new Response('missing',{status:404})),/download failed/);
 const db=new SQL.Database();
 try{assert.deepEqual(db.exec('SELECT 42 AS answer')[0].values,[[42]]);}finally{db.close();}
});

test('SQL editor saves separate question and playground drafts per account and handles unavailable storage',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const values=new Map();
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}});
  assert.equal(readSqlDraft('alice','s1'),undefined);
  assert.equal(saveSqlDraft('alice','s1','SELECT name FROM employees'),true);
  assert.equal(saveSqlDraft('alice','s2','SELECT id FROM employees'),true);
  assert.equal(saveSqlDraft('alice','playground',''),true);
  assert.equal(readSqlDraft('alice','s1'),'SELECT name FROM employees');
  assert.equal(readSqlDraft('alice','s2'),'SELECT id FROM employees');
  assert.equal(readSqlDraft('alice','playground'),'');
  assert.equal(readSqlDraft('bob','s1'),undefined);
  assert.equal(saveSqlDraft('alice','s1','a'.repeat(MAX_SQL_LENGTH+1)),false);
  assert.equal(readSqlDraft('alice','s1'),'SELECT name FROM employees');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>{throw Error('denied');},setItem:()=>{throw Error('quota');}}});
  assert.equal(readSqlDraft('alice','s1'),undefined);
  assert.equal(saveSqlDraft('alice','s1','SELECT 1'),false);
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;}
});

test('SQLite formatter preserves string case, comments and sample results of all supported reference queries',()=>{
 const source="select name from customers where city in ('Kolkata','pune') -- keep lowercase";
 const formatted=formatSqlQuery(source);
 assert.match(formatted,/SELECT\s+name/i);
 assert.ok(formatted.includes("'Kolkata'")&&formatted.includes("'pune'")&&formatted.includes('-- keep lowercase'));
 assert.deepEqual(handleRequest(SQL,{kind:'run',sql:formatted}).actual,handleRequest(SQL,{kind:'run',sql:source}).actual);
 let supported=0;
 for(const {question} of ALL_QUESTIONS){
  let sql;
  try{sql=formatSqlQuery(question.solution);}catch{continue;}
  supported++;
  const actual=handleRequest(SQL,{kind:'run',sql,question});
  const expected=handleRequest(SQL,{kind:'expected',question});
  assert.ok(!actual.error,`${question.id}: ${actual.error}`);
  assert.equal(compare(actual.actual,expected.expected,question.ordered||!!question.verify).passed,true,question.id);
 }
 assert.ok(supported>=QUESTION_COUNT-3,`Only ${supported} reference queries could be formatted`);
});

test('Every question has an accurate curated schema context, including joins, metadata and table-free tasks',()=>{
 assert.equal(QUESTION_TABLE_CONTEXT.size,QUESTION_COUNT);
 const known=new Set(TABLES.map(t=>t.name));
 for(const {question} of ALL_QUESTIONS){
  const actual=questionTables(question.id);
  assert.ok(actual,question.id+' has no table context');
  const referenced=[...new Set((question.solution+' '+(question.verify??'')).toLowerCase().match(/[a-z_][a-z0-9_]*/g).filter(word=>known.has(word)))];
  assert.deepEqual(actual,referenced,question.id+' context differs from reference SQL');
 }
 assert.deepEqual(questionTables('s3'),['departments']);
 assert.deepEqual(questionTables('j7'),['assignments','employees','projects']);
 assert.deepEqual(questionTables('i3'),['customers','orders','order_items']);
 assert.deepEqual(questionTables('sc4'),['employees']);
 for(const id of ['cte4','cte8','sc3','sc8'])assert.deepEqual(questionTables(id),[]);
 assert.equal(questionTables('nonexistent-question'),undefined);
});
test('Department list uses the displayed department columns, not the employee table',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='s3').question;
 const table=TABLES.find(t=>t.name===questionTables(question.id)[0]);
 assert.deepEqual(table.columns,['id','name','location']);
 assert.equal(table.rows.length,5);
 const wrong=handleRequest(SQL,{kind:'check',question,sql:'SELECT name,location FROM employees;'});
 assert.equal(wrong.passed,false);
 assert.match(wrong.checks[0].message,/no such column: location/i);
 assert.match(schemaErrorHint(wrong.checks.map(c=>c.message),questionTables(question.id)),/location exists in departments/);
 const right=handleRequest(SQL,{kind:'check',question,sql:'SELECT name, location FROM departments;'});
 assert.equal(right.passed,true);
 assert.deepEqual(right.actual.columns,['name','location']);
 assert.deepEqual(right.actual.rows,table.rows.map(row=>[row[1],row[2]]));
});
test('Schema diagnostics guide aliases and missing tables without revealing SQL solutions',()=>{
 assert.match(schemaErrorHint(['no such column: d.location'],['departments']),/location exists in departments/);
 assert.match(schemaErrorHint(['no such column: wrong_column'],['products']),/Inspect the available columns in products/);
 assert.match(schemaErrorHint(['no such table: employee'],['employees']),/Inspect employees/);
 assert.equal(schemaErrorHint(['near "FROM": syntax error'],['employees']),undefined);
});
test('All 25 deterministic test datasets are distinct, constraint-valid and preserve exercise invariants',()=>{
 assert.equal(SQL_TEST_CASE_COUNT,25);
 assert.equal(new Set(SQL_TEST_CASES).size,25);
 const seeds=SQL_TEST_CASES.map((_,i)=>seedSql(i));
 assert.equal(new Set(seeds).size,25);
 for(const table of TABLES)assert.deepEqual(tableRows(table,0),table.rows);
 for(const [i,seed] of seeds.entries()){
  assert.equal(seedSql(i),seed);
  const db=new SQL.Database();
  try{
   db.run(seed);
   assert.equal(db.exec('PRAGMA foreign_key_check;').length,0,SQL_TEST_CASES[i]);
   assert.equal(db.exec("SELECT COUNT(*) FROM products WHERE id=7")[0].values[0][0],1);
   assert.equal(db.exec("SELECT COUNT(*) FROM order_items WHERE product_id=7")[0].values[0][0],0);
   assert.equal(db.exec("SELECT COUNT(*) FROM products WHERE id=99")[0].values[0][0],0);
   assert.equal(db.exec("SELECT COUNT(*) FROM customers WHERE id=99")[0].values[0][0],0);
   assert.equal(db.exec("SELECT COUNT(*) FROM employees WHERE manager_id>=id")[0].values[0][0],0);
   assert.equal(db.exec("SELECT name FROM departments WHERE id=2")[0].values[0][0],'HR');
  }finally{db.close();}
 }
});
test('Every curriculum reference query passes all 25 real SQLite datasets',()=>{
 assert.equal(QUESTION_COUNT,ALL_QUESTIONS.length);
 assert.equal(new Set(ALL_QUESTIONS.map(item=>item.question.id)).size,QUESTION_COUNT);
 for(const {module,question} of ALL_QUESTIONS){
  const result=handleRequest(SQL,{kind:'check',sql:question.solution,question});
  assert.equal(result.passed,true,`${module.id}/${question.id}: ${JSON.stringify(result.checks||result.error)}`);
  assert.equal(result.checks.length,SQL_TEST_CASE_COUNT,question.id);
  assert.equal(result.checks.filter(c=>c.passed).length,SQL_TEST_CASE_COUNT,question.id);
 }
});
test('Check answer grades all 25 cases, emits ordered progress and returns only sample output',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='f1').question;
 const progress=[];
 const result=handleRequest(SQL,{kind:'check',sql:question.solution,question},p=>progress.push(p));
 assert.equal(result.passed,true);
 assert.equal(result.checks.length,25);
 assert.equal(progress.length,25);
 assert.deepEqual(progress.map(p=>p.completed),Array.from({length:25},(_,i)=>i+1));
 assert.ok(progress.every(p=>p.kind==='progress'&&p.total===25));
 assert.deepEqual(result.actual,handleRequest(SQL,{kind:'run',sql:question.solution,question}).actual);
 assert.deepEqual(result.expected,handleRequest(SQL,{kind:'expected',question}).expected);
 const wrong=handleRequest(SQL,{kind:'check',question,sql:'SELECT name,salary FROM employees WHERE salary >=60000'});
 assert.equal(wrong.passed,false);
 assert.equal(wrong.checks.length,25);
 assert.equal(wrong.checks[2].passed,false,'threshold case catches inclusive instead of strict filter');
});
test('Grading reports reference and submission phases for every case; a broken reference is not an incorrect answer',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='s3').question;
 const stages=[],progress=[];
 const correct=handleRequest(SQL,{kind:'check',question,sql:question.solution},p=>progress.push(p),stage=>stages.push(stage));
 assert.equal(correct.passed,true);
 assert.equal(stages.length,50);
 for(let i=0;i<25;i++){
  assert.deepEqual(stages[i*2],{kind:'case-stage',completed:i,total:25,step:'reference'});
  assert.deepEqual(stages[i*2+1],{kind:'case-stage',completed:i,total:25,step:'submission'});
 }
 assert.equal(progress.length,25);
 const bad=handleRequest(SQL,{kind:'check',question:{...question,solution:'SELECT nonexistent FROM departments'},sql:question.solution});
 assert.equal(bad.errorCode,'reference-error');assert.equal(bad.passed,undefined);assert.equal(bad.checks,undefined);
});
test('Case-sensitive text comparisons remain real SQLite and report capitalization hints for failed sample checks',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='f3').question;
 const wrong=handleRequest(SQL,{kind:'check',question,sql:"SELECT name FROM customers WHERE city IN ('Kolkata','pune')"});
 assert.equal(wrong.passed,false);
 assert.match(wrong.caseHint,/pune.*customers\.city.*Pune/);
 assert.equal(wrong.actual.rows.length,3);
 assert.equal(wrong.expected.rows.length,4);
 for(const sql of [question.solution,"select name from customers where lower(city) in ('kolkata','pune')","select name from customers where city collate nocase in ('KOLKATA','pune')"]){
  const result=handleRequest(SQL,{kind:'check',question,sql});
  assert.equal(result.passed,true,sql);
  assert.equal(result.caseHint,undefined);
 }
 const comment=handleRequest(SQL,{kind:'check',question,sql:"SELECT name FROM customers WHERE city='Kolkata' -- 'pune'"});
 assert.equal(comment.caseHint,undefined);
 const status=ALL_QUESTIONS.find(x=>x.question.id==='g8').question;
 assert.match(handleRequest(SQL,{kind:'check',question:status,sql:"SELECT COUNT(DISTINCT customer_id) FROM orders WHERE status='Completed'"}).caseHint,/orders\.status.*completed/);
});
test('Expanded bank is a complete beginner-to-advanced collection of at least 100 distinct exercises',()=>{
 assert.ok(QUESTION_COUNT>=100);
 assert.equal(QUESTION_COUNT,132);
 assert.equal(new Set(ALL_QUESTIONS.map(({question})=>question.title)).size,QUESTION_COUNT);
 assert.equal(new Set(ALL_QUESTIONS.map(({question})=>question.prompt)).size,QUESTION_COUNT);
 for(const module of MODULES){
  assert.ok(module.questions.length>=8,module.id);
  for(const question of module.questions){
   for(const field of ['title','prompt','hint','solution','explanation'])assert.ok(typeof question[field]==='string'&&question[field].trim(),question.id+'/'+field);
   assert.ok(['Easy','Medium','Hard'].includes(question.difficulty),question.id);
  }
 }
 for(const level of ['Foundation','Intermediate','Advanced'])assert.ok(ALL_QUESTIONS.filter(({module})=>module.level===level).length>=30);
});
test('Expanded questions reject mirrored self-joins, current prices, missing transaction and incomplete schema changes',()=>{
 const get=id=>ALL_QUESTIONS.find(x=>x.question.id===id).question;
 assert.equal(handleRequest(SQL,{kind:'check',question:get('j10'),sql:'SELECT a.name,b.name FROM employees a JOIN employees b ON a.department_id=b.department_id AND a.id<>b.id'}).passed,false);
 assert.equal(handleRequest(SQL,{kind:'check',question:get('j8'),sql:'SELECT i.order_id,p.name,i.quantity,i.quantity*p.price FROM order_items i JOIN products p ON p.id=i.product_id'}).passed,false);
 assert.equal(handleRequest(SQL,{kind:'check',question:get('d9'),sql:"BEGIN; UPDATE products SET price=price+100 WHERE category='Accessories';"}).passed,false);
 assert.equal(handleRequest(SQL,{kind:'check',question:get('sc8'),sql:'CREATE TABLE practice_tasks(id INTEGER PRIMARY KEY,title TEXT NOT NULL);'}).passed,false);
});
test('All worked examples execute successfully',()=>{
 for(const module of MODULES){
  const result=handleRequest(SQL,{kind:'run',sql:module.example.sql});
  assert.ok(!result.error,`${module.id}: ${result.error}`);
  assert.ok(result.actual?.columns.length,`${module.id} has no output`);
 }
});
test('Alternate query accepted; wrong filters and wrong ordering rejected',()=>{
 const get=id=>ALL_QUESTIONS.find(x=>x.question.id===id).question;
 assert.equal(handleRequest(SQL,{kind:'check',question:get('f3'),sql:"SELECT name FROM customers WHERE city='Kolkata' OR city='Pune'"}).passed,true);
 assert.equal(handleRequest(SQL,{kind:'check',question:get('f1'),sql:'SELECT name,salary FROM employees'}).passed,false);
 assert.equal(handleRequest(SQL,{kind:'check',question:get('o1'),sql:'SELECT name,salary FROM employees ORDER BY salary ASC,id'}).passed,false);
});
test('A hard-coded sample answer does not pass the changed dataset',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='g1').question;
 const result=handleRequest(SQL,{kind:'check',sql:'SELECT 10',question});
 assert.equal(result.checks[0].passed,true);
 assert.equal(result.checks[1].passed,false);
 assert.equal(result.passed,false);
});
test('Query result comparison preserves duplicates and rejects wrong column counts',()=>{
 const a={columns:['n'],rows:[[1],[1],[2]]},b={columns:['x'],rows:[[2],[1],[1]]};
 assert.equal(compare(a,b,false).passed,true);
 assert.equal(compare(a,b,true).passed,false);
 assert.equal(compare(a,{columns:['x'],rows:[[1],[2]]},false).passed,false);
 assert.equal(compare(a,{columns:['x','y'],rows:[[1,1],[1,1],[2,2]]},false).passed,false);
});
test('Mutation verifier rejects accidental side effects, no-ops, and uncommitted transactions',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='d2').question;
 for(const sql of [question.solution+'; UPDATE products SET price=0;', 'SELECT 1', 'BEGIN; '+question.solution+';']){
  assert.equal(handleRequest(SQL,{kind:'check',sql,question}).passed,false,sql);
 }
 assert.equal(handleRequest(SQL,{kind:'check',sql:question.solution,question}).passed,true);
});
test('Read-only query exercise disallows mutations/scripts and fresh runs reset the database',()=>{
 const question=ALL_QUESTIONS.find(x=>x.question.id==='s1').question;
 assert.equal(handleRequest(SQL,{kind:'check',sql:'DELETE FROM employees; SELECT name FROM employees',question}).passed,false);
 const run1=handleRequest(SQL,{kind:'run',sql:"UPDATE products SET price=1; SELECT price FROM products WHERE id=1;"});
 assert.deepEqual(run1.actual.rows,[[1]]);
 const run2=handleRequest(SQL,{kind:'run',sql:'SELECT price FROM products WHERE id=1'});
 assert.deepEqual(run2.actual.rows,[[2200]]);
});
test('SQL errors and excessive output receive helpful diagnostics',()=>{
 assert.match(handleRequest(SQL,{kind:'run',sql:'SELECT missing FROM employees'}).error,/no such column/i);
 assert.match(handleRequest(SQL,{kind:'run',sql:'SELECT a.id FROM employees a CROSS JOIN employees b CROSS JOIN employees c'}).error,/500 rows/);
});
