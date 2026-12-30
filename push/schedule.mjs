const dayMs=86400000, origin=Date.UTC(2027,0,1)
const clock=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Berlin",hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric"})
function localMinute(t){
  const p=Object.fromEntries(clock.formatToParts(t).map(x=>[x.type,+x.value]))
  return (Date.UTC(p.year,p.month-1,p.day)-origin)/60000+p.hour*60+p.minute
}
// Resolve Berlin wall times including DST. Spring's missing hour moves to 03:xx.
function instant(day,time){
  const [h,m]=time.split(":").map(Number)
  const target=day*1440+h*60+m
  let t=origin+target*60000-7200000
  for(let i=0;i<2;i++)t+=Math.max(0,target-localMinute(t))*60000
  return t
}
export function next(plan,after,sent={}){
  const first=Math.max(-4,Math.floor(localMinute(after)/1440))
  for(let day=first;day<=364;day++){
    const choices=[]
    function add(kind,time){
      if(!time||sent[kind]>=day)return
      const at=instant(day,time)
      if(at>after)choices.push({day,kind,at})
    }
    if(day!==plan.skip){
      add("daily",plan.daily)
      if(day>=0&&day<=plan.warnUntil)add("streak",plan.streak)
    }
    if(day>=0&&day%7===0&&day<357&&day/7!==plan.rolled)add("roll",plan.roll)
    if(choices.length){
      choices.sort((a,b)=>a.at-b.at)
      return {day,at:choices[0].at,kinds:choices.filter(x=>x.at===choices[0].at).map(x=>x.kind)}
    }
    if(!plan.daily&&(!plan.streak||day>=plan.warnUntil)&&!plan.roll)return null
  }
  return null
}
export function valid(plan){
  return plan&&["daily","streak","roll"].every(k=>plan[k]===null||typeof plan[k]==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(plan[k]))&&
    ["skip","warnUntil","rolled"].every(k=>Number.isInteger(plan[k])&&plan[k]>=-10&&plan[k]<=366)
}
export function validAddress(sub){
  try{
    const u=new URL(sub.endpoint)
    return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&
      (u.hostname==="web.push.apple.com"||u.hostname==="fcm.googleapis.com"&&u.pathname.startsWith("/fcm/send/")||u.hostname==="updates.push.services.mozilla.com")&&
      /^[\w-]{87}$/.test(sub.keys.p256dh)&&/^[\w-]{22}$/.test(sub.keys.auth)
  }catch{return false}
}
