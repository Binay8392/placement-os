import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { handleRequest, type Request } from './engine';
const engine=initSqlJs({locateFile:()=>wasmUrl});
self.onmessage=async (event:MessageEvent<Request>)=>{
 try{self.postMessage(handleRequest(await engine,event.data,progress=>self.postMessage(progress)));}
 catch(error){self.postMessage({error:error instanceof Error?error.message:String(error),elapsedMs:0});}
};
