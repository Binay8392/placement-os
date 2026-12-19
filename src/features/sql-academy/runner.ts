import type { Request, Response, CheckProgress } from './engine';
export function executeSql(request:Request,onProgress?:(progress:CheckProgress)=>void):Promise<Response>{
 return new Promise(resolve=>{
  let worker:Worker;
  try{worker=new Worker(new URL('./sql.worker.ts',import.meta.url),{type:'module'});}
  catch{return resolve({elapsedMs:0,error:'The local SQL engine could not start in this browser.'});}
  let settled=false;
  const checking=request.kind==='check';
  let progress:CheckProgress|undefined;
  const finish=(result:Response)=>{if(settled)return;settled=true;clearTimeout(timer);worker.terminate();resolve(result);};
  const timer=setTimeout(()=>finish({elapsedMs:0,error:checking
   ?`Test run timed out after 30 seconds${progress?` (${progress.completed}/${progress.total} cases completed)`:''}. Try simplifying your query, especially expensive joins or recursive CTEs.`
   :'Query timed out after 8 seconds. Check joins, expensive expressions or recursive CTE termination.'}),checking?30000:8000);
  worker.onmessage=(event:MessageEvent<Response|CheckProgress>)=>{
   const data=event.data;
   if('kind' in data&&data.kind==='progress'){progress=data;onProgress?.(data);return;}
   finish(data as Response);
  };
  worker.onerror=()=>finish({elapsedMs:0,error:'The SQL engine could not load or ran out of resources. Retry on a supported browser.'});
  worker.onmessageerror=()=>finish({elapsedMs:0,error:'The database could not return its results.'});
  try{worker.postMessage(request);}catch{finish({elapsedMs:0,error:'Could not send query to the local engine.'});}
 });
}
