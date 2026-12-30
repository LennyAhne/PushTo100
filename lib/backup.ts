import type {Data,Entry} from "./challenge"

export type Preferences={motion:boolean,vibrate:boolean,tilt:boolean}
export function backupFile(data:Data,preferences:Preferences){
  return JSON.stringify({format:"PushTo100",version:1,year:2027,exported:new Date().toISOString(),plan:data.plan,rows:data.rows,preferences})
}
export function readBackup(source:string):Data&{preferences:Preferences}{
  if(source.length>16*1024*1024)throw Error("Die Sicherung ist zu groß.")
  const data=JSON.parse(source)
  const bad=()=>{throw Error("Keine gültige PushTo100-Sicherung für 2027.")}
  if(!data||data.format!=="PushTo100"||data.version!==1||data.year!==2027)bad()
  const {plan,rows,preferences:p}=data
  if(!Array.isArray(plan)||plan.length!==52||plan[0]!==10||plan[51]!==100||plan.some((v:number,i:number)=>!Number.isInteger(v)||(i>0&&(v-plan[i-1]<1||v-plan[i-1]>3))))bad()
  if(!Array.isArray(rows)||!p||[p.motion,p.vibrate,p.tilt].some(v=>typeof v!=="boolean"))bad()
  const ids=new Set<string>()
  const entries=rows.map(({id,kind,day,created,reps}:Entry)=>{
    if(typeof id!=="string"||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||ids.has(id))bad()
    if(!Number.isInteger(day)||day< -4||day>364||!Number.isSafeInteger(created)||created<0)bad()
    if(!["roll","set","ice"].includes(kind)||!Number.isInteger(reps)||(kind==="set"?(reps<1||reps>999):reps!==0))bad()
    if(kind==="roll"&&(day<0||day>=357))bad()
    ids.add(id)
    return {id,kind,day,created,reps}
  })
  return {plan,rows:entries,preferences:{motion:p.motion,vibrate:p.vibrate,tilt:p.tilt}}
}
