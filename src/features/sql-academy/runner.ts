import type { Request, Response } from './engine';
export function executeSql(request:Request):Promise<Response>{
 return new Promise(resolve=>{
  let worker:Worker;
  try{worker=new Worker(new URL('./sql.worker.ts',import.meta.url),{type:'module'});}
  catch{return resolve({elapsedMs:0,error:'The local SQL engine could not start in this browser.'});}
  let settled=false;
  const finish=(result:Response)=>{if(settled)return;settled=true;clearTimeout(timer);worker.terminate();resolve(result);};
  const timer=setTimeout(()=>finish({elapsedMs:0,error:'Query timed out after 8 seconds. Check joins, expensive expressions or recursive CTE termination.'}),8000);
  worker.onmessage=(event:MessageEvent<Response>)=>finish(event.data);
  worker.onerror=()=>finish({elapsedMs:0,error:'The SQL engine could not load or ran out of resources. Retry on a supported browser.'});
  worker.onmessageerror=()=>finish({elapsedMs:0,error:'The database could not return its results.'});
  try{worker.postMessage(request);}catch{finish({elapsedMs:0,error:'Could not send query to the local engine.'});}
 });
}
