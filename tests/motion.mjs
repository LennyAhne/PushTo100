import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dockSpring,settleTime,sheetPose,center} from '../lib/motion.ts'

test('Release between tabs starts at the last displayed position, then overshoots and settles',()=>{
  for(const [from,to] of [[.498,0],[.502,1],[1.498,1],[1.502,2]]){
    const at=t=>dockSpring(from,to,0,t).position
    assert.equal(at(0),from)
    const between=at(.075)
    assert(between>Math.min(from,to)&&between<Math.max(from,to))
    assert((at(.21)-to)*(from-to)<0)
    assert(Math.abs(at(.21)-to)<.034)
    assert(Math.abs(at(settleTime-.001)-to)<.001)
    assert.equal(at(settleTime),to)
  }
})
test('Release velocity affects travel but never changes the selected tab',()=>{
  for(const v of [-40,-2,0,2,40]){
    const at=t=>dockSpring(.57,1,v,t)
    assert.equal(at(0).position,.57)
    assert(Math.abs(at(0).speed)<=4.2)
    assert.deepEqual(at(.65),{position:1,speed:0})
  }
  assert(dockSpring(.57,1,2,.03).position>dockSpring(.57,1,-2,.03).position)
})
test('A spring can reverse mid-flight without a positional jump',()=>{
  const moving=dockSpring(0,2,0,.115)
  const reverse=dockSpring(moving.position,0,moving.speed,0)
  assert.equal(reverse.position,moving.position)
  assert.equal(dockSpring(moving.position,0,moving.speed,settleTime).position,0)
})
test('Sheets match visible button bounds on opening and return to them on close',()=>{
  const panel={left:0,top:160,width:393,height:692}
  for(const item of [{left:336,top:20,width:41,height:41},{left:35,top:535,width:360,height:51},{left:22,top:470,width:338,height:55},{left:47,top:144,width:290,height:290}]){
    for(const closing of [false,true]){
      const small=sheetPose(item,panel,closing?1:0,closing)
      assert.equal(center(panel).x+small.dx,center(item).x)
      assert.equal(center(panel).y+small.dy,center(item).y)
      assert(Math.abs(panel.width*small.sx-item.width)<.0001)
      assert(Math.abs(panel.height*small.sy-item.height)<.0001)
      const big=sheetPose(item,panel,closing?0:1,closing)
      assert(big.dx===0&&big.dy===0&&big.sx===1&&big.sy===1)
      for(let i=1;i<100;i++){
        const step=sheetPose(item,panel,i/100,closing)
        assert(step.sx>0&&step.sy>0&&step.progress<1.02)
      }
    }
  }
})
