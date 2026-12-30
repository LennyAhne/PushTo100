import type {Mat} from './die'

// Small software ray caster for a rounded crystal cube. Each ray starts at the
// front of the enclosing box, then steps to the bevel. It also works without a GPU.
const {abs,min,max,sqrt}=Math
const saturate=(n:number)=>min(1,max(0,n))
const glint=(n:number,width:number)=>saturate(1-abs(n)/width)**2
export function renderDie(out:Uint8ClampedArray,size:number,m:Mat,radius:number){
 const core=1-radius,px=3.44/size
 const [[ax,ay,az],[bx,by,bz],[cx,cy,cz]]=m
 const ia=1/(az||1e-12),ib=1/(bz||1e-12),ic=1/(cz||1e-12)
 for(let row=0;row<size;row++){
  const y=1.72-(row+.5)*px
  for(let col=0;col<size;col++){
   const off=(row*size+col)*4,x=(col+.5)*px-1.72
   const x0=x*ax+y*ay,y0=x*bx+y*by,z0=x*cx+y*cy
   let z=min(abs(ia)-x0*ia,abs(ib)-y0*ib,abs(ic)-z0*ic)
   if(z<max(-abs(ia)-x0*ia,-abs(ib)-y0*ib,-abs(ic)-z0*ic)) continue
   let u=0,v=0,w=0,du=0,dv=0,dw=0,d=0
   for(let j=0;j<13;j++){
    u=x0+z*az;v=y0+z*bz;w=z0+z*cz
    du=u-max(-core,min(core,u));dv=v-max(-core,min(core,v));dw=w-max(-core,min(core,w))
    d=sqrt(du*du+dv*dv+dw*dw)-radius
    if(d<.0005)break
    z-=d
   }
   if(d>px*.7)continue
   const au=abs(u),av=abs(v),aw=abs(w)
   let p,q,face
   if(av>=au&&av>=aw){p=u;q=w;face=v>0?1:6}
   else if(aw>=au){p=u;q=v;face=w>0?2:5}
   else{p=w;q=v;face=u>0?3:4}
   // Thin clearcoat over slightly convex faces.
   du+=.023*u;dv+=.023*v;dw+=.023*w
   const inv=1/sqrt(du*du+dv*dv+dw*dw)
   const nx=(du*ax+dv*bx+dw*cx)*inv,ny=(du*ay+dv*by+dw*cy)*inv,nz=max(0,(du*az+dv*bz+dw*cz)*inv)
   const rx=2*nz*nx,ry=2*nz*ny,rz=2*nz*nz-1
   const dot=nx*(-.34)+ny*.76+nz*.54
   const edge=saturate((max(abs(p),abs(q))-.60)/.37)
   const fresnel=(1-nz)**3
   const bright=saturate(.38+dot*.45+y*.25+x*.13)
   const band=glint(y+.25*x+.23*nx-.15,.83)
   const haze=glint(x+.47*y+.68,.91)
   const deep=glint(abs(y+.16*x)-.48,.46)
   const light=glint(ry-.74+.13*rx,.135)*saturate(1-rz)*.83
     +glint(rx+.935,.062)*saturate(1-abs(ry))*.83
     +glint(rx-.823-.19*ry,.053)*saturate(.7+rz)*.85
     +glint(ry+.83-.11*rx,.1)*.86
     +glint(rx+.53,.31)*glint(ry-.67,.38)*1.12
   const caustic=glint(max(abs(p),abs(q))-.84,.18)*(.72+.28*ny)+edge*.24
   const hot=light*192+fresnel*146+caustic*54
   let red=53+73*bright+42*nx+32*edge+hot+27*deep
   let green=12+64*bright+22*ny+41*haze+12*edge+hot+15*deep
   let blue=146+97*bright+46*band+55*haze+28*edge+hot
   if(edge<.4){
    let dist=face%2?p*p+q*q:9
    if(face>1)dist=min(dist,(p-.45)**2+(q-.45)**2,(p+.45)**2+(q+.45)**2)
    if(face>=4)dist=min(dist,(abs(p)-.45)**2+(abs(q)-.45)**2)
    if(face===6)dist=min(dist,(abs(p)-.45)**2+q*q)
    const hole=sqrt(dist)-(face===1?.215:face<=3?.174:.145)
    const mask=saturate(.5-hole*max(.38,nz)/px)
    const rim=glint(hole-.008,.043),highlight=glint(hole-.043,.042)
    const pearl=255-13*(1-dot)-35*saturate(1+hole/.05)
    red=(red*(1-.64*rim)+44*highlight)*(1-mask)+(pearl+6)*mask
    green=(green*(1-.7*rim)+52*highlight)*(1-mask)+(pearl+2)*mask
    blue=(blue*(1-.4*rim)+45*highlight)*(1-mask)+(255-10*saturate(1+hole/.04))*mask
   }
   out[off]=red;out[off+1]=green;out[off+2]=blue;out[off+3]=255*saturate(1-d/px)
  }
 }
}
