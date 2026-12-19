import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import initSqlJs from 'sql.js';

const temp=await mkdtemp(join(tmpdir(),'preptrack-sql-test-'));
after(()=>rm(temp,{recursive:true,force:true}));
for(const name of ['database','curriculum','engine']){
 const source=await readFile(new URL(`../src/features/sql-academy/${name}.ts`,import.meta.url),'utf8');
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/(database|curriculum|engine)['"]/g,"from './$1.mjs'");
 await writeFile(join(temp,name+'.mjs'),out);
}
const {MODULES,ALL_QUESTIONS,QUESTION_COUNT}=await import(pathToFileURL(join(temp,'curriculum.mjs')).href);
const {handleRequest,compare}=await import(pathToFileURL(join(temp,'engine.mjs')).href);
const SQL=await initSqlJs();

test('Every curriculum reference query passes on both real SQLite datasets',()=>{
 assert.equal(QUESTION_COUNT,ALL_QUESTIONS.length);
 assert.equal(new Set(ALL_QUESTIONS.map(item=>item.question.id)).size,QUESTION_COUNT);
 for(const {module,question} of ALL_QUESTIONS){
  const result=handleRequest(SQL,{kind:'check',sql:question.solution,question});
  assert.equal(result.passed,true,`${module.id}/${question.id}: ${JSON.stringify(result.checks||result.error)}`);
 }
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
