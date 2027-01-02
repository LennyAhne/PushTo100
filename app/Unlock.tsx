import {useLayoutEffect,useRef,type CSSProperties} from "react"
import {ChevronsUp,X,RotateCcw} from "lucide-react"
import {getBadges} from "./History"
import {tiers} from "./Rank"

type Badge=ReturnType<typeof getBadges>[number]
export type Award={id:number,badge?:Badge,rank?:number}
export const colors=["#55cfff","#6eafff","#ff8946","#ffd25e","#30e6d7","#c38aff","#ffb14d","#56eaff","#ff6c92","#c397ff","#ff733c","#ffda59"]
const turns=[
 "scale(.1) rotate(-18deg)","translateY(145px) scale(.24)","rotate(-70deg) scale(.25)",
 "rotateY(160deg) scale(.4)","rotateZ(190deg) scale(.08)","translateY(-320px) rotate(25deg) scale(.72)",
 "rotateX(-160deg) scale(.06)","rotateY(-360deg) scale(2.5)","rotate(100deg) scale(.03)",
 "translateY(110px) rotateX(66deg) scale(.3)","scale(.02) rotate(-250deg)","rotateY(540deg) scale(.04)",
 "translateY(130px) rotateY(180deg) scale(.4)"
]
const tau=Math.PI*2
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
function spectacle(canvas:HTMLCanvasElement,id:number,color:string,impact:number){
  const ctx=canvas.getContext("2d")!
  const dpr=Math.min(2,devicePixelRatio)
  const size=canvas.clientWidth
  canvas.width=canvas.height=Math.round(size*dpr)
  ctx.scale(canvas.width/480,canvas.height/480)
  ctx.translate(240,240)
  const particles=Array.from({length:42+id*9},(_,i)=>({
    a:i*2.39996,r:92+Math.random()*160,v:.55+Math.random()*.55,z:Math.random()*2.2+.65
  }))
  const start=performance.now()
  let frame=0
  function line(a:number,r:number,end:number,width:number,alpha:number,tint=color){
    ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=tint;ctx.lineWidth=width
    ctx.beginPath();ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*end,Math.sin(a)*end);ctx.stroke()
  }
  function ring(r:number,alpha:number,from=0,len=tau,width=1){
    ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=color;ctx.lineWidth=width
    ctx.beginPath();ctx.arc(0,0,r,from,from+len);ctx.stroke()
  }
  function draw(time:number){
    const t=(time-start-impact)/1000,charge=clamp(1+t*1000/impact)
    const burst=clamp(t),fade=1-clamp(t/(1.35+id*.1))
    ctx.clearRect(-240,-240,480,480)
    ctx.globalCompositeOperation="lighter"
    // Dust is pulled toward the centre before the shock wave.
    for(const {a,r,v,z} of particles){
      const age=clamp(t/v*.65)
      const angle=a+(t<0?charge*.65:.65+age*.16)
      const distance=t<0?r*(1-charge*.92):16+r*(1-(1-age)**3)
      ctx.globalAlpha=(t<0?charge*.68:1-age)*.85
      ctx.fillStyle=z>2?"#fff":color
      ctx.beginPath()
      ctx.arc(Math.cos(angle)*distance,Math.sin(angle)*distance+(t>0?60*age*age:0),z*(1-age*.7),0,tau)
      ctx.fill()
    }
    if(t<0){
      ring(138-112*charge,.52*charge,0,tau,2)
      if(id>5)for(let k=0;k<8;k++)line(k*tau/8+charge,0,charge*80,2,charge*.52)
    }else{
      ring(54+142*(1-(1-burst)**3),1-burst,0,tau,3*(1-burst)+.4)
      const glow=ctx.createRadialGradient(0,0,0,0,0,182)
      glow.addColorStop(0,"#ffffff");glow.addColorStop(.38,color);glow.addColorStop(1,"transparent")
      ctx.globalAlpha=fade*(.22+.62*Math.exp(-t*6))
      ctx.fillStyle=glow;ctx.fillRect(-182,-182,364,364)
      const orbit=(n:number,speed:number,rad:number)=>{
        for(let i=0;i<n;i++)ring(rad+9*Math.sin(4*t+i),fade,t*speed+i*tau/n,tau/n*.76,2.4)
      }
      switch(id){
        case 0: // electric spark
          for(let i=0;i<8;i++)line(i*tau/8,55+60*burst,75+65*burst,2,fade)
          break
        case 1: // exhaust plume
          for(let i=0;i<24;i++)line(1.57+Math.sin(i)*.27,60,95+(i*19+burst*145)%110,2,fade*.56)
          break
        case 2: // three pulses
          for(let i=0;i<3;i++){const u=clamp((t-i*.21)*1.3);if(u>0)ring(65+100*u,1-u,0,tau,4)}
          break
        case 3: // compass star
          for(let k=0;k<10;k++)line(k*tau/10+t*.34,62, k%2?108:168,3,fade)
          break
        case 4:orbit(7,2.1,106);orbit(3,-1.7,126);break
        case 5: // impact ripples
          ctx.save();ctx.translate(0,65);ctx.scale(1,.24)
          for(let j=0;j<4;j++)ring(30+j*24+120*burst,fade)
          ctx.restore();break
        case 6: // clock
          for(let k=0;k<30;k++)line(k*tau/30,93,k%5?102:118,2,k<30*t?fade:0)
          orbit(1,3,125);break
        case 7: // meteor shower
          for(let k=0;k<38;k++){
            const x=(k*103%415)-207,y=((k*91+t*315)%400)-200
            ctx.save();ctx.translate(x,y);line(-1.06,0,23+k%20,1.5,fade*.75);ctx.restore()
          }break
        case 8: // two halves form one halo
          for(const d of [-1,1]){
            ctx.save();ctx.translate(d*98*(1-clamp(t*1.6))**2,0)
            ring(102,fade,d>0?-Math.PI/2:Math.PI/2,Math.PI,4);ctx.restore()
          }orbit(4,1.4,123);break
        case 9: // rising peaks
          for(let k=-3;k<=3;k++){
            ctx.save();ctx.translate(k*47,80-95*clamp(t*1.5)+Math.abs(k)*17)
            for(const d of [-1,1])line(1.57+d*.55,0,118,2,fade*.7)
            ctx.restore()
          }break
        case 10: // spiral of embers
          for(let i=0;i<100;i++){
            const a=i*.19+t*3,r=65+i*1.12
            line(a,r,r+12,2,fade*(1-i/120),i%4?color:"#ffe683")
          }break
        case 11: // three successive fireworks
          for(let j=0;j<3;j++){
            const u=clamp((t-.36*j)*.83)
            ctx.save();ctx.translate([0,-110,110][j],j?-74:0)
            if(u>0)for(let k=0;k<40;k++){
              const a=k*tau/40
              const d=(j===0?166:105)*(1-(1-u)**3)*(k%2?.83:1)
              const tint=["#fff4b1","#ffe386","#aafcff","#fcb6ff"][k%4]
              ctx.save();ctx.translate(0,54*u*u)
              line(a,d*(.63+.34*u),d,2.5,1-u,tint)
              ctx.globalAlpha=clamp(1-u);ctx.fillStyle=tint
              ctx.beginPath();ctx.arc(Math.cos(a)*d,Math.sin(a)*d,2.2*(1-u),0,tau);ctx.fill()
              ctx.restore()
            }
            ctx.restore()
          }orbit(8,.8,96);break
        case 12: // rising chevrons
          for(let i=0;i<8;i++){
            ctx.save();ctx.translate(0,(i*45-t*185+720)%360-180)
            for(const d of [-1,1])line(1.57+d*1.03,0,142,3,fade*.54)
            ctx.restore()
          }orbit(5,-2,111)
      }
    }
    if(fade>0)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  return ()=>cancelAnimationFrame(frame)
}

