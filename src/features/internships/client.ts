import { auth } from '@/lib/firebase';

export const stages = ['submitted','under_review','shortlisted','selected','active','completed','rejected','withdrawn'] as const;
export type Stage = typeof stages[number];
export const labels: Record<Stage,string> = { submitted:'Submitted',under_review:'Under review',shortlisted:'Shortlisted',selected:'Selected',active:'In progress',completed:'Completed',rejected:'Not selected',withdrawn:'Withdrawn' };
export const nextStages: Record<Stage,Stage[]> = {submitted:['under_review','rejected'],under_review:['shortlisted','rejected'],shortlisted:['selected','rejected'],selected:['active','rejected'],active:['completed','withdrawn'],completed:[],rejected:[],withdrawn:[]};
export const kinds=['offer','completion','certificate'] as const;
export type Kind=typeof kinds[number];
export const documentLabels:Record<Kind,string>={offer:'Offer letter',completion:'Completion letter',certificate:'Internship certificate'};
export type DocumentRecord={state:'draft'|'issued'; id:string; kind?:Kind; candidate?:string; title?:string; organization?:string; startDate?:string; endDate?:string; mentor?:string; signatory?:string; designation?:string; details?:string; mode?:string; issuedAt?:string};
export type Internship={id:string;name:string;email:string;role:string;title:string;team:string;status:Stage;progress:number;mentor:string;startDate:string;endDate:string;publicNote:string;internalNote?:string;education?:string;availability?:string;motivation?:string;portfolio?:string;createdAt:string;updatedAt:string;version?:string;history:{status:Stage;at:string}[];documents:Partial<Record<Kind,DocumentRecord>>};
export type Access={owner:boolean;admin:boolean;unlocked:boolean;configured:boolean};
export type RecordPage={records:Internship[];cursor:string|null};
export async function request<T>(action:string,body?:Record<string,unknown>,cursor?:string|null,adminMode=false):Promise<T>{
 const user=auth.currentUser;if(!user&&!adminMode)throw new Error('Sign in to PrepTrackOS first.');
 const query=new URLSearchParams({action});if(adminMode)query.set('admin','1');if(cursor)query.set('cursor',cursor);
 const token=await user?.getIdToken(action==='access');const response=await fetch('/api/internships?'+query,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},credentials:'same-origin',cache:'no-store',...(body?{body:JSON.stringify({action,...body})}:{})});
 const data=await response.json().catch(()=>null);if(auth.currentUser?.uid!==user?.uid)throw new Error('Account changed. Please reopen the internship portal.');if(!response.ok)throw new Error(data?.error||'Internship service is unavailable.');
 return data as T;
}
export const adminRequest=<T>(action:string,body?:Record<string,unknown>,cursor?:string|null)=>request<T>(action,body,cursor,true);
export async function lockPortal(){const token=await auth.currentUser?.getIdToken();const r=await fetch('/api/internships',{method:'DELETE',headers:token?{Authorization:'Bearer '+token}:{},credentials:'same-origin'});if(!r.ok)throw new Error('Could not lock the portal. Sign out to end the account session.')}
export async function downloadDocument(id:string,kind:Kind,adminMode=false){const user=auth.currentUser;if(!user&&!adminMode)throw new Error('Sign in first.');const token=await user?.getIdToken();const r=await fetch('/api/internships?'+new URLSearchParams({action:'document',id,kind,...(adminMode?{admin:'1'}:{})}),{headers:token?{Authorization:'Bearer '+token}:{},credentials:'same-origin',cache:'no-store'});if(!r.ok){const v=await r.json().catch(()=>null);throw new Error(v?.error||'This document is not available.')}const blob=await r.blob();if(!adminMode&&auth.currentUser?.uid!==user?.uid)throw new Error('Account changed. Download canceled.');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=documentLabels[kind].toLowerCase().replace(/ /g,'-')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export const getError=(e:unknown)=>e instanceof Error?e.message:'Something went wrong. Please try again.';
