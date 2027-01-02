import {useEffect,useRef,useState} from "react"
import {Camera,UserRound} from "lucide-react"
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
  const {board,logged,busy,note,sync}=league
  const name=board?.players.find(p=>p.pid===board.pid)?.name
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
        <button className="portrait" disabled={loading} aria-label="Profilbild auswählen" onClick={()=>picker.current?.click()}>
          {photo?<img src={photo} alt=""/>:name?name[0].toUpperCase():<UserRound size={32}/>}<Camera size={24}/>
        </button>
        <input hidden ref={picker} type="file" accept="image/*" onChange={e=>{
          const file=e.target.files?.[0]
          if(file)void changePhoto(file)
          e.target.value=""
        }}/>
        <div><h2>{name||"Mein Profil"}</h2>
          {name&&!locked&&!editing&&<button onClick={()=>edit(true)}>Namen ändern</button>}
          {!logged&&<small>Für einen Liganamen im Ranking anmelden.</small>}
          {locked&&<small>Änderung möglich ab {new Date(until).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"})} Uhr</small>}
        </div>
      </div>
      <p>Tippe auf das Bild, um ein Foto zu wählen. Es bleibt auf diesem Gerät.</p>
      {photo&&<button disabled={loading} onClick={()=>changePhoto()}>Foto entfernen</button>}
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
      <div className="stat-trio">
        {[[stats.total,"Liegestütze"],[stats.hits,"Tagesziele"],[stats.streak,"Streak"],[stats.best,"Bester Streak"],[stats.peak,"Tagesrekord"],[stats.bestSet,"Bester Satz"]].map(([value,label])=>
          <div key={label}><strong>{value.toLocaleString("de-DE")}</strong><small>{label}</small></div>)}
      </div>
    </article>
  </section>
}
