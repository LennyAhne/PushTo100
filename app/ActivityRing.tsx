"use client"
import {useState,useEffect,useRef} from "react"
import {Check,Snowflake} from "lucide-react"

function PushUp(){
  return <svg className="athlete" aria-hidden="true" viewBox="0 0 64 34" fill="currentColor">
    <g className="move"><circle cx="53.9" cy="8.5" r="5.6"/>
    <path d="M5 25.2 23 17l16.7-9c2.6-1.3 5.3-.6 6.4 1.8 1.3 2.7.2 5.2-2.8 6.3L26.1 23 8.3 29.5a3 3 0 0 1-3.3-4.3Z"/>
    </g>
    <path fill="none" stroke="currentColor" strokeWidth="4.9" strokeLinecap="round" strokeLinejoin="round" d="M42 13.5 39.5 21 46 29h5M7 27l-3.4 3"/>
    <path d="M40 11.6h4l-2 5h-3z"/>
  </svg>
}

function useCounter(n:number,reduce:boolean){
  const [value,setValue]=useState(n)
  const ref=useRef(n)
  useEffect(()=>{
    const from=ref.current, start=performance.now()
    if(reduce || from===n){ref.current=n;setValue(n);return}
    let frame=0
    const draw=(t:number)=>{
      const progress=Math.min(1,Math.max(0,(t-start)/420))
      ref.current=Math.round(from+(n-from)*(1-(1-progress)**3))
      setValue(ref.current)
      if(progress<1)frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return()=>cancelAnimationFrame(frame)
  },[n,reduce])
  return value
}
export function ActivityRing({count,best,target,frozen,onClick,reduced}:{count:number,best:number,target:number,frozen:boolean,onClick:()=>void,reduced:boolean}){
  const num=useCounter(count,reduced)
  const current=Math.min(best/target,1),finished=best>=target
  return <button className={'ring'+(finished?' finished':'')+(frozen?' frozen':'')} onClick={onClick} aria-label={count+" von "+target+" Liegestützen insgesamt. Bester Satz: "+best+". Sätze anzeigen"}>
    <svg viewBox="0 0 320 320" className="track" aria-hidden="true">
      <defs>
        <linearGradient id="glass" x1="0" x2="0.88" y1="0.12" y2="0.85">
          <stop stopColor="#47b9fb"/><stop offset=".23" stopColor="#92dcff"/><stop offset=".5" stopColor="#579dfd"/><stop offset=".74" stopColor="#4c82ff"/><stop offset="1" stopColor="#9487ff"/>
        </linearGradient>
        <radialGradient id="polish">
          <stop offset=".78" stopColor="#84b4fb" stopOpacity=".08"/>
          <stop offset=".816" stopColor="#fff" stopOpacity=".75"/>
          <stop offset=".848" stopColor="white" stopOpacity=".24"/>
          <stop offset=".92" stopColor="white" stopOpacity=".06"/>
          <stop offset=".975" stopColor="#fff" stopOpacity=".65"/>
          <stop offset="1" stopColor="#b3cfff" stopOpacity=".15"/>
        </radialGradient>
        <linearGradient id="run" x1="0.5" y1="0" x2="0.6" y2="1">
          <stop stopColor="#0d6dfd"/><stop offset=".55" stopColor="#258cff"/><stop offset="1" stopColor="#414bfa"/>
        </linearGradient>
        <linearGradient id="refract" x1="0.06" y1="0" x2=".95" y2="1">
          <stop stopColor="white"/><stop offset=".34" stopColor="#fff" stopOpacity=".15"/><stop offset=".72" stopColor="#fff"/><stop offset="1" stopColor="#fff" stopOpacity=".28"/>
        </linearGradient>
      </defs>
      <circle cx="160" cy="160" r="142" stroke="url(#glass)" strokeWidth="26" fill="none" opacity=".89"/>
      <circle cx="160" cy="160" r="155" fill="url(#polish)" stroke="url(#refract)" strokeWidth="1.5"/>
      <circle cx="160" cy="160" r="129" stroke="white" strokeWidth="1.3" fill="none" opacity=".89"/>
      <circle cx="160" cy="160" r="153" fill="none" stroke="url(#refract)" strokeWidth="1.8"/>
      <circle cx="160" cy="160" r="142" pathLength="100" stroke={finished?"#16b991":"url(#run)"} strokeWidth="26" fill="none" strokeLinecap="round" strokeDasharray="100 100" strokeDashoffset={100-current*100} transform="rotate(-90 160 160)" className="progress" opacity={current?1:0}/>
      <circle cx="160" cy="160" r="133" pathLength="100" stroke="white" opacity={current?.28:0} strokeWidth="2" fill="none" strokeDasharray="100 100" strokeDashoffset={100-current*100} transform="rotate(-90 160 160)" className="progress"/>
    </svg>
    <span className="inner-dial"></span>
    <span className="pinwrap" style={{transform:'rotate('+(current*360)+'deg)'}}><span className="pin"/></span>
    <span className="readout">
      <span className="symbol" key={count}>{finished?<Check strokeWidth={3.5}/>:frozen?<Snowflake/>:<PushUp/>}</span>
      <span className={'amount'+(count>99||target===100?" compact":"")+(count>999?" tiny":"")}><strong>{num.toLocaleString("de-DE")}</strong><span className="slash">/</span><span>{target}</span></span>
      <span className="unit">{finished?"Ziel erreicht!":frozen?"Eingefroren":"Bester Satz · "+best}</span>
    </span>
  </button>
}
