import { loadSqlEngine } from './wasmLoader';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { handleRequest, type Request } from './engine';
import type { WorkerMessage } from './runnerClient';

const send=(message:WorkerMessage)=>self.postMessage(message);
void loadSqlEngine(wasmUrl).then(SQL=>{
 self.onmessage=(event:MessageEvent<Request>)=>{
  try{send({kind:'result',result:handleRequest(SQL,event.data,send,send)});}
  catch{send({kind:'result',result:{error:'The local SQLite engine encountered an internal problem. Retry the operation.',errorCode:'engine-crash',elapsedMs:0}});}
 };
 send({kind:'ready'});
}).catch(()=>{
 send({kind:'engine-error',message:'SQLite failed to download or initialize. Check your connection, refresh the page, then retry. Your SQL has not run.'});
});
