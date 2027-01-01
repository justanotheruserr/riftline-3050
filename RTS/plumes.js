'use strict'
window.createPlumes=function(c){
 const {min,max,sin,cos,exp,sqrt,floor,abs,PI}=Math
 const sat=x=>min(1,max(0,x)),smooth=x=>x*x*(3-2*x)
 const mix=(a,b,t)=>a+t*(b-a)
 let seed=67923
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const table=Float32Array.from({length:65536},random)
 function noise(x,y){
  const u=floor(x),v=floor(y),i=(u+256*v)&65535
  const a=smooth(x-u),b=smooth(y-v)
  return mix(mix(table[i],table[(i+1)&65535],a),mix(table[(i+256)&65535],table[(i+257)&65535],a),b)
 }
 function folds(x,y){
  let value=0
  for(let weight=.52;weight>.013;weight*=.51){
   value+=weight*noise(x,y)
   const u=1.72*x-1.13*y
   y=1.13*x+1.72*y;x=u
  }
  return value-.52
 }
 function surface(size){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  return canvas
 }
 function flare(hot,warm){
  const sprite=surface(96),ctx=sprite.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,hot);g.addColorStop(.22,warm+'a8');g.addColorStop(.56,warm+'38');g.addColorStop(1,warm+'00')
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
  return sprite
 }
 const glow=flare('#fffcdb','#ff6913'),blue=flare('#f8ffff','#48bdff'),shade=flare('#0f0906','#1b1410')
 const spectrum=[[37,31,29],[100,42,19],[183,48,8],[243,82,8],[255,145,24],[255,201,71],[255,238,159],[255,255,237]]
 const tints=[[158,134,97],[236,194,147],[225,234,239],[214,203,181]]
 function billow(index){
  const size=144,frames=Array.from({length:10},()=>surface(size))
  const images=frames.map(frame=>frame.getContext('2d').createImageData(size,size))
  const offset=32.7*index+65.3
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
   const x=(col+.5)*2/size-1,y=(row+.5)*2/size-1
   const d=sqrt(x*x+y*y)
   if(d>=1)continue
   const u=x*2.9+offset,v=y*2.9+offset
   const wx=folds(u,v),wy=folds(v+6.21,u-8.14)
   const ridge=folds(u+1.35*wy,v-1.6*wx)
   const cloud=folds(1.94*u+wx*2,1.94*v+wy*2)
   const density=.69-d+wx*.37+wy*.34+ridge*.57+cloud*.32
   const alpha=smooth(sat((density+.12)*3.3))*smooth(sat((1-d)*6))
   const light=sat(.45-.24*x-.37*y+.95*ridge+.52*cloud-.31*density)
   const soot=23+light*93
   const thermal=.58*density+.64*cloud+.28*ridge-abs(wy)*.34
   for(let frame=0;frame<images.length;frame++){
    const rgba=images[frame].data,k=(row*size+col)*4
    if(frame<4){
     const color=tints[frame],gain=.69+.49*light
     for(let j=0;j<3;j++)rgba[k+j]=color[j]*gain
     rgba[k+3]=alpha*(156+sat(density*1.8)*98)
    }else{
     const heat=frame===4?0:sat(thermal+(frame-5)*.173),step=min(6.999,heat*7),low=floor(step)
     const ramp=smooth(sat(heat*4))
     for(let j=0;j<3;j++){
      const flame=mix(spectrum[low][j],spectrum[low+1][j],step-low)
      rgba[k+j]=mix(soot+(j===0?5:j===1?1:-2),flame,ramp)
     }
     rgba[k+3]=alpha*255
    }
   }
  }
  frames.forEach((frame,i)=>frame.getContext('2d').putImageData(images[i],0,0))
  return frames
 }
 const clouds=Array.from({length:4},(_,i)=>billow(i))
 function stamp(sprite,x,y,r,alpha,h=r){
  if(alpha<.009||r<.35)return
  c.globalAlpha=min(alpha,1)
  c.drawImage(sprite,x-r,y-h,r*2,h*2)
 }
 function puff(f,r,t,start){
  const dust=f.kind==='dust'
  const tint=!dust?4:f.color==='#f3fcff'?2:f.color==='#eec293'?1:f.color==='#998360'?0:3
  const x=r*(cos(f.seed)*(.26+t*.5)+t*t*.78),y=-r*(t*(dust?.95:2.6)+sin(f.seed)*.17)
  const size=r*(.36+sqrt(t)*(dust?1.44:1.2))
  const opacity=(dust?.46:.76)*sat((t+.035)*8)*(1-t)**1.45
  stamp(clouds[start&3][tint],x,y,size,opacity,size*(dust?.74:1.1))
  if(size>9)stamp(clouds[(start+1)&3][tint],x-size*.29,y+size*.23,size*.72,opacity*.63)
 }
 function fragments(r,t,start,count,ion,solid){
  c.lineCap='round'
  for(let i=0;i<count;i++){
   const n=start+i*5,chip=solid&&i%3===1
   const life=(chip?.87:1)*(.42+.58*table[n])
   const u=t/life
   if(u>=1)continue
   const angle=table[n+1]*2*PI,d=r*(.66+table[n+2]*1.62)
   const dx=d*cos(angle),dy=d*sin(angle)*.82,lift=r*(.06+table[n+3]**2*1.15)
   const travel=u*(1.72-.72*u),x=dx*travel,y=dy*travel-lift*4*u*(1-u)
   const a=sat(4*(1-u)),width=max(.72,min(4,r*(.022+table[n+4]*.049)))
   if(chip){
    c.save();c.translate(x,y);c.rotate(angle+u*(4+i*.73))
    c.globalAlpha=a;c.fillStyle='#211e1d';c.fillRect(-width,-width*.56,width*2,width*1.1)
    c.fillStyle=u<.32?'#ff932d':'#807365';c.fillRect(-width,-width*.56,width*1.6,width*.32)
    c.restore()
    continue
   }
   const tail=max(0,u-.14*(1-u))
   const prev=tail*(1.72-.72*tail)
   c.globalAlpha=a;c.lineWidth=width*.85;c.strokeStyle=ion?'#6bdeff':u<.37?'#ff9d2b':'#ff6015'
   c.beginPath();c.moveTo(dx*prev,dy*prev-4*lift*tail*(1-tail));c.lineTo(x,y);c.stroke()
   c.fillStyle=ion?'#ebffff':'#fff8b9';c.fillRect(x-width*.5,y-width*.5,width,width)
   if(i%3===0)stamp(ion?blue:glow,x,y,width*3.6,a*.74)
  }
 }
 function explosion(f,r,t,start,detail){
  const orbital=f.kind==='orbital',major=orbital||f.other?.major
  const large=major&&r>=14
  const burn=t/(major?.34:.66),front=1-exp(-burn*6.6)
  const flash=sat(1-burn*3.4),hot=orbital?blue:glow
  const spin=table[start]*PI*2
  stamp(shade,0,r*.15,r*(.83+front*1.15),.82*(1-t),r*(.5+front*.64))
  if(burn<1&&r>8){
   const count=large?18:Math.ceil(8*detail),shock=1-exp(-burn*4)
   for(let i=0;i<count;i++){
    const angle=spin+2*PI*i/count
    const distance=r*shock*(1.3+table[start+i]*.46),size=r*(.19+.68*sqrt(burn))
    stamp(clouds[i&3][3],cos(angle)*distance,sin(angle)*distance*.82,size,(1-burn)**1.7*.81,size*.77)
   }
  }
  const count=large?11:r>8?Math.ceil(6*detail):3
  for(let i=0;i<count;i++){
   const n=start+i*7,angle=spin+2.4*i,core=i===count-1
   const delay=core?0:table[n]*.24
   const age=burn-delay
   if(age<0)continue
   const bloom=1-exp(-age*5.3),drift=t*t
   const reach=core?0:(.34+table[n+1]*.58)*(bloom+t*.37)
   const x=r*(cos(angle+.31*t)*reach+drift*(.51+table[n+2]))
   const y=r*(sin(angle+.31*t)*reach*.78-t*(.76+table[n+3]*1.6)-.15*bloom)
   const size=r*(core?1.1:.57+.48*table[n+4])*(.17+.72*bloom+.6*sqrt(t))
   const opacity=sat((age+.035)*12)*smooth(sat((1-t)*1.47))*(1-.36*t)
   const heat=5*sat(1-age*(core?1.38:.82+table[n+5]*.62))
   const frames=clouds[(start+i)&3],index=floor(heat)
   stamp(frames[4+index],x,y,size,opacity,size*(1+t*.36))
   if(heat>index)stamp(frames[5+index],x,y,size,opacity*(heat-index),size*(1+t*.36))
  }
  if(burn<1.4){
   c.globalCompositeOperation='lighter'
   stamp(hot,0,-r*.15,r*(1+front*1.18),flash*.51+.13*sat(1-burn))
   stamp(hot,0,0,r*1.45,flash*.49,r*.48)
   c.globalCompositeOperation='source-over'
   fragments(r,burn/1.4,start+121,large?32:Math.ceil(10*detail),orbital,true)
  }
  if(large&&t>.12&&t<.82){
   for(let i=0;i<12;i++){
    const n=start+i*4,u=(t-.12-table[n]*.26)*2.3
    if(u<0||u>1)continue
    const x=r*((table[n+1]-.5)*1.5+u*.52+.12*sin(8*u+i)),y=r*(table[n+2]-.5-1.93*u)
    stamp(glow,x,y,max(2,min(9,r*.11)),sin(u*PI))
   }
  }
 }
 function draw(f,p,r,t,detail=1){
  const pad=r*4
  if(t>=1||r<=0||p.x< -pad||p.x>c.canvas.width+pad||p.y< -pad||p.y>c.canvas.height+pad)return
  const start=floor((f.seed||0)*9123)&32767
  c.save();c.translate(p.x,p.y);c.globalAlpha=1;c.globalCompositeOperation='source-over'
  if(f.kind==='dust'||f.kind==='smoke')puff(f,r,t,start)
  else if(f.kind==='sparks'){
   const ion=f.color==='#7cfaff'
   stamp(ion?blue:glow,0,0,r*1.3,sat(1-t*2.4))
   fragments(r,t,start,Math.ceil((r<7?4:8)*detail),ion,false)
  }else explosion(f,r,t,start,detail)
  c.restore()
 }
 return {draw}
}
