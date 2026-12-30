import {readBackup,backupFile,type Preferences} from "./backup"
import {makePlan,update,type Mutation,type Data} from "./challenge"

export type Snapshot=Data&{preferences:Preferences}
export type DeviceRecord={revision:number,current:Snapshot,previous?:Snapshot}
// This key and database are deliberately independent of the app shell version.
export const KEY="pushto100-2027:device:v1"+((()=>{try{return globalThis.localStorage?.getItem("league-user")?":"+localStorage.getItem("league-user"):""}catch{return ""}})())

export function fresh(motion:boolean):DeviceRecord{
  return {revision:1,current:{plan:makePlan(),rows:[],preferences:{motion,vibrate:true,tilt:false}}}
}
export function edited(record:DeviceRecord,change:Mutation|{type:"preference",key:keyof Preferences,value:boolean}|{type:"restore",data:Snapshot}):DeviceRecord{
  const {current}=record
  const revision=record.revision+1
  if(change.type==="restore")return {revision,current:change.data,previous:current}
  if(change.type==="preference")return {...record,revision,current:{...current,preferences:{...current.preferences,[change.key]:change.value}}}
  return {...record,revision,current:{...update(current,change),preferences:current.preferences}}
}
function validate(value:Snapshot){
  return readBackup(backupFile(value,value.preferences))
}
export function decode(value:string):DeviceRecord{
  const {revision,current,previous}=JSON.parse(value)
  if(!Number.isSafeInteger(revision)||revision<1)throw Error("Ungültiger Speicherstand")
  return {revision,current:validate(current),...(previous?{previous:validate(previous)}:{})}
}

let database:Promise<IDBDatabase>|null=null
function open(){
  if(!database)database=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open(KEY,1)
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("device"))req.result.createObjectStore("device")}
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(Error("Datenbank belegt"))
    req.onsuccess=()=>{
      const db=req.result
      db.onversionchange=()=>{db.close();database=null}
      resolve(db)
    }
  })
  return database
}
async function mirror(value?:string){
  const db=await open()
  return new Promise<string|undefined>((resolve,reject)=>{
    const tx=db.transaction("device",value?"readwrite":"readonly")
    const store=tx.objectStore("device")
    const read=store.get("active")
    read.onsuccess=()=>{
      if(!value)return
      let minimum=0
      try{if(read.result)minimum=JSON.parse(read.result).revision}catch{}
      if(minimum<=JSON.parse(value).revision)store.put(value,"active")
    }
    tx.oncomplete=()=>resolve(read.result)
    tx.onabort=()=>reject(tx.error)
    tx.onerror=()=>reject(tx.error)
  })
}
export function latest(known:DeviceRecord){
  try{
    const raw=localStorage.getItem(KEY)
    if(raw&&JSON.parse(raw).revision>known.revision)return decode(raw)
  }catch{}
  return known
}
export async function loadDevice(){
  const candidates:DeviceRecord[]=[]
  let unreadable=false,available=false
  function read(value?:string|null){
    available=true
    if(!value)return
    try{candidates.push(decode(value))}catch{unreadable=true}
  }
  try{read(localStorage.getItem(KEY))}catch{}
  try{read(await mirror())}catch{database=null}
  if(!available||(!candidates.length&&unreadable))throw Error("Speicher nicht lesbar")
  return candidates.sort((a,b)=>b.revision-a.revision)[0]??fresh(!matchMedia("(prefers-reduced-motion: reduce)").matches)
}
// Write synchronously before Safari can suspend the page. Store the same
// version in IndexedDB as a second copy, separate from the offline cache.
export async function saveDevice(record:DeviceRecord){
  const value=JSON.stringify(record)
  let written=false
  try{localStorage.setItem(KEY,value);written=true}catch{}
  try{await mirror(value);written=true}catch{database=null}
  if(!written)throw Error("Speicher nicht verfügbar")
}
