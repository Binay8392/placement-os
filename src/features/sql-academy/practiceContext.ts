import { TABLES } from './database';

// Curated schema context for the full question bank. The first table is the
// initial explorer tab; the remaining tables are also relevant to the question.
// An empty list indicates a task that creates data or generates rows from scratch.
// Keep IDs stable and add an entry whenever a curriculum question is added.
const GROUPS: ReadonlyArray<readonly [readonly string[], string]> = [
 [['employees'], 's1 s2 s5 s7 f1 f2 f4 f5 f6 f8 f10 o1 o3 o4 o5 o8 e1 e2 e3 e5 e7 g1 g2 g3 g4 g5 j5 j10 u1 u2 u5 fn1 fn2 fn6 fn7 fn8 d2 d6 cte5 w1 w2 w3 w4 w6 w7 w8 w10 sc1 sc4 sc5 sc7 i1 i5 i10'],
 [['departments'], 's3'],
 [['customers'], 's4 s9 f3 f7 o6 d7'],
 [['products'], 's6 f9 o2 o9 e4 e6 e8 g7 u6 u9 fn3 d1 d4 d5 d9'],
 [['order_items'], 's8 o7 g10 cte1 cte2'],
 [['orders'], 'e9 g6 g8 g9 set7 fn4 fn5 fn9 d3 w5 w9 sc2 sc6'],
 [['employees','departments'], 'j1 j2 cte6'],
 [['departments','employees'], 'j3'],
 [['customers','orders'], 'j4 j6 u3 u7 set5 i6'],
 [['assignments','employees','projects'], 'j7'],
 [['order_items','products'], 'j8'],
 [['projects','assignments'], 'j9'],
 [['departments','products'], 'j11'],
 [['products','order_items'], 'u4'],
 [['employees','assignments'], 'u8'],
 [['customers','departments'], 'set1 set2 set3'],
 [['departments','customers'], 'set4'],
 [['employees','customers'], 'set6'],
 [['projects','employees'], 'set8'],
 [['assignments'], 'd8'],
 [['order_items','orders','customers'], 'cte3'],
 [[], 'cte4 cte8 sc3 sc8'],
 [['orders','customers'], 'cte7 i12'],
 [['assignments','employees'], 'cte9'],
 [['products','order_items','orders'], 'i2 i7'],
 [['customers','orders','order_items'], 'i3 i9'],
 [['orders','order_items'], 'i4 i8'],
 [['order_items','products','orders'], 'i11'],
];
export const QUESTION_TABLE_CONTEXT: ReadonlyMap<string,readonly string[]> = new Map(
 GROUPS.flatMap(([tables,ids])=>ids.split(' ').map(id=>[id,tables] as const))
);
export const questionTables=(questionId:string):readonly string[]|undefined=>QUESTION_TABLE_CONTEXT.get(questionId);

// Supplement SQLite's original diagnostic without revealing a reference query.
export function schemaErrorHint(messages:readonly string[], relevant:readonly string[] = []):string|undefined{
 const available=relevant.length?relevant.join(', '):'the practice database schema';
 for(const message of messages){
  const missingColumn=message.match(/no such column:\s*([^\s,;)]+)/i);
  if(missingColumn){
   const column=missingColumn[1].split('.').pop()?.replace(/["'`\[\]]/g,'');
   const matches=TABLES.filter(t=>t.columns.some(c=>c.toLowerCase()===column?.toLowerCase()));
   if(matches.length){
    const inQuestion=matches.filter(t=>relevant.includes(t.name));
    const names=(inQuestion.length?inQuestion:matches).map(t=>t.name).join(', ');
    return `The column ${column} exists in ${names}. Check that your FROM or JOIN includes the correct table and that your table aliases match.`;
   }
   return `Check the column spelling and table aliases. Inspect the available columns in ${available}.`;
  }
  if(/no such table:/i.test(message))return `Check the table name. Inspect ${available} using the database explorer. If you created a table in an earlier run, remember that each run starts with a fresh database.`;
 }
 return undefined;
}

// Skip comments, quoted identifiers, and blob literals. Inspect SQL string
// values only, not the case of keywords or identifiers.
function textLiterals(sql:string):string[]{
 const tokens=sql.matchAll(/--[^\n]*(?:\n|$)|\/\*[\s\S]*?(?:\*\/|$)|"(?:[^"]|"")*"|\x60(?:[^\x60]|\x60\x60)*\x60|\[[^\]]*\]|\b[xX]'(?:[^']|'')*'|'(?:[^']|'')*'/g);
 return [...tokens].map(m=>m[0]).filter(token=>token.startsWith("'")).map(token=>token.slice(1,-1).replace(/''/g,"'"));
}

export function textCaseHint(sql:string,reference:string,relevant:readonly string[]=[]):string|undefined{
 const expected=new Set(textLiterals(reference));
 const entered=new Set(textLiterals(sql));
 for(const value of entered){
  if(expected.has(value)||!/^[\x20-\x7E]+$/.test(value))continue;
  for(const table of TABLES.filter(t=>relevant.includes(t.name))){
   for(const row of table.rows){
    for(const [column,stored] of row.entries()){
     if(typeof stored==='string'&&expected.has(stored)&&value!==stored&&value.toLowerCase()===stored.toLowerCase()){
      return "Possible capitalization mismatch: you entered "+JSON.stringify(value)+", but "+table.name+"."+table.columns[column]+" contains "+JSON.stringify(stored)+". SQLite text comparisons are case-sensitive by default. Match the stored spelling, or use LOWER(column) with lowercase values or COLLATE NOCASE on the column for ASCII case-insensitive filters.";
     }
    }
   }
  }
 }
 return undefined;
}
