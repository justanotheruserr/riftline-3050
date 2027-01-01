'use strict'
window.drawVitals=function(c,u,q,scale,sel,col){
 const {min,max,round,floor}=Math
 const fraction=value=>min(1,max(0,value))
 const compact=scale<10,emphasis=sel||u.building
 // Every unit uses the same percentage per cell at a given zoom.
 const cells=scale<28?5:10
 const minWidth=emphasis?(compact?19:29):14
 const maxWidth=u.building?109:sel?69:59
 const span=max(minWidth,min(maxWidth,u.r*scale*(emphasis?1.2:1)))
 const pitch=max(3,round((span+1)/cells))
 const width=cells*pitch-1,height=compact?(emphasis?3:2):emphasis?4:3
 const x=round(q.x-width/2)
 const offset=max(scale*u.r*.54+height+2,u.jammed?height+35:0)
 const y=round(q.y-offset)
 const hp=fraction(u.hp/u.maxHp)
 const progress=u.progress<1?u.progress:u.queue?.[0]?.progress
 const shield=u.maxShield>0||u.shield>0
 const active=shield||progress!=null,track=compact?2:3
 c.save()
 c.fillStyle='#07151c'
 c.fillRect(x-1,y-1,width+2,height+2+(active?track+1:0))
 c.fillStyle='#394c55'
 c.fillRect(x,y,width,height)

 // Account for the gaps separately so 20% ends at a whole cell.
 const value=hp*cells
 const fill=value*(pitch-1)+floor(value)
 const filled=hp>0?min(width,max(1,fill)):0
 c.fillStyle=sel?'#cefa6e':col
 c.fillRect(x,y,filled,height)
 if(height>=4){
  c.fillStyle='#ffffff47'
  c.fillRect(x,y,filled,1)
 }
 c.fillStyle='#07151c'
 for(let i=1;i<cells;i++)c.fillRect(x+i*pitch-1,y,1,height)
 if(active){
  c.fillStyle=shield?'#103655':'#493d27'
  c.fillRect(x,y+height+1,width,track)
  c.fillStyle=shield?'#63dbff':'#f8cf6b'
  c.fillRect(x,y+height+1,width*fraction(shield?u.shield/(u.maxShield||window.supportRules.shieldHP):progress),track)
  if(shield){
   c.fillStyle='#07151c'
   for(let i=1;i<cells;i++)c.fillRect(x+i*pitch-1,y+height+1,1,track)
  }
 }
 if(u.code==='I6'&&!u.team&&(!compact||sel)){
  const left=x+width+3,top=y+floor(height/2)-4
  c.fillStyle='#072e26'
  c.fillRect(left-1,top-1,11,11)
  c.fillStyle='#72ffbd'
  c.fillRect(left+3,top,3,9)
  c.fillRect(left,top+3,9,3)
 }
 if(u.rank>0&&!u.team&&(!compact||sel)){
  const stripes=(u.rank-1)%3+1,tier=floor((u.rank-1)/3)
  const left=x-9,baseline=y+floor(height/2)+2*(stripes-1)-(tier?2:0)
  c.lineJoin='round'
  c.beginPath()
  for(let level=0;level<stripes;level++){
   const row=baseline-level*4
   c.moveTo(left-4,row+1)
   c.lineTo(left,row-1)
   c.lineTo(left+4,row+1)
  }
  if(tier===1){
   c.moveTo(left-4,baseline+4)
   c.lineTo(left+4,baseline+4)
  }else if(tier===2){
   c.moveTo(left,baseline+2)
   c.lineTo(left+3,baseline+4)
   c.lineTo(left,baseline+6)
   c.lineTo(left-3,baseline+4)
   c.closePath()
  }
  c.lineWidth=3.6
  c.strokeStyle='#141b20'
  c.stroke()
  c.lineWidth=1.8
  c.strokeStyle='#ffd477'
  c.stroke()
 }
 c.restore()
 return y
}

