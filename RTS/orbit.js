'use strict'
window.createOrbit=function(T,scene,c,elevation=()=>0){
 const {PI,cos,sin,max,min,sqrt,exp}=Math,tau=PI*2
 const sat=x=>max(0,min(1,x))
 const lamps=Array.from({length:3},()=>{
  const light=new T.PointLight(0xffc476,0,12,1.7)
  scene.add(light)
  return light
 })
 const burns=[],pulses=[]
 const mask=document.createElement('canvas')
 mask.width=mask.height=512
 const ctx=mask.getContext('2d')
 const noise=ctx.createImageData(512,512)
 for(let i=0;i<512*512;i++){
  const x=(i%512-256)/256,z=((i>>9)-256)/256,a=Math.atan2(z,x)
  const radius=Math.hypot(x,z)*(.92+.036*sin(a*9)+.05*cos(19*a)+.03*cos(a*37))
  const streak=Math.pow(.5+.5*cos(a*76+sin(39*a)*3+sin(radius*17)*.42),5)
  const lift=.67+.18*sin(x*74+sin(z*49))+.09*sin(x*49+z*9)
  noise.data[i*4+3]=255*sat(1.22-radius*1.65+lift*.37+streak*.15)*(.52+.48*Math.random())
 }
 ctx.putImageData(noise,0,0)
 const scorch=new T.CanvasTexture(mask)
 function mark(position,scale,span=75){
  if(burns.length>=32)retire(burns.shift())
  const width=scale*2.5,divisions=Math.ceil(width*2)
  const sheet=new T.PlaneGeometry(width,width,divisions,divisions)
  sheet.rotateX(-PI/2);sheet.rotateY(Math.random()*tau)
  const points=sheet.attributes.position
  for(let i=0;i<points.count;i++){
   points.setY(i,elevation(position.x+points.getX(i),position.z+points.getZ(i))+.018)
  }
  const patch=new T.Mesh(sheet,new T.MeshBasicMaterial({map:scorch,transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-1}))
  patch.position.set(position.x,0,position.z)
  patch.renderOrder=-3
  scene.add(patch);burns.push({patch,age:0,span})
 }
 function retire(item){scene.remove(item.patch);item.patch.material.dispose();item.patch.geometry.dispose()}
 function flash(pos,height,color,energy,radius,life,delay=0){
  if(pulses.length>=56)pulses.shift()
  pulses.push({x:pos.x,z:pos.z,y:height,color,energy,radius,life,age:-delay})
 }
 function update(dt){
  const active=[]
  for(let i=burns.length-1;i>=0;i--){
   const item=burns[i]
   item.age+=dt
   item.patch.material.opacity=.78*sat(1.55-1.55*item.age/item.span)
   if(item.age>item.span)retire(burns.splice(i,1)[0])
  }
  for(let i=pulses.length-1;i>=0;i--){
   const item=pulses[i]
   if(item.age>=item.life){pulses.splice(i,1);continue}
   if(item.age>=0){
    item.power=item.energy*(1-item.age/item.life)**2
    active.push(item)
   }
   item.age+=dt
  }
  active.sort((a,b)=>b.power-a.power)
  lamps.forEach((light,index)=>{
   const pulse=active[index]
   light.intensity=pulse?.power||0
   if(!pulse)return
   light.position.set(pulse.x,pulse.y,pulse.z)
   light.color.set(pulse.color);light.distance=pulse.radius
  })
 }
 function reset(){
  for(const item of burns)retire(item)
  burns.length=pulses.length=0
  for(const light of lamps)light.intensity=0
 }
 function halo(x,y,r,tint,strength,aspect=1){
  if(strength<=0||r<=.01)return
  c.save();c.translate(x,y);c.scale(1,aspect)
  const g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,'#ffffff');g.addColorStop(.08,tint);g.addColorStop(.46,tint+'4a');g.addColorStop(1,tint+'00')
  c.globalAlpha=sat(strength);c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
 }
 function filament(x,y,width,color,opacity){
  c.strokeStyle=color;c.lineWidth=max(.48,width);c.globalAlpha=sat(opacity)
  c.beginPath();c.moveTo(x,y);c.lineTo(x-y*.075,0);c.stroke()
 }
 function outline(ctx,color,weight){
  ctx.strokeStyle='#07141ce6';ctx.lineWidth=weight+3;ctx.stroke()
  ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke()
 }
 function marker(ctx,x,y,r,left,color){
  const size=max(14,r+5)
  ctx.save();ctx.translate(x,y)
  ctx.beginPath();ctx.arc(0,0,size,0,tau)
  ctx.fillStyle='#07141cbb';ctx.fill()
  ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
  ctx.beginPath();ctx.arc(0,0,size,-PI/2,tau*sat(left/window.orbitalRules.warning)-PI/2)
  ctx.lineWidth=4.5;ctx.stroke()
  ctx.fillStyle=color;ctx.font='bold 21px Consolas,monospace'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('!',0,1)
  ctx.restore()
 }
 function warning(site,project,scale,aspect,left,color,incoming,reduced){
  const {radius}=window.orbitalRules
  const p=project(site),r=radius*scale
  if(p.x< -r-24||p.x>c.canvas.width+r+24||p.y< -r-24||p.y>c.canvas.height+r+24)return
  if(r<16)return marker(c,p.x,p.y,r,left,color)
  if(!reduced)draw(p,r,-max(.0001,left),aspect)
  c.save()
  c.beginPath()
  const arrows=[]
  for(let i=0;i<64;i++){
   const angle=i*tau/64
   const edge=project({x:site.x+cos(angle)*radius,z:site.z+sin(angle)*radius})
   if(i===0)c.moveTo(edge.x,edge.y)
   else c.lineTo(edge.x,edge.y)
   if(incoming&&i%8===0)arrows.push(edge)
  }
  c.closePath()
  c.fillStyle=color+(incoming?'1e':'0c');c.fill()
  outline(c,color,2.5)
  const offset=reduced?10:10+2.5*cos(left*tau)
  for(const edge of arrows){
   c.save();c.translate(edge.x,edge.y);c.rotate(Math.atan2(edge.y-p.y,edge.x-p.x))
   c.beginPath();c.moveTo(offset-4,-5);c.lineTo(offset+1,0);c.lineTo(offset-4,5)
   outline(c,color,2)
   c.restore()
  }
  c.restore()
 }
 function draw(p,r,age,aspect=.858){
  if(p.x< -r*2||p.x>c.canvas.width+2*r||p.y< -2*r||p.y>c.canvas.height+2*r)return
  const {x,y}=p
  c.save()
  c.globalCompositeOperation='lighter'
  if(age<0){
   const t=sat(1+age/window.orbitalRules.warning),closing=(1-t)**2
   c.translate(x,y);c.scale(1,aspect)
   for(let k=1;k<=2;k++){
    const a=(k%2?-1:1)*(t*2.3+k),rad=r*(.056+closing*(.42+k*.12))
    c.strokeStyle='#65dfff';c.lineWidth=min(2,max(1,r*.012));c.globalAlpha=.5*sat(t*6)
    for(let j=0;j<6;j++){
     c.beginPath();c.arc(0,0,rad,a+j*tau/6,a+(j+.84)*tau/6);c.stroke()
    }
   }
   for(let i=0;i<54;i++){
    const a=i*2.4+t*1.3,u=(t*1.4+i*.618)%1
    c.globalAlpha=sin(PI*u)*sat(t*4);c.fillStyle='#a8faff'
    const size=max(1,r*.014)
    c.fillRect(cos(a)*r*(1-u),sin(a)*r*(1-u),size,size)
   }
   c.restore();c.save();c.globalCompositeOperation='lighter'
   for(let k=-1;k<=1;k++){
    filament(x+k*r*closing*.69,y,min(5,r*.026),'#367dff',t*t*.67)
    filament(x+k*r*closing*.69,y,min(2,r*.006),'#bcffff',t*t)
   }
   halo(x,y,r*(.12+t*.65),'#177bff',t**5)
   halo(x,y,r*1.8,'#64edff',t**9,.036)
  }else{
   const power=exp(-age*2.75),wave=1-(1-sat(age/.58))**3
   const radius=r*(.12+.88*wave)
   if(age<1.5){
    c.save();c.translate(x,y);c.scale(1,aspect)
    const g=c.createRadialGradient(0,0,0,0,0,radius)
    g.addColorStop(0,'#00000000');g.addColorStop(.78,'#00408000')
    g.addColorStop(.94,'#67adff56');g.addColorStop(.98,'#d6fcffaa');g.addColorStop(1,'#c0ebff00')
    c.fillStyle=g;c.globalAlpha=sat(1-age/1.42)**2;c.fillRect(-radius,-radius,radius*2,radius*2)
    c.restore()
   }
   if(age<1.02){
    const intensity=sat(1-age),width=r*(.063+.092*power+.009*cos(65*age))
    for(const [s,col,a] of [[6,'#074bff',.045],[4.7,'#085bff',.065],[3.6,'#1869ff',.13],[2.9,'#1672ff',.21],[2.1,'#1a9dff',.27],[1.62,'#46dfff',.6],[1,'#eaffff',1],[.5,'#ffffff',1]])
     filament(x,y,width*s*intensity,col,a*sqrt(intensity))
    for(let i=0;i<12;i++){
     const u=age*8+i*2.4
     filament(x+cos(u)*width*1.24,y+sin(u)*width*.54,width*.04,'#a0ebff',intensity*.63)
    }
    halo(x,y,r*(.54+power*.91),'#1984ff',intensity*.66,.79)
    halo(x,y,r*2.8,'#8be9ff',power,.046)
    halo(x,y,r*.67,'#fffed6',power*1.6)
   }
  }
  c.restore()
 }
 return {draw,warning,marker,update,mark,flash,reset}
}
