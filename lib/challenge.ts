export type Entry = {id:string,day:number,kind:"set"|"ice"|"roll",reps:number,created:number}
export type Data = {plan:number[], rows:Entry[]}
export type Mutation = {type:"add", row:Entry} | {type:"remove", id:string}
export const DAY = 86400000, START = Date.UTC(2027,0,1), FIRST = -4, LAST = 364;
export const asDate=(n:number)=> new Date(START+n*DAY)
export const asDay=(d:Date)=> Math.round((d.getTime()-START)/DAY)
export const format=(day:number,opt:Intl.DateTimeFormatOptions={day:"numeric",month:"long"})=>asDate(day).toLocaleDateString("de-DE",{...opt,timeZone:"UTC"})
export const dateLong=(day:number)=>format(day,{weekday:"long",day:"numeric",month:"long"})
export const dateShort=(day:number)=>format(day,{day:"2-digit",month:"2-digit"})
export function today(date=new Date()){
  const [m,d,y]=new Intl.DateTimeFormat("en-US",{timeZone:"Europe/Berlin",year:"numeric",month:"numeric",day:"numeric"}).format(date).split("/").map(Number);
  return Math.round((Date.UTC(y,m-1,d)-START)/DAY);
}
export const clampDay=(n:number)=>Math.max(FIRST,Math.min(LAST,n))
export const week=(n:number)=>Math.max(0,Math.min(51,Math.floor(n/7)))
export const goal=(plan:number[],day:number)=>plan[week(day)]??10
export const monday=(n:number)=>n-(asDate(n).getUTCDay()+6)%7
export const daysText=(n:number)=>n===1?"1 Tag":n+" Tage"
export const repsText=(n:number)=>n===1?"1 Liegestütz":n+" Liegestütze"
export const range=(n:number,start=0)=>Array.from({length:n},(_,i)=>i+start)

// Shuffle a fixed pool so every weekly step is possible and the final total is invariant.
export function makePlan(rng=Math.random){
  const pool = [...Array(22).fill(1),...Array(19).fill(2),...Array(10).fill(3)];
  const plan=[10]
  while(pool.length) {
    const [step]=pool.splice(Math.floor(rng()*pool.length),1)
    plan.push(plan[plan.length-1]+step)
  }
  return plan
}
export function update(s:Data, m:Mutation):Data {
  if(m.type==="remove")return {...s,rows:s.rows.filter(r=>r.id!==m.id || r.kind==="roll")}
  if(s.rows.some(r=>r.id===m.row.id))return s
  return {...s,rows:[...s.rows,m.row]}
}
export function summarize(data:Data,now:number) {
  const end=clampDay(now)
  const progress:Record<number,number>={}
  const totals:Record<number,number>={}, ice=new Set<number>(), rolls=new Set<number>()
  for(const row of data.rows){
    if(row.kind==="set"){
      totals[row.day]=(totals[row.day]||0)+row.reps
      // Preserve days completed before the single-set rule on 2 Jan 2027.
      progress[row.day]=row.day<1?totals[row.day]:Math.max(progress[row.day]||0,row.reps)
    }
    if(row.kind==="ice")ice.add(row.day)
    if(row.kind==="roll")rolls.add(week(row.day))
  }
  const done=new Set<number>(), frozen=new Set<number>(), spent=new Set<number>()
  let streak=0, best=0, total=0, hits=0, peak=0, bestSet=0
  for(let day=FIRST;day<=end;day++){
    // The four practice days never affect the challenge.
    if(day===0){streak=0;best=0;total=0;hits=0;peak=0;spent.clear()}
    const reps=totals[day]||0, id=week(day)
    total+=reps
    peak=Math.max(peak,reps)
    if(progress[day]>=goal(data.plan,day)){
      done.add(day); hits++; streak++; best=Math.max(best,streak)
    }else if(day<now || ice.has(day)){
      if(streak>0 && !spent.has(id) && !frozen.has(day-1)){
        frozen.add(day); spent.add(id)
      }else if(day<now) streak=0
    }
  }
  const available=!spent.has(week(end))
  const canFreeze=available&&streak>0&&!done.has(now)&&!frozen.has(now-1)&&now<=LAST
  for(const row of data.rows)if(row.kind==="set"&&row.day<=end&&(end<0||row.day>=0))bestSet=Math.max(bestSet,row.reps)
  const warmup=Math.max(...range(4,FIRST).map(n=>totals[n]||0))
  return {warmup,bestSet,progress,totals,done,ice,frozen,rolls,streak,best,total,hits,peak,available,canFreeze}
}

// A common weekly reference keeps each player's random dice plan out of scoring.
export const dailyLimit=(day:number)=>10+Math.round(90*week(day)/51)
// Period 0 is the annual board; periods 1–4 are the calendar quarters.
export const seasonIndex=(day:number)=>1+Number(day>=90)+Number(day>=181)+Number(day>=273)
export const bonusHundredths=[0,25,33,50,100] as const
function creditHundredths(reps:number,day:number){
  const limit=dailyLimit(day)
  return Math.min(reps,limit)*100+
    Math.min(Math.max(0,reps-limit)*bonusHundredths[seasonIndex(day)],50*limit)
}
export function credited(reps:number,day:number){
  return creditHundredths(reps,day)/100
}
export function leagueTotals(totals:Record<number,number>,now:number){
  const cents=[0,0,0,0,0]
  let days=0
  for(const [key,reps] of Object.entries(totals)){
    const day=Number(key)
    if(day<0||day>now||day>LAST||!reps)continue
    days++
    const season=seasonIndex(day)
    const credit=creditHundredths(reps,day)
    cents[0]+=credit
    cents[season]+=credit
  }
  return {credits:cents.map(n=>n/100),days,xp:Math.floor(cents[0]/100)+days*20}
}
