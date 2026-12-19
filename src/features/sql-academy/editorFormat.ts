import { format } from 'sql-formatter';

export function formatSqlQuery(source:string):string {
 return format(source,{language:'sqlite',keywordCase:'upper',tabWidth:2,linesBetweenQueries:1});
}
