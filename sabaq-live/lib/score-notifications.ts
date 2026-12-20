// Persist event IDs, not a timestamp cursor: two awards can have the same time,
// and overlapping polls can arrive out of order.
export function collectScoreNotifications(events:any[],runId:string,seen:Set<string>,serverTime:number){
 const fresh=events.filter(e=>e.run_id===runId&&!seen.has(e.id)).sort((a,b)=>a.sequence-b.sequence);
 const recent:any[]=[];
 for(const event of fresh){if(seen.has(event.id))continue;seen.add(event.id);const age=serverTime-event.created;if(age>=-5000&&age<30000)recent.push(event);}
 return recent;
}
