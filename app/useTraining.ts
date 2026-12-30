"use client"
import {useCallback,useEffect,useRef,useState} from "react"
import {type Mutation,today} from "@/lib/challenge"
import {type Preferences} from "@/lib/backup"
import {edited,latest,loadDevice,saveDevice,KEY,type DeviceRecord,type Snapshot} from "@/lib/device"

const blank:Snapshot={rows:[],plan:[10],preferences:{motion:true,tilt:false,vibrate:true}}
export function useTraining(){
  const [record,setRecord]=useState<DeviceRecord|null>(null)
  const [notice,setNotice]=useState("")
  const [now,setNow]=useState(()=>today())
  const live=useRef<DeviceRecord|null>(null)
  const persist=useCallback((next:DeviceRecord)=>{
    live.current=next
    setRecord(next)
    void saveDevice(next).then(()=>{
      if(live.current===next)setNotice("")
    }).catch(()=>{
      if(live.current===next)setNotice("Speicher voll oder gesperrt. Bitte Backup sichern und erneut versuchen.")
    })
  },[])
  const sync=useCallback(async()=>{
    setNow(today())
    if(live.current){persist(latest(live.current));return}
    try{persist(await loadDevice())}
    catch{setNotice("Lokaler Speicher nicht lesbar. Zum erneuten Laden tippen.")}
  },[persist])
  useEffect(()=>{
    void sync()
    function refresh(){
      setNow(today())
      const prev=live.current
      if(!prev)return
      const next=latest(prev)
      if(prev!==next){live.current=next;setRecord(next)}
    }
    function onStorage(e:StorageEvent){if(e.key===KEY)refresh()}
    const timer=setInterval(()=>setNow(today()),12000)
    window.addEventListener("storage",onStorage)
    window.addEventListener("pageshow",refresh)
    document.addEventListener("visibilitychange",refresh)
    return ()=>{
      clearInterval(timer)
      window.removeEventListener("storage",onStorage)
      window.removeEventListener("pageshow",refresh)
      document.removeEventListener("visibilitychange",refresh)
    }
  },[sync])
  function apply(action:Parameters<typeof edited>[1]){
    if(live.current)persist(edited(latest(live.current),action))
  }
  function preference(key:keyof Preferences,value:boolean){apply({type:"preference",key,value})}
  function restore(data:Snapshot){apply({type:"restore",data})}
  function commit(action:Mutation){apply(action)}
  return {data:record?.current??blank,ready:!!record,previous:record?.previous,now,commit,sync,notice,preference,restore}
}
