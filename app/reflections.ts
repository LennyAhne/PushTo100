import {clamp,reflectedTone,rimPoint,screenGravity} from "@/lib/dock"

// Safari does not need SVG filters on backdrop-filter for this effect.
// Repaint a narrow strip from the app's own visible layout, then sample it along
// the two curved glass edges. No screen capture, external images or data storage.
const pad=42
const surface=()=>document.createElement("canvas")
const ctx2d=(canvas:HTMLCanvasElement)=>canvas.getContext("2d",{willReadFrequently:true})!
type Box={left:number,top:number,width:number,height:number}

function bevel(canvas:HTMLCanvasElement,box:Box,ratio:number,depth:number){
  const w=Math.round(box.width*ratio),h=Math.round(box.height*ratio)
  canvas.width=w;canvas.height=h
  const context=ctx2d(canvas),image=context.createImageData(w,h)
  const map:number[]=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=rimPoint((x+.5)/ratio,(y+.5)/ratio,box.width,box.height,depth)
    if(p)map.push(4*(y*w+x),p.x,p.y,p.nx,p.ny,p.strength,p.fresnel,p.sinI,p.cosI)
  }
  const pixels=Float32Array.from(map)
  return function project(source:ImageData,x:number,y:number,sx:number,sy:number,lx:number,ly:number,intensity:number){
    const src=source.data,dst=image.data,width=source.width,height=source.height
    const lightX=-.38+lx*.82,lightY=-.69+ly*.83
    const norm=1/Math.hypot(lightX,lightY,1)
    for(let i=0;i<pixels.length;i+=9){
      const k=pixels[i],nx=pixels[i+3],ny=pixels[i+4],strength=pixels[i+5]
      const fresnel=pixels[i+6],s=pixels[i+7],c=pixels[i+8]
      const incidence=nx*lx+ny*ly
      const u=Math.round(ratio*(x+pixels[i+1]*sx+lx*5+nx*incidence*s*8))
      const v=Math.round(ratio*(y+pixels[i+2]*sy+ly*5+ny*incidence*s*8))
      const j=4*(clamp(v,0,height-1)*width+clamp(u,0,width-1))
      // A soft key light and a weaker return from the opposite side.
      const dot=s*(nx*lightX+ny*lightY)
      const glint=Math.max(0,(c+dot)*norm)**28
      const bounce=Math.max(0,(c-dot)*norm)**38
      const light=clamp(.05+glint*.63+bounce*.32+fresnel*.67,0,.94)
      const [red,green,blue]=reflectedTone(src[j],src[j+1],src[j+2],light)
      dst[k]=red
      dst[k+1]=green
      dst[k+2]=blue
      dst[k+3]=255*Math.min(1,intensity+glint*.36+fresnel*.5)*strength
    }
    context.putImageData(image,0,0)
  }
}

// Keep the readable centre translucent. Only use the artwork, labels and
// controls in the sampled band for the reversed detail at the bevel.
const colors:Record<string,string>={
  "glass":"#e7f6ff56","roll-card":"#d7c6ff92","primary":"#1078ff","purple":"#7041ff",
  "tag":"#b3daff","roll-btn":"#ffffffee","badge":"#fcfeffb5","meter":"#aac8db",
  "medallion":"#bad9ff","inner-dial":"#f5fbff","pin":"#1d91ff","calendar":"#ffffffd9"
}
function paintTree(ctx:CanvasRenderingContext2D,node:HTMLElement,origin:Box,icons:Map<string,HTMLImageElement>,refresh:()=>void){
  const box=node.getBoundingClientRect()
  const x=box.left-origin.left,y=box.top-origin.top,w=box.width,h=box.height
  if(!w||!h||y>origin.height||y+h<0||x>origin.width||x+w<0)return
  if(node instanceof HTMLImageElement||node instanceof HTMLCanvasElement){
    if(node instanceof HTMLCanvasElement||node.complete&&node.naturalWidth)ctx.drawImage(node,x,y,w,h)
    return
  }
  const css=getComputedStyle(node)
  if(css.visibility==="hidden")return
  let fill=css.backgroundColor
  for(const name of node.classList)if(Object.hasOwn(colors,name))fill=colors[name]
  if(node.matches(".day.hit span"))fill="#09bcab"
  else if(node.matches(".day.current span,.meter i,.bars i"))fill="#157aff"
  else if(node.matches(".quick button"))fill="#fcfeff"
  if(fill!=="rgba(0, 0, 0, 0)"&&fill!=="transparent"){
    ctx.fillStyle=fill
    ctx.beginPath()
    const r=css.borderTopLeftRadius.includes("%")?h/2:parseFloat(css.borderTopLeftRadius)||0
    ctx.roundRect(x,y,w,h,Math.min(w/2,h/2,r))
    ctx.fill()
  }
  for(const item of node.childNodes){
    if(item instanceof HTMLElement)paintTree(ctx,item,origin,icons,refresh)
    else if(item instanceof SVGSVGElement){
      const rect=item.getBoundingClientRect()
      if(!rect.width||!rect.height)continue
      const color=getComputedStyle(item).color
      const key=item.outerHTML+color
      let image=icons.get(key)
      if(!image){
        const svg=item.cloneNode(true) as SVGSVGElement
        svg.setAttribute("xmlns","http://www.w3.org/2000/svg")
        svg.setAttribute("width",String(rect.width*2));svg.setAttribute("height",String(rect.height*2))
        svg.style.color=color
        image=new Image()
        image.onload=refresh
        image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg.outerHTML)
        if(icons.size>96)icons.clear()
        icons.set(key,image)
      }
      if(image.complete&&image.naturalWidth)ctx.drawImage(image,rect.left-origin.left,rect.top-origin.top,rect.width,rect.height)
    }else if(item.nodeType===Node.TEXT_NODE&&item.textContent?.trim()){
      const range=document.createRange()
      range.selectNodeContents(item)
      const r=range.getBoundingClientRect()
      if(!r.width||r.height>parseFloat(css.fontSize)*1.8)continue
      ctx.font=css.fontWeight+" "+css.fontSize+" "+css.fontFamily
      ctx.fillStyle=css.color
      ctx.textBaseline="middle"
      ctx.fillText(item.textContent.trim(),r.left-origin.left,r.top-origin.top+r.height/2,r.width)
    }
  }
}

