export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))

// A captured pointer can travel anywhere on the screen. Only its current
// horizontal position chooses the tab, for both preview and release.
export function dockTarget(clientX:number,left:number,step:number,count=3){
  const at=(clientX-left)/step-.5
  const edge=clamp(at,0,count-1)
  const position=edge+.042*Math.tanh((at-edge)*3)
  return {position,slot:clamp(Math.floor(at+.5),0,count-1)}
}

// The glass uses one sample per pixel. Reflect the brightness and blue tones
// of the content without separating RGB or introducing a magenta fringe.
export function glassTone(red:number,green:number,blue:number,light:number){
  const brightness=.213*red+.715*green+.072*blue
  const tone=brightness+(255-brightness)*light
  const tint=Math.min(255-tone,(8+Math.max(0,blue-red)*.27)*(1-light))
  return [Math.max(0,tone-tint*.65),tone,tone+tint]
}

// A capsule's two semicircles meet its straight sides with continuous normals.
// Map the visible bevel to a compressed, reflected strip of the scene beneath.
export function rimPoint(x:number,y:number,width:number,height:number,depth:number){
  const r=height*.5,dx=x-clamp(x,r,width-r),dy=y-r
  const length=Math.hypot(dx,dy),inset=r-length
  if(inset<0||inset>=depth||length===0)return null
  const nx=dx/length,ny=dy/length,t=inset/depth
  // Quarter-round bevel. Bend a perpendicular ray at the air/glass
  // interface using Snell's law, and weight the reflection with Fresnel.
  const sinI=1-t,cosI=Math.sqrt(1-sinI*sinI)
  const index=1.49,sinT=sinI/index,cosT=Math.sqrt(1-sinT*sinT)
  const sinBend=sinI*cosT-cosI*sinT,cosBend=cosI*cosT+sinI*sinT
  const offset=inset+5-33*sinBend/cosBend
  const rs=(cosI-index*cosT)/(cosI+index*cosT)
  const rp=(index*cosI-cosT)/(index*cosI+cosT)
  const fresnel=(rs*rs+rp*rp)*.5
  const strength=Math.min(1,inset*1.6)*(1-t*t)
  return {x:x+nx*offset,y:y+ny*offset,nx,ny,strength,fresnel,sinI,cosI}
}

// Preserve the source colour with one common ray for all RGB channels.
// Suppress only the magenta excess in the reflected light.
export function reflectedTone(red:number,green:number,blue:number,light:number){
  const [r,g,b]=glassTone(red,green,blue,light)
  const mix=.73*(1-light)
  red=Math.min(red,green+Math.max(0,red-blue)+16)
  return [r*.27+red*mix+186.15*light,g*.27+green*mix+186.15*light,b*.27+blue*mix+186.15*light]
}

// Use gravity in the screen plane. This avoids a left/right flip as the phone
// crosses vertical, where the orientation sensor can switch its angle ranges.
export function screenGravity(beta:number,gamma:number,degrees:number){
  const radians=Math.PI/180
  const forward=beta*radians,roll=gamma*radians,rotation=degrees*radians
  const x=Math.sin(roll)*Math.cos(forward),y=Math.sin(forward)
  return [x*Math.cos(rotation)+y*Math.sin(rotation),y*Math.cos(rotation)-x*Math.sin(rotation),Math.cos(roll)*Math.cos(forward)]
}
