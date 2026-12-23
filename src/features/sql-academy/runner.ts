import type { Request } from './engine';
import { SQL_TEST_CASE_COUNT } from './database';
import { createSqlRunner,type SqlRunStatus } from './runnerClient';

const runner=createSqlRunner(()=>new Worker(new URL('./sql.worker.ts',import.meta.url),{type:'module'}),SQL_TEST_CASE_COUNT);
export function prepareSqlEngine(){runner.prepare();}
export function disposeSqlEngine(){runner.dispose();}
export function executeSql(request:Request,onStatus?:(status:SqlRunStatus)=>void,signal?:AbortSignal){
 return runner.execute(request,{onStatus,signal});
}
export type { SqlRunStatus } from './runnerClient';
