"use client"
import {colors} from "./Unlock"
import {useState,type CSSProperties} from "react"
import {Activity,Award,ChartNoAxesColumn,Check,ChevronLeft,ChevronRight,Clock3,Flame,Goal,LockKeyhole,Medal,Mountain,Orbit,Rocket,Snowflake,Star,Trophy,Zap} from "lucide-react"
import {asDate,asDay,dateLong,FIRST,format,monday,range,repsText,summarize} from "@/lib/challenge"
type Stats=ReturnType<typeof summarize>
export type ProfileStats=Pick<Stats,"total"|"hits"|"streak"|"best"|"peak"|"bestSet"|"warmup">
type Props={now:number,s:Stats,onSelect:(n:number)=>void}
export const weekdays=["Mo","Di","Mi","Do","Fr","Sa","So"]
export function Days({days,now,s,onSelect,month}:{days:number[],month?:number}&Props){
  return <div className={'days'+(month!==undefined?' month':'')}>
    {weekdays.map(d=><span key={d} className="day-label">{d}</span>)}
    {days.map(n=>{
      if(month!==undefined && asDate(n).getUTCMonth()!==month)return <span key={n}/>
      const isToday=n===now,done=s.done.has(n),ice=s.frozen.has(n),some=s.totals[n]>0;
      const desc=done?"Ziel erreicht":ice?"Eingefroren":some?repsText(s.totals[n]):""
      return <button key={n} className={['day',done?'hit':ice?'icy':some?'some':'',isToday?'current':''].join(' ')} disabled={n<FIRST||n>now}
        aria-label={dateLong(n)+(desc?", "+desc:"")} aria-current={isToday?"date":undefined} onClick={()=>onSelect(n)}>
        <span>{month===undefined && done?<Check strokeWidth={3} size={20}/>:ice && month===undefined?<Snowflake size={20}/>:asDate(n).getUTCDate()}</span>
      </button>
    })}
  </div>
}
export function History({now,s,onSelect}:Props){
  const currentMonth=asDate(now).getUTCMonth()+12*asDate(now).getUTCFullYear()
  const [offset,setOffset]=useState(0)
  const index=Math.min(currentMonth+offset,currentMonth)
  const start=asDay(new Date(Date.UTC(Math.floor(index/12),index%12,1)))
  const next=asDay(new Date(Date.UTC(Math.floor(index/12),index%12+1,1)))
  const days=range(Math.ceil((next-monday(start))/7)*7,monday(start))
  const pastWeek=range(Math.min(7,now-(now<0?FIRST:0)+1),Math.max(now<0?FIRST:0,now-6))
  const max=Math.max(1,...pastWeek.map(d=>s.totals[d]||0))
  const from=now<0?FIRST:0
  return <div className="history content-in">
    <article className="glass calendar-card">
      <div className="section-head"><h2>{format(start,{month:'long',year:'numeric'})}</h2>
      <div className="actions"><button className="icon-btn small" aria-label="Voriger Monat" disabled={start<=FIRST} onClick={()=>setOffset(offset-1)}><ChevronLeft/></button>
      <button className="icon-btn small" aria-label="Nächster Monat" disabled={index>=currentMonth} onClick={()=>setOffset(offset+1)}><ChevronRight/></button></div></div>
      <Days days={days} month={index%12} now={now} s={s} onSelect={onSelect}/>
      <div className="legend"><span>Erreicht</span><span>Begonnen</span><span>Freeze</span></div>
      <p className="subtle">Tippe auf einen Tag, um Sätze anzusehen oder nachzutragen.</p>
    </article>
    <div className="stack">
      <article className="glass metrics">
        <h2>{now<0?"Dein Warm-up":"Dein Jahr 2027"}</h2>
        <div className="metric-list">
          {[[Activity,"Liegestütze",s.total],[Goal,"Tagesziele",s.hits],[Flame,"Bester Streak",s.best],[Trophy,"Tagesrekord",s.peak]].map(([Icon,label,val]:any)=>
          <div className="metric" key={label}><div><Icon size={17}/>{label}</div><b>{val.toLocaleString("de-DE")}</b></div>)}
        </div>
      </article>
      <article className="glass chart">
        <h2>Letzte 7 Tage</h2>
        <div className="bars">
        {range(7,now-6).map(n=><button key={n} disabled={n<from} onClick={()=>onSelect(n)} aria-label={dateLong(n)+", "+repsText(s.totals[n]||0)}>
          <div><i style={{height:Math.max(4,(s.totals[n]||0)*93/max)+'px'}}><b>{n<from?"–":s.totals[n]||0}</b></i></div>
          <span>{weekdays[(asDate(n).getUTCDay()+6)%7]}</span>
        </button>)}
        </div>
      </article>
    </div>
  </div>
}
export function getBadges(s:ProfileStats,now:number) {
  const best=now<0?0:s.best,total=now<0?0:s.total,peak=now<0?0:s.peak
  return [
    {label:"Aufgewärmt",desc:"10 im Warm-up",v:s.warmup,goal:10,Icon:Zap},
    {label:"Los geht’s",desc:"1 Tagesziel erreicht",v:now<0?0:s.hits,goal:1,Icon:Rocket},
    {label:"Hattrick",desc:"3 Tage Streak",v:best,goal:3,Icon:Flame},
    {label:"Dreistellig",desc:"100 insgesamt",v:total,goal:100,Icon:Star},
    {label:"Im Flow",desc:"7 Tage Streak",v:best,goal:7,Icon:Orbit},
    {label:"Viertelstrecke",desc:"25 an einem Tag",v:peak,goal:25,Icon:Award},
    {label:"Drangeblieben",desc:"30 Tage Streak",v:best,goal:30,Icon:Clock3},
    {label:"Tausender",desc:"1.000 insgesamt",v:total,goal:1000,Icon:Medal},
    {label:"Halbzeit",desc:"50 an einem Tag",v:peak,goal:50,Icon:ChartNoAxesColumn},
    {label:"Gipfelstürmer",desc:"10.000 insgesamt",v:total,goal:10000,Icon:Mountain},
    {label:"Unaufhaltsam",desc:"100 Tage Streak",v:best,goal:100,Icon:Flame},
    {label:"PushTo100",desc:"100 an einem Tag",v:peak,goal:100,Icon:Trophy}
  ]
}
export function Achievements({s,now,compact=false,onReplay}:{s:ProfileStats,now:number,compact?:boolean,onReplay?:(b:ReturnType<typeof getBadges>[number],i:number)=>void}){
  const badges=getBadges(s,now)
  return <article className={compact?"member-awards":"glass awards content-in"}>
    <div className="section-head"><h2>{compact?"Abzeichen":"Deine Erfolge"}</h2><span className="tag">{badges.filter(b=>b.v>=b.goal).length} von {badges.length}</span></div>
    {!compact&&now<0&&<p className="subtle">Hol dir jetzt das Warm-up-Abzeichen. Die Jahreswertung startet am 1. Januar.</p>}
    {onReplay&&badges.some(b=>b.v>=b.goal)&&<p className="subtle">Tippe auf eine freigeschaltete Medaille, um die Animation erneut zu sehen.</p>}
    <div className="badge-grid">
    {badges.map(({label,desc,v,goal,Icon},i)=><div className={'badge tone'+i%4+(v>=goal?' won':'')} key={label} style={v>=goal?{"--tint":colors[i]} as CSSProperties:undefined}>
      {v>=goal?onReplay?<button className="medallion medal-core" aria-label={label+" erneut ansehen"} onClick={()=>onReplay(badges[i],i)}><Icon strokeWidth={1.7}/></button>:<div className="medallion medal-core"><Icon strokeWidth={1.7}/></div>:<div className="medallion"><Icon strokeWidth={2.2}/></div>}
      <strong>{label}</strong><span>{desc}</span>
      {v>=goal?<small><Check size={14}/> Freigeschaltet</small>:<small><LockKeyhole size={12}/>{v.toLocaleString('de-DE')} / {goal.toLocaleString('de-DE')}</small>}
    </div>)}
    </div>
  </article>
}
