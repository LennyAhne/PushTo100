import {useEffect,useRef,useState} from "react"
import {RankLabel,RankGuide,tiers,tier} from "./Rank"
import {leagueTotals,today} from "../lib/challenge"
import {Camera,UserRound} from "lucide-react"
import {Achievements,type ProfileStats} from "./History"
import {KEY} from "../lib/device"
import type {summarize} from "../lib/challenge"
import type {useLeague} from "./League"

const photoKey=KEY+":photo"
async function thumbnail(file:File){
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    await img.decode()
    const canvas=document.createElement("canvas")
    canvas.width=canvas.height=256
    const size=Math.min(img.naturalWidth,img.naturalHeight)
    canvas.getContext("2d")!.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,256,256)
    return canvas.toDataURL("image/jpeg",.84)
  }finally{URL.revokeObjectURL(url)}
}
export function Profile({league,stats}:{league:ReturnType<typeof useLeague>,stats:ReturnType<typeof summarize>}){
  const {xp}=leagueTotals(stats.totals,today())
  const {board,logged,busy,note,sync}=league
  const me=board?.players.find(p=>p.pid===board.pid)
  const name=me?.name
  const shared=me?.photo
  const image=useRef<HTMLImageElement>(null)
  function share(){
    if(!image.current?.naturalWidth)return
    const canvas=document.createElement("canvas")
    canvas.width=canvas.height=96
    canvas.getContext("2d")!.drawImage(image.current,0,0,96,96)
    void sync("portrait",{photo:canvas.toDataURL("image/jpeg",.7)})
  }
  const [photo,show]=useState(()=>{try{return localStorage.getItem(photoKey)||""}catch{return ""}})
  const [error,warn]=useState(""),[loading,load]=useState(false)
  const picker=useRef<HTMLInputElement>(null)
  const [editing,edit]=useState(false)
  const until=board?.nextRename||0
  const locked=until>Date.now()
  useEffect(()=>edit(false),[name])
  async function changePhoto(file?:File){
    warn("");load(true)
    try{
      const data=file?await thumbnail(file):""
      if(data)localStorage.setItem(photoKey,data)
      else localStorage.removeItem(photoKey)
      show(data)
    }catch{warn("Bild konnte nicht gespeichert werden. Versuche ein kleineres Foto oder prüfe den Gerätespeicher.")}
    finally{load(false)}
  }
  return <section className="league content-in">
    <article className="glass league-card personal">
      <div className="identity">
        <button className="portrait" style={{borderColor:tiers[tier(xp)].color}} disabled={loading} aria-label="Profilbild auswählen" onClick={()=>picker.current?.click()}>
          {photo?<img ref={image} src={photo} alt=""/>:name?name[0].toUpperCase():<UserRound size={32}/>}<Camera size={24}/>
        </button>
        <input hidden ref={picker} type="file" accept="image/*" onChange={e=>{
          const file=e.target.files?.[0]
          if(file)void changePhoto(file)
          e.target.value=""
        }}/>
        <div><h2>{name||"Mein Profil"}</h2><RankLabel xp={xp}/>
          {name&&!locked&&!editing&&<button onClick={()=>edit(true)}>Namen ändern</button>}
          {!logged&&<small>Für einen Liganamen im Ranking anmelden.</small>}
          {locked&&<small>Änderung möglich ab {new Date(until).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"})} Uhr</small>}
        </div>
      </div>
      <p>Tippe auf das Bild, um ein privates Foto auf diesem Gerät zu wählen.</p>
      {name&&photo&&<button disabled={busy||loading} onClick={share}>{shared?"Ligabild durch dieses Foto ersetzen":"Foto für die Liga freigeben"}</button>}
      {shared&&<div className="shared-photo">
        <img src={shared} alt="Aktuelles Ligabild"/>
        <div><small>Für alle Ligamitglieder sichtbar</small>
          <button disabled={busy} onClick={()=>sync("portrait",{photo:""})}>Freigabe aufheben</button>
        </div>
      </div>}
      {photo&&<button disabled={loading} onClick={()=>changePhoto()}>Lokales Foto entfernen</button>}
      {error&&<p role="alert">{error}</p>}
      {editing&&!locked&&<form onSubmit={e=>{
        e.preventDefault()
        const next=String(new FormData(e.currentTarget).get("name")).trim()
        if(next===name)return edit(false)
        if(confirm("Als "+next+" spielen? Du kannst den Namen erst in 14 Tagen wieder ändern."))void sync("rename",{name:next})
      }}>
        <input aria-label="Neuer Benutzername" name="name" required defaultValue={name} minLength={2} maxLength={20} autoCapitalize="none" spellCheck={false}/>
        <p>2–20 Zeichen · A–Z, a–z, 0–9, Punkt, Unter- und Bindestrich. Eine Änderung alle 14 Tage.</p>
        <button className="primary" disabled={busy}>Namen speichern</button>
        <button type="button" onClick={()=>edit(false)}>Abbrechen</button>
      </form>}
      {logged&&<p role="status">{note||(!board?"Profil wird geladen …":"")}</p>}
      <RankGuide xp={xp}/>
      <Numbers stats={stats}/>
    </article>
  </section>
}

function Numbers({stats}:{stats:ProfileStats}){
  return (
      <div className="stat-trio">
        {[[stats.total,"Liegestütze"],[stats.hits,"Tagesziele"],[stats.streak,"Streak"],[stats.best,"Bester Streak"],[stats.peak,"Tagesrekord"],[stats.bestSet,"Bester Satz"]].map(([value,label])=>
          <div key={label}><strong>{value.toLocaleString("de-DE")}</strong><small>{label}</small></div>)}
      </div>
  )
}

export function MemberProfile({league,pid,day,dismiss}:{league:ReturnType<typeof useLeague>,pid:string,day:number,dismiss:()=>void}){
  const {board,busy,sync}=league
  const p=board?.players.find(player=>player.pid===pid)
  if(!board||!p)return <p>Dieses Profil ist nicht mehr verfügbar.</p>
  return <section className="member-card">
    <div className="identity">
      <div className="member-avatar" style={{borderColor:tiers[tier(p.xp??0)].color}}>{p.photo?<img alt="" src={p.photo}/>:p.name[0].toUpperCase()}</div>
      <div><h2>{p.name}</h2><RankLabel xp={p.xp??0}/><small>{p.days===1?"1 Trainingstag":p.days+" Trainingstage"} · 2027</small></div>
    </div>
    {p.stats?<Numbers stats={p.stats}/>:<p>{p.sums[0]} Liegestütze · {p.streak} Tage Streak</p>}
    <div className="quarter-label">Liegestütze pro Season · alle Wiederholungen</div>
    <div className="quarters" aria-label="Liegestütze pro Season">{p.sums.slice(1).map((v,i)=>
      <span key={i}>S{i+1} <b>{v.toLocaleString("de-DE")}</b></span>)}</div>
    {p.stats&&<Achievements s={p.stats} now={day} compact/>}
    {board.owner&&board.pid!==p.pid&&<button disabled={busy} className="text-btn" onClick={()=>{
      if(confirm(p.name+" sperren?")){void sync("toggle",{pid:p.pid});dismiss()}
    }}>Zugang sperren</button>}
  </section>
}
