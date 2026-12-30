import type {Snapshot} from "./device"

// Compare the actual fields, not insertion order of JSON object keys.
// Server backup validation normalizes them, while newly entered sets use
// a different key order before the first network round-trip.
export function sameSnapshot(a:Snapshot,b:Snapshot){
  return a===b||(
    a.preferences.motion===b.preferences.motion&&
    a.preferences.vibrate===b.preferences.vibrate&&
    a.preferences.tilt===b.preferences.tilt&&
    a.plan.length===b.plan.length&&a.plan.every((v,i)=>v===b.plan[i])&&
    a.rows.length===b.rows.length&&a.rows.every((r,i)=>{
      const s=b.rows[i]
      return r.id===s.id&&r.kind===s.kind&&r.day===s.day&&r.created===s.created&&r.reps===s.reps
    })
  )
}

// Compare each device's changes against the last acknowledged snapshot.
// Preserve new sets and explicit deletions without counting any ID twice.
export function mergeLeagueSnapshot(base:Snapshot|null,local:Snapshot,remote:Snapshot):Snapshot{
  const before=new Set(base?.rows.map(r=>r.id))
  const kept=new Set(local.rows.map(r=>r.id))
  const rows=new Map(remote.rows.filter(r=>!before.has(r.id)||kept.has(r.id)).map(r=>[r.id,r]))
  for(const r of local.rows)if(!before.has(r.id))rows.set(r.id,r)
  const changedPreferences=base&&(
    base.preferences.motion!==local.preferences.motion||
    base.preferences.vibrate!==local.preferences.vibrate||
    base.preferences.tilt!==local.preferences.tilt
  )
  return {...remote,rows:[...rows.values()],preferences:changedPreferences?local.preferences:remote.preferences}
}
