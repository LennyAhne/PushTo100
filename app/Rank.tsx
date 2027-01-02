import {ChevronsUp} from "lucide-react"
export const tiers=[
  {name:"Starter",min:0,color:"#334563"},
  {name:"Bronze",min:90,color:"#bf6738"},
  {name:"Silber",min:300,color:"#9eaec8"},
  {name:"Gold",min:800,color:"#e5a005"},
  {name:"Smaragd",min:1800,color:"#039a73"},
  {name:"Saphir",min:3800,color:"#226bf5"},
  {name:"Diamant",min:7500,color:"#04bcd7"},
  {name:"Meister",min:13500,color:"#933cda"},
  {name:"Legende",min:21500,color:"#ed3057"}
]
export function tier(xp:number){return tiers.filter(r=>xp>=r.min).length-1}
export function RankLabel({xp}:{xp:number}){
  const rank=tiers[tier(xp)]
  return <span className="rank-label"><ChevronsUp color={rank.color} strokeWidth={3} size={19}/>{rank.name} · {xp.toLocaleString("de-DE")} XP</span>
}
export function RankGuide({xp}:{xp:number}){
  const next=tiers[tier(xp)+1]
  return <details className="rank-guide">
    <summary>{next?"Noch "+(next.min-xp).toLocaleString("de-DE")+" XP bis "+next.name:"Höchster Rang erreicht"}</summary>
    <p>Du erhältst 1 XP pro Punkt der Jahreswertung und 20 XP pro Trainingstag im Jahr 2027. Bruchteile zählen mit und werden erst bei der Jahressumme abgerundet.</p>
    <p>Jeden Tag zählen Wiederholungen bis zur gemeinsamen Wochengrenze voll, danach je nach Season zu 25 %, 33 %, 50 % oder 100 %. Bei 150 % der Grenze ist Schluss. Das gilt auch für das Training ohne Konto.</p>
    {tiers.map(r=><div key={r.name}><span><i style={{background:r.color}}/>{r.name}</span><b>{r.min.toLocaleString("de-DE")} XP</b></div>)}
  </details>
}
export function Avatar({p}:{p:{photo?:string|null,name:string,xp?:number}}){
  const rank=tiers[tier(p.xp??0)]
  return <span className="rank-avatar" style={{borderColor:rank.color}} title={rank.name} aria-label={"Rang "+rank.name}>{p.photo?<img alt="" src={p.photo}/>:p.name[0].toUpperCase()}</span>
}
