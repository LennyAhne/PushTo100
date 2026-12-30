import {useRef,useState} from "react"
import {Upload,Undo2} from "lucide-react"
import {readBackup} from "@/lib/backup"
import {repsText} from "@/lib/challenge"
import type {Snapshot} from "@/lib/device"

type Props={ready:boolean,restore:(data:Snapshot)=>void,previous?:Snapshot}
export function Restore({ready,restore,previous}:Props){
  const picker=useRef<HTMLInputElement>(null)
  const [pending,setPending]=useState<Snapshot|null>(null)
  const [message,setMessage]=useState("")
  async function review(file?:File){
    if(!file)return
    setMessage("")
    setPending(null)
    try{
      if(file.size>16*1024*1024)throw Error()
      setPending(readBackup(await file.text()))
    }catch{setMessage("Bitte wähle eine gültige JSON-Sicherung aus PushTo100. Dein Stand bleibt unverändert.")}
  }
  const sets=pending?.rows.filter(r=>r.kind==="set").length??0
  return <>
    <input type="file" accept=".json,application/json" hidden ref={picker} onChange={e=>{
      const file=e.currentTarget.files?.[0]
      e.currentTarget.value=""
      void review(file)
    }}/>
    <button className="list-row" onClick={()=>picker.current?.click()} disabled={!ready}><Upload/>Backup importieren</button>
    {message&&<div role="alert" className="restore-info">{message}</div>}
    {pending&&<div className="restore-info" role="group" aria-label="Sicherung prüfen">
      <b>{sets===1?"1 Satz":sets+" Sätze"} · {repsText(pending.rows.reduce((n,r)=>n+r.reps,0))}</b>
      <p>Die Sicherung ersetzt deinen Plan, deine Einträge und Einstellungen auf diesem Gerät. Den letzten Import kannst du rückgängig machen.</p>
      <button className="primary" onClick={()=>{restore(pending);setPending(null);setMessage("Backup übernommen.")}}>Stand übernehmen</button>
      <button className="text-btn" onClick={()=>setPending(null)}>Abbrechen</button>
    </div>}
    {previous&&!pending&&<button className="list-row" onClick={()=>{setMessage("");setPending(previous)}}><Undo2/>Vorigen Stand wiederherstellen</button>}
  </>
}
