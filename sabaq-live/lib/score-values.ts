export const SCORE_LIMIT=10;
export function clampScore(value:number){return Math.min(SCORE_LIMIT,Math.max(0,Number(value)||0));}
export function scoreForPupil(userId:string,answers:any[],summary?:any){
 if(summary?.totalsByUser&&Object.prototype.hasOwnProperty.call(summary.totalsByUser,userId))return clampScore(summary.totalsByUser[userId]);
 const earned=clampScore(answers.filter(a=>a.user_id===userId).reduce((sum,a)=>sum+(Number(a.score)||0),0));
 return clampScore(earned+(Number(summary?.bonusByUser?.[userId])||0));
}

export function mergeScoreSummaries(previous:any,next:any){
 if(!previous||!next)return next||previous;
 if(previous.runId!==next.runId)return next;
 const result={...next,bonusByUser:{...next.bonusByUser},totalsByUser:{...next.totalsByUser},revisionsByUser:{...next.revisionsByUser}};
 for(const uid of Object.keys(previous.revisionsByUser||{}))if(previous.revisionsByUser[uid]>(next.revisionsByUser?.[uid]||0)){
  result.revisionsByUser[uid]=previous.revisionsByUser[uid];result.bonusByUser[uid]=previous.bonusByUser[uid];result.totalsByUser[uid]=previous.totalsByUser[uid];
 }
 return result;
}
