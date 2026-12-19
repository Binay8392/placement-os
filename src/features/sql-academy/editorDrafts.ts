export const MAX_SQL_LENGTH=20000;

function draftKey(uid:string,id:string){return `preptrack-sql-draft-v1:${encodeURIComponent(uid)}:${encodeURIComponent(id)}`;}

export function readSqlDraft(uid:string,id:string):string|undefined {
 try{
  const value=localStorage.getItem(draftKey(uid,id));
  return value!==null&&value.length<=MAX_SQL_LENGTH?value:undefined;
 }catch{return undefined;}
}

export function saveSqlDraft(uid:string,id:string,value:string):boolean {
 if(value.length>MAX_SQL_LENGTH)return false;
 try{localStorage.setItem(draftKey(uid,id),value);return true;}catch{return false;}
}
