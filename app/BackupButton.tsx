"use client"
import {Download} from "lucide-react"
import {backupFile,type Preferences} from "@/lib/backup"
import type {Data} from "@/lib/challenge"

export function BackupButton({data,ready,preferences}:{data:Data,ready:boolean,preferences:Preferences}){
  function save(){
    const a=document.createElement("a")
    a.href=URL.createObjectURL(new Blob([backupFile(data,preferences)],{type:"application/json"}))
    a.download="PushTo100-Backup-"+new Date().toISOString().slice(0,10)+".json"
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
  return <button className="list-row" onClick={save} disabled={!ready}><Download/>Backup speichern</button>
}
