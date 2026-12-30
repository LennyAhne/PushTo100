export type Vec = [number,number,number]
export type Mat = [Vec,Vec,Vec]
export const RADIUS=.284, END=2350
export const contacts=[770,1230,1490,1640]
export const faces=[1,2,3,4,5,6].map((value,i)=>{
  const axis=[1,2,0,0,2,1][i], sign=i<3?1:-1
  const pips:number[][]=[]
  if(value%2)pips.push([0,0])
  if(value>1)pips.push([.45,.45],[-.45,-.45])
  if(value>=4)pips.push([-.45,.45],[.45,-.45])
  if(value===6)pips.push([-.45,0],[.45,0])
  return {axis,sign,value,pips}
})
const {sin,cos,PI}=Math
const X=(a:number):Mat=>[[1,0,0],[0,cos(a),sin(a)],[0,-sin(a),cos(a)]]
const Z=(a:number):Mat=>[[cos(a),sin(a),0],[-sin(a),cos(a),0],[0,0,1]]
const Y=(a:number):Mat=>[[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)]]
const transform=(m:Mat,p:Vec):Vec=>[0,1,2].map(k=>p[0]*m[0][k]+p[1]*m[1][k]+p[2]*m[2][k]) as Vec
const mul=(a:Mat,b:Mat)=>b.map(v=>transform(a,v)) as Mat
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const smooth=(t:number)=>clamp(t)**2*(3-2*clamp(t))
export const topFace=(a:Mat)=>faces.find(f=>a[f.axis][1]*f.sign>.99999)?.value
export function rest(value:number,yaw:number) {
  // 1 = +Y, 2 = +Z, 3 = +X, opposite faces add to 7.
  return mul(Y(yaw),value===2?X(-PI/2):value===3?Z(PI/2):X(0))
}
export function displayPose(value:number){
  return value?mul(X(.96),rest(value,2.77)):mul(Z(-.25),mul(X(.53),rest(1,-2.36)))
}
export function trajectory(elapsed:number, value:number, seed:number) {
  const t=Math.max(0,Math.min(elapsed,END))
  const beats=[0,...contacts,1790],xs=[-.42,.19,.028,-.032,-.01,0],zs=[.04,-.10,.046,-.016,.005,0]
  const side=seed<.5?-1:1, variation=2*(seed%0.5)
  let i=0
  while(i<4 && t>=beats[i+1])i++
  const length=beats[i+1]-beats[i]
  const f=clamp((t-beats[i])/length)
  const lift=i===4?0:4*f*(1-f)*.221*(length/770)**2
  const travel=side*(xs[i]+(xs[i+1]-xs[i])*f)*(1-variation*.16)
  const depth=zs[i]+(zs[i+1]-zs[i])*f
  const zoom=smooth((t-1450)/900),camera=.49+zoom*.59
  const base=rest(value,PI-.39+(variation-.5)*.24)
  const tumble=[16.78,5.25,1.56,.31,0,0]
  const a=tumble[i]+(tumble[i+1]-tumble[i])*f
  const wobble=t<1490?0:Math.sin((t-1490)*.035)*.12*Math.exp(-(t-1490)*.008)*(1-smooth((t-1840)/200))
  const rotation=mul(Y(side*a*.46),mul(Z(side*(a*(.78+variation*.29)+wobble)),mul(X(a+2*wobble),base)))
  // Height of the mass centre when the lowest rounded corner touches the table.
  const support=RADIUS+(1-RADIUS)*rotation.reduce((sum,c)=>sum+Math.abs(c[1]),0)
  const size=(.167+.085*zoom+.02*depth)*(.77+.23*smooth(t/450))
  const ground=.803+depth-.188*zoom
  const cy=ground-size*support*cos(camera)-lift
  return {orientation:mul(X(camera),rotation),rotation,cy,ground,lift,size,travel,zoom}
}
