"use client";
import {useEffect,useRef} from "react"
import {displayPose,contacts,trajectory,END,RADIUS,type Mat} from "@/lib/die"
import {renderDie} from "@/lib/crystal"

function paint(canvas:HTMLCanvasElement,m:Mat,res:number){
  if(canvas.width!==res)canvas.width=canvas.height=res
  const ctx=canvas.getContext("2d")!,image=ctx.createImageData(res,res)
  renderDie(image.data,res,m,RADIUS)
  ctx.putImageData(image,0,0)
}

export function DicePreview({value=0}:{value?:number}){
  const thumb=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{if(thumb.current)paint(thumb.current,displayPose(value),360)},[value])
  return <span aria-hidden className="dice-art">
    <i className="gleam g1"/><i className="gleam g2"/><i className="gleam g3"/><i className="gleam g4"/>
    <span className="die">{value?<canvas ref={thumb} width="360" height="360"/>:<img src="./crystal.webp" alt="" draggable="false"/>}</span>
  </span>
}

type SceneProps={value:number,nonce:number,reduced:boolean,vibration:boolean,onLand:()=>void,onReplay:()=>void}
export function DieScene({value,nonce,reduced,vibration,onLand,onReplay}:SceneProps){
  const die=useRef<HTMLCanvasElement>(null), scene=useRef<HTMLButtonElement>(null)
  const shade=useRef<HTMLSpanElement>(null),ripple=useRef<HTMLSpanElement>(null)
  const onDone=useRef(onLand),landed=useRef(false),swipe=useRef([0,0])
  useEffect(()=>{onDone.current=onLand},[onLand])
  useEffect(()=>{
    const canvas=die.current!,holder=scene.current!,shadow=shade.current!,wave=ripple.current!
    const seed=Math.random()
    let frame=0,start=0,lastImpact=-1,previous=0,res=215
    landed.current=false
    const draw=(clock:number)=>{
      if(!start)start=clock
      const elapsed=reduced?END:Math.max(0,clock-start-90),end=elapsed>=END
      const {travel,cy,lift,ground,zoom,size,orientation}=trajectory(elapsed,value,seed)
      const w=holder.clientWidth,h=holder.clientHeight
      const radius=Math.min(h*size,.194*w), x=travel*Math.min(w,h*1.72), y=cy*h
      canvas.style.transform="translate3d("+x+"px,"+y+"px,0) translate(-50%,-50%) scale("+3.44*radius/320+")"
      canvas.style.opacity=String(Math.min(1,(elapsed+18)/110))
      const gy=ground*h
      shadow.style.transform="translate3d("+x+"px,"+gy+"px,0) translate(-50%,-50%) scale("+(radius/50+lift*1.65)+","+(radius/50*(.74+zoom*.57)+lift*1.7)+")"
      shadow.style.opacity=String((1-lift*2.7)*Math.min(1,elapsed/150))
      if(!reduced&&!end){
        const idx=contacts.filter(ms=>elapsed>=ms).length-1
        if(idx>lastImpact){
          lastImpact=idx
          if(vibration)navigator.vibrate?.([18,12,8,5][idx])
          wave.style.left="calc(50% + "+x+"px)"
          wave.style.top=gy+"px"
          wave.animate([{opacity:.95,transform:"translate(-50%,-50%) scale(.36)"},{opacity:0,transform:"translate(-50%,-50%) scale(1.45)"}],{duration:500,easing:"ease-out"})
        }
      }
      if(previous>0&&clock-previous>39&&elapsed>90)res=Math.max(138,res-25)
      previous=clock
      paint(canvas,orientation,end?480:res)
      if(!end)frame=requestAnimationFrame(draw)
      else if(!landed.current){landed.current=true;onDone.current()}
    }
    const observer=new ResizeObserver(()=>{if(landed.current)draw(start+END+100)})
    observer.observe(holder)
    frame=requestAnimationFrame(draw)
    return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
  },[nonce,value,reduced,vibration])
  function replay(){if(landed.current){landed.current=false;onReplay()}}
  return <button type="button" ref={scene} className="throw-scene" aria-label="Würfel erneut bewegen"
    onClick={replay}
    onPointerDown={e=>{swipe.current=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerUp={e=>{if(Math.hypot(e.clientX-swipe.current[0],e.clientY-swipe.current[1])>32)replay()}}>
    <span className="floor"/><span className="cast-shadow" ref={shade}/><span className="impact" ref={ripple}/>
    <canvas aria-hidden ref={die} width="320" height="320"/>
  </button>
}