export function Unlock({award,reduced,left,next,skip,replay}:{award:Award,reduced:boolean,left:number,next:()=>void,skip:()=>void,replay:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null)
  const medal=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null)
  const {id,badge,rank}=award
  const level=rank===undefined?undefined:tiers[rank]
  const Icon=badge?.Icon||ChevronsUp
  const color=level?.color||colors[id]
  const still=reduced||matchMedia("(prefers-reduced-motion: reduce)").matches
  useLayoutEffect(()=>{
    const d=dialog.current!
    d.showModal()
    return ()=>d.close()
  },[])
  useLayoutEffect(()=>{
    if(still)return
    const impact=290+id*49
    const stop=spectacle(canvas.current!,id,color,impact)
    const arrival=medal.current!.animate([
      {transform:turns[id],opacity:0,filter:"blur(10px)"},
      {transform:"scale(1.13)",opacity:1,filter:"blur(0px)",offset:.54},
      {transform:"scale(.92)",opacity:1,offset:.71},
      {transform:"scale(1.03)",opacity:1,offset:.86},
      {transform:"scale(1)",opacity:1,filter:"blur(0px)"}
    ],{duration:570+id*42,delay:impact-150,fill:"both",easing:"ease-out"})
    const shake=stage.current!.animate([0,-1,.88,-.63,.43,-.25,0].map(x=>({transform:"translate("+x*(1+id*.44)+"px,"+x*2+"px)"})),{duration:245,delay:impact})
    return ()=>{stop();arrival.cancel();shake.cancel()}
  },[id,still,color])
  return <dialog className={"unlock"+(still?" still":"")} ref={dialog} onCancel={e=>{e.preventDefault();skip()}} aria-label={level?"Rangaufstieg":"Abzeichen freigeschaltet"} style={{"--tint":color} as CSSProperties}>
    <div className="unlock-card">
      <button className="unlock-close" aria-label="Alle schließen" onClick={skip}><X size={20}/></button>
      <div className="unlock-stage" ref={stage}>
        <canvas aria-hidden="true" ref={canvas}/>
        <div className="medal-core" ref={medal}><Icon strokeWidth={1.7}/></div>
      </div>
      <div className="unlock-title">
        <small>{level?"Rangaufstieg":"Abzeichen freigeschaltet"}</small>
        <h2>{level?.name||badge?.label}</h2>
        <p>{level?"Du hast "+level.min.toLocaleString("de-DE")+" XP erreicht.":badge?.desc}</p>
      </div>
      <div className="unlock-actions">
        {!still&&<button aria-label="Animation wiederholen" onClick={replay}><RotateCcw size={20}/></button>}
        <button onClick={next}>{left>1?"Weiter · "+(left-1)+" übrig":"Alles klar"}</button>
      </div>
    </div>
  </dialog>
}