export function mountReflections(nav:HTMLElement,tilt:boolean,reduced:boolean){
  const port=nav.closest<HTMLElement>(".scrollport")!
  const main=port.querySelector("main")!
  const app=port.parentElement!
  const cards=()=>main.querySelectorAll<HTMLElement>(".glass:not(.roll-card)")
  const outer=nav.querySelector<HTMLCanvasElement>(".dock-rim")!
  const lens=nav.querySelector<HTMLCanvasElement>(".dock-lens canvas")!
  const ratio=Math.min(1.6,window.devicePixelRatio||1.25)
  const icons=new Map<string,HTMLImageElement>()
  const strip=surface(),ctx=ctx2d(strip),wallpaper=new Image()
  let rim:ReturnType<typeof bevel>,inner:ReturnType<typeof bevel>
  let scene:ImageData,labels:ImageData,dirty=true,resize=true,disposed=false
  let frame=0,until=0,lightX=0,lightY=0,gx=0,gy=0,px=0,py=0,down=false
  let lastTop=Infinity,lastLeft=Infinity,previousTab="",canRead=true
  function request(duration=0){
    if(disposed||document.hidden)return
    if(duration)until=Math.max(until,performance.now()+duration)
    if(!frame)frame=requestAnimationFrame(render)
  }
  function invalidate(){dirty=true;request()}
  function rebuild(){resize=true;invalidate()}
  function alignEdges(){
    if(!wallpaper.naturalWidth)return
    const height=window.innerHeight
    const width=window.innerWidth>760?window.innerWidth:height*wallpaper.naturalWidth/wallpaper.naturalHeight
    const left=(window.innerWidth-width)*.58
    const visible=Array.from(cards(),card=>({card,rect:card.getBoundingClientRect()}))
    for(const {card,rect} of visible){
      if(rect.top>height||rect.bottom<0)continue
      // An enlarged patch of the wallpaper bends inwards along each rim.
      const m=1.085
      card.style.setProperty("--rim-size",width*m+"px "+height*m+"px")
      card.style.setProperty("--rim-x",((left-rect.left)*m-rect.width*.0425)+"px")
      card.style.setProperty("--rim-y",(-rect.top*m-rect.height*.0425)+"px")
    }
  }
  function drawSource(rect:DOMRect){
    const w=strip.width/ratio,h=strip.height/ratio
    const origin={left:rect.left-pad,top:rect.top-pad,width:w,height:h}
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.fillStyle="#c7e4ff";ctx.fillRect(0,0,w,h)
    if(wallpaper.complete&&wallpaper.naturalWidth){
      const height=window.innerHeight
      const width=window.innerWidth>760?window.innerWidth:height*wallpaper.naturalWidth/wallpaper.naturalHeight
      ctx.drawImage(wallpaper,(window.innerWidth-width)*.58-origin.left,-origin.top,width,height)
    }
    paintTree(ctx,main,origin,icons,invalidate)
    scene=ctx.getImageData(0,0,strip.width,strip.height)
    for(const text of nav.querySelectorAll<HTMLElement>(".dock-label"))paintTree(ctx,text,origin,icons,invalidate)
    labels=ctx.getImageData(0,0,strip.width,strip.height)
  }
  function render(now:number){
    frame=0
    if(disposed||document.hidden||!nav.isConnected)return
    if(dirty)alignEdges()
    const rect=outer.getBoundingClientRect()
    if(!rect.width||!rect.height||!lens.clientWidth||!lens.clientHeight)return
    if(resize){
      rim=bevel(outer,rect,ratio,9.5)
      inner=bevel(lens,{left:0,top:0,width:lens.clientWidth,height:lens.clientHeight},ratio,8.2)
      strip.width=Math.ceil((rect.width+2*pad)*ratio)
      strip.height=Math.ceil((rect.height+2*pad)*ratio)
      resize=false
    }
    const selected=nav.dataset.hovering??nav.style.getPropertyValue("--tab")
    if(canRead&&(dirty||lastTop!==rect.top||lastLeft!==rect.left||previousTab!==selected)){
      // Browsers with canvas privacy restrictions still get the moving glass
      // highlight and the unmodified controls.
      try{drawSource(rect)}catch(error){
        if(!(error instanceof DOMException))throw error
        canRead=false
        outer.hidden=true
        lens.hidden=true
      }
      dirty=false;lastTop=rect.top;lastLeft=rect.left;previousTab=selected
    }
    const held=nav.hasAttribute("data-held")
    const tx=clamp(gx+(down?px*.71:0),-1.3,1.3),ty=clamp(gy+(down?py*.8:0),-1.2,1.2)
    lightX+=(tx-lightX)*.27;lightY+=(ty-lightY)*.27
    const box=lens.getBoundingClientRect()
    const x=box.left-rect.left,y=box.top-rect.top
    if(canRead){
      rim(scene,pad,pad,1,1,lightX,lightY,held?.84:.68)
      inner(labels,pad+x,pad+y,box.width/lens.clientWidth,box.height/lens.clientHeight,lightX,lightY,held?.95:.76)
    }
    if(tilt&&!reduced){
      app.style.setProperty("--edge-angle",(130+gx*58+gy*36)+"deg")
      app.style.setProperty("--glint-x",gx*11+"px")
      app.style.setProperty("--glint-y",gy*11+"px")
    }
    nav.style.setProperty("--light-x",(50+lightX*37)+"%")
    nav.style.setProperty("--light-y",(36+lightY*42)+"%")
    nav.style.setProperty("--shine",(141+lightX*63+lightY*35)+"deg")
    if(now<until||Math.abs(tx-lightX)+Math.abs(ty-lightY)>.007)request()
  }
  function point(x:number,y:number,active:boolean){
    px=x;py=y;down=active&&!reduced
    request(reduced?0:610)
  }
  let base:number[]|undefined
  function rotate(e:DeviceOrientationEvent){
    if(e.beta===null||e.gamma===null||document.hidden)return
    const {beta,gamma}=e
    const gravity=screenGravity(beta,gamma,screen.orientation?.angle||0)
    if(!base)base=gravity
    const x=clamp((gravity[0]-base[0])*3.6,-1,1)
    const y=clamp(((gravity[1]-base[1])-(gravity[2]-base[2]))*1.65,-1,1)
    if(Math.abs(x-gx)+Math.abs(y-gy)<.028)return
    gx=x;gy=y;request()
  }
  function onArrival(){invalidate()}
  const cleanup=new AbortController(),options={signal:cleanup.signal,passive:true}
  const resized=new ResizeObserver(rebuild)
  resized.observe(nav);resized.observe(main)
  const changed=new MutationObserver(invalidate)
  changed.observe(main,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:["class","src"]})
  const selection=new MutationObserver(()=>{invalidate();request(reduced?0:610)})
  selection.observe(nav,{attributes:true,subtree:true,attributeFilter:["aria-current","data-hovering"]})
  wallpaper.onload=invalidate
  wallpaper.src="./aurora.webp"
  document.fonts.ready.then(invalidate)
  port.addEventListener("scroll",invalidate,options)
  const rebound=new MutationObserver(invalidate)
  rebound.observe(port,{attributes:true,attributeFilter:["style"]})
  main.addEventListener("load",invalidate,{...options,capture:true})
  main.addEventListener("animationend",invalidate,options)
  main.addEventListener("arrival",onArrival,options)
  nav.addEventListener("transitionend",invalidate,options)
  main.addEventListener("transitionend",invalidate,options)
  window.addEventListener("resize",rebuild,options)
  document.addEventListener("visibilitychange",invalidate,options)
  if(tilt&&!reduced)window.addEventListener("deviceorientation",rotate,options)
  window.addEventListener("orientationchange",()=>{base=undefined;gx=0;gy=0;rebuild()},options)
  request()
  return {point,destroy(){
    disposed=true;cancelAnimationFrame(frame);cleanup.abort()
    for(const name of ["--edge-angle","--glint-x","--glint-y"])app.style.removeProperty(name)
    resized.disconnect();changed.disconnect();rebound.disconnect();selection.disconnect();icons.clear()
  }}
}
