export function lessonQrDisplay(setting:any,lesson:any){
 if(!lesson||lesson.status!=='running'||!lesson.join_token)return null;
 return {visible:setting?.runId===lesson.run_id&&setting?.visible===true,runId:lesson.run_id,updated:Number(setting?.updated)||0};
}
