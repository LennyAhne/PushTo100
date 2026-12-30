import {leagueRequest} from "./league.mjs"
export {LeagueStore} from "./league.mjs"
import {buildPushPayload} from "@block65/webcrypto-web-push"
import {next,valid,validAddress} from "./schedule.mjs"
const site="https://lennyahne.github.io"
const headers={"Access-Control-Allow-Origin":site,"Access-Control-Allow-Headers":"content-type, authorization","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const reply=(body={},status=200)=>Response.json(body,{status,headers})
export default {
  async fetch(req,env){
    if(req.headers.get("Origin")!==site)return reply({},403)
    if(req.method==="OPTIONS")return new Response(null,{headers})
    if(new URL(req.url).pathname==="/league-config")return reply({key:env.OWNER_EMAIL&&env.OWNER_UID?env.FIREBASE_KEY:null})
    if(new URL(req.url).pathname==="/league"){
      try{const response=await leagueRequest(req,env);return reply(await response.json(),response.status)}catch{return reply({error:"Liga momentan nicht erreichbar."},503)}
    }
    const id=req.headers.get("Authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
    if(!id||req.method!=="POST"||Number(req.headers.get("Content-Length")||Infinity)>4096)return reply({},400)
    return env.ALARMS.get(env.ALARMS.idFromName(id)).fetch(req)
  }
}
async function generate(){
  const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"])
  const raw=await crypto.subtle.exportKey("raw",pair.publicKey)
  const publicKey=btoa(String.fromCharCode(...new Uint8Array(raw))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"")
  return {publicKey,privateKey:(await crypto.subtle.exportKey("jwk",pair.privateKey)).d,subject:site+"/PushTo100/"}
}
async function send(state,kinds){
  const {sub,keys}=state
  const payload=await buildPushPayload({data:{kinds},options:{ttl:900,urgency:"high",topic:kinds.join("-")}},sub,keys)
  return fetch(sub.endpoint,{...payload,redirect:"manual",signal:AbortSignal.timeout(10000)})
}
export class Reminder {
  constructor(ctx){this.ctx=ctx;this.db=ctx.storage}
  async clear(){await this.db.deleteAlarm();await this.db.deleteAll()}
  async save(s){
    s.due=next(s.plan,Date.now(),s.sent)
    await this.db.put("state",s)
    await this.db.setAlarm(s.due?.at??Date.UTC(2028,0,1,1))
  }
  async fetch(req){
    const body=await req.json().catch(()=>null)
    if(!body)return reply({},400)
    return this.ctx.blockConcurrencyWhile(async()=>{
      let s=await this.db.get("state")
      if(body.action==="off"){await this.clear();return reply()}
      if(body.action==="key"){
        if(!s){
          s={keys:await generate(),sent:{}}
          await this.db.put("state",s)
          await this.db.setAlarm(Date.now()+3600000)
        }
        return reply({key:s.keys.publicKey})
      }
      if(!s)return reply({},410)
      if(body.action==="test"&&s.sub){
        if(Date.now()-(s.test||0)<15000)return reply({},429)
        s.test=Date.now()
        await this.db.put("state",s)
        const r=await send(s,["test"]).catch(()=>null)
        return reply({},r?.ok?200:r?.status===410?410:502)
      }
      if(body.action!=="plan"||!valid(body.plan)||!validAddress(body.sub))return reply({},400)
      if(Date.now()>=Date.UTC(2028,0,1))return reply({},410)
      s.sub=body.sub;s.plan=body.plan
      await this.save(s)
      return reply({next:s.due?.at??null})
    })
  }
  async alarm(info){
    await this.ctx.blockConcurrencyWhile(async()=>{
      const s=await this.db.get("state")
      if(!s?.due){await this.clear();return}
      const {at,kinds,day}=s.due
      if(Date.now()<at){await this.db.setAlarm(at);return}
      if(Date.now()-at<900000){
        const r=await send(s,kinds).catch(()=>null)
        if(r?.status===410||r?.status===404){await this.clear();return}
        if(!r?.ok&&info.retryCount<5)throw Error("Push failed")
      }
      for(const kind of kinds)s.sent[kind]=day
      await this.save(s)
    })
  }
}
