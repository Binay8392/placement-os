import { activityId, type ActivityInput } from './activity';
import { stats, type Session } from '@/features/cloud-computing/testEngine';
import type { AptitudeAttempt } from '@/features/aptitude/types';
import type { AssessmentAttempt } from '@/features/coding-lab/types';
import type { GameResult } from '@/features/game-arena/types';

const date=(value:string)=>Number.isFinite(Date.parse(value))?Date.parse(value):null;
export function cloudActivity(s:Session):ActivityInput {
 const p=stats(s);
 return {id:activityId('cloud',s.id),section:'cloud',kind:'test',item:s.id,title:'Cloud computing test',at:s.finishedAt,attempted:p.answered,correct:p.correct,score:p.score};
}
export function aptitudeActivity(a:AptitudeAttempt):ActivityInput {
 return {id:activityId('aptitude',a.attemptId),section:'aptitude',kind:a.mode==='practice'||a.mode==='review'?'practice':'test',item:a.attemptId,title:'Aptitude '+(a.mode==='practice'?'practice':'assessment'),at:date(a.completedAt),attempted:a.correct+a.incorrect,correct:a.correct,score:a.accuracy};
}
export function codingActivity(a:AssessmentAttempt):ActivityInput {
 return {id:activityId('coding-assessment',a.id),section:'coding-lab',kind:'test',item:a.id,title:'Coding Lab assessment',at:date(a.completedAt),attempted:a.totalProblems,correct:a.passedProblems,score:a.score,solvedIds:Object.values(a.problemAttempts??{}).filter(p=>p.status==='ACCEPTED').map(p=>p.problemId)};
}
export function gameActivity(a:GameResult):ActivityInput {
 return {id:activityId('game',a.attemptId),section:'games',kind:'test',item:a.attemptId,title:'Game Arena challenge',at:date(a.completedAt),attempted:a.correct+a.incorrect,correct:a.correct,score:a.accuracy};
}
export function communicationActivity(a:{type:string;level:number;score:number|null;date:string;supported:boolean}):ActivityInput {
 return {id:activityId('communication',a.date,a.type,String(a.level)),section:'communication',kind:'practice',item:a.type,title:'Communication · '+a.type,at:date(a.date),attempted:1,score:a.score,assisted:a.supported,correct:null};
}
export function videoActivity(id:string,title:string,at:number|null):ActivityInput {
 return {id:activityId('dsa-completed',id),section:'dsa',kind:'lesson',item:id,title,at};
}
