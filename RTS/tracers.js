'use strict'
window.createTracers=function(c){
 const {sin,cos,min,max,PI,atan2,hypot,sqrt}=Math
 const clamp=x=>min(1,max(0,x))
 // Tint, visible size, duration, burst count, interval, arc cap, arc slope.
 const patterns={
  '01':['ff9829',1.64,.293],
  '02':['ffcc71',1.24,.238,2,.114],
  '03':['ff7429',1.58,.785,1,0,9.3,.56],
  '04':['ff9132',1.05,.584,3,.098,5.8,.38],
  '05A':['ffaf4a',.66,.194,4,.055],
  '05B':['b6efff',.81,.205,2,.074],
  '05C':['b8a7ff',.88,.339],
  '05D':['76dcff',.94,.302],
  '05F':['a8f6c5',.73,.239,2,.132],
  '06':['ff873c',.87,.247,3,.079],
  '07':['e5f2ff',.62,.173,2,.038],
  '08':['ffb860',.87,.413,4,.069,2.44,.21],
  '09':['ffe5ad',.9,.335,2,.136,1.24,.16],
  '10':['ff6c28',1.29,.482,2,.094,1.88,.18],
  '11':['80e8ff',1.44,.42,2,.064],
  I1:['ffbd58',.59,.206,3,.077],
  I2:['ffb52b',.94,.522,1,0,3.18,.29],
  I3:['95e3ff',.78,.183],
  I4:['eff9ff',.92,.245],
  I5:['90ffb1',.84,.532],
  I6:['49ffb4',.76,.64],
  I7:['ff78ba',.79,.344],
  block:['7cdfff',1.23,.373],
  drones:['5bffdc',.97,.616],
  B4:['ffd38c',1.13,.462,2,.155,4.4,.46],
  B5:['ff3e67',1.14,.326],
  B13:['a3ffd9',1.21,.761]
 }
 const finishes={
  US:['ffb661',1,1.08,.92],
  RU:['ff6a38',1.079,.88,1.15],
  CN:['ffdf8b',.939,1.18,.84],
  JP:['8eeaff',.893,.96,.98],
  AX:['c0ff69',1.12,1.03,1.04]
 }
 function tintMix(a,b,ratio){
  return '#'+[0,2,4].map(i=>{
   const channel=s=>parseInt(s.slice(i,i+2),16)
   return Math.round(channel(a)*(1-ratio)+channel(b)*ratio).toString(16).padStart(2,'0')
  }).join('')
 }
 function profile(id,kind){
  const code=id.split('-').pop(),faction=id.includes('-')?id.split('-')[0]:''
  const role=kind==='block'?'block':kind==='repair'&&code==='05F'?'drones':code
  const [rgb,size,life,count=1,gap=0,arc=0,rise=.30]=patterns[role]||patterns.I1
  const [cast,pace,stretch,girth]=finishes[faction]||[rgb,1,1,1]
  const mix=kind==='heal'?.05:kind==='repair'||kind==='block'?.16:faction==='AX'?.68:.38
  return {role,faction,tint:tintMix(rgb,cast,mix),size,life:life*pace,count,gap:gap*pace,arc:arc*pace,rise,stretch,girth}
 }
 const flares=new Map()
 function sprite(paint){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=96
  paint(sheet.getContext('2d'))
  return sheet
 }
 function bloom(color){
  if(!flares.has(color))flares.set(color,sprite(ctx=>{
   const g=ctx.createRadialGradient(48,48,0,48,48,48)
   for(const [at,rgb] of [[0,'#ffffff'],[.073,'#fffef1ee'],[.18,color+'bc'],[.36,color+'52'],[.65,color+'19'],[1,color+'00']])g.addColorStop(at,rgb)
   ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
  }))
  return flares.get(color)
 }

 // Generate a small reusable sequence once. The turbulent outer tongues
 // cool faster than the bright root, so each frame has a distinct contour.
 const grain=new Float32Array(4096)
 let state=7512
 for(let i=0;i<grain.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0
  grain[i]=state/2147483648-1
 }
 function noise(x,y){
  const ix=Math.floor(x),iy=Math.floor(y)
  const left=ix&63,right=(ix+1)&63,top=(iy&63)<<6,bottom=((iy+1)&63)<<6
  let u=x-ix,v=y-iy
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  return (grain[top+left]*(1-u)+grain[top+right]*u)*(1-v)
        +(grain[bottom+left]*(1-u)+grain[bottom+right]*u)*v
 }
 function incandescent(sample){
  return sprite(ctx=>{
   const pixels=ctx.createImageData(96,96),rgba=pixels.data
   for(let j=0;j<96;j++)for(let i=0;i<96;i++){
    const heat=sample((i+.5)/96,(j-47.5)/48)
    if(heat<=.002)continue
    const index=4*(j*96+i)
    rgba[index]=255
    rgba[index+1]=77+203*heat
    rgba[index+2]=17+212*heat*heat
    rgba[index+3]=255*heat
   }
   ctx.putImageData(pixels,0,0)
  })
 }
 const flame=Array.from({length:6},(_,frame)=>incandescent((x,y)=>{
  const u=x-.16,drift=frame*1.2
  const bend=noise(x*6-drift,y*4+drift)
  const curl=noise(x*13+drift+bend,y*11-drift+bend)
  const grain=noise(28*x,21*y+drift)
  const turbulence=bend*.46+curl*.3+grain*.18
  const radius=.11+.19*clamp(u*5)
  const side=(y+u*bend*.31)/radius
  const length=(u-.21)*2.04
  const fuel=1-length*length-side*side+turbulence*1.4
  const core=Math.exp(-u*u*8-y*y*58)*1.47
  const jet=Math.exp(-((u-.07)**2)*86-y*y*5)
  const rim=clamp(x*9)*clamp((1-x)*12)*clamp((1-Math.abs(y))*7)
  return rim*(core+max(0,fuel)*.53+jet*(.43+turbulence))
 }))
 const streak=incandescent((x,y)=>{
  const falloff=clamp((1-x)*12),energy=x*x*falloff
  const offset=y/(.38+.62*x)
  return energy*(1.65*Math.exp(-98*offset*offset)+.48*Math.exp(-12*offset*offset)+.11*Math.exp(-3*y*y))
 })
 function stamp(image,x,y,rx,ry,alpha){
  if(alpha<.008||rx<=0||ry<=0)return
  c.globalAlpha=clamp(alpha)
  c.drawImage(image,x-rx,y-ry,2*rx,2*ry)
 }
 function glow(point,color,radius,alpha){
  stamp(bloom(color),point.x,point.y,radius,radius,alpha)
 }
 function tongue(a,b,color,width,alpha,tip=.85){
  if(alpha<.008)return
  const dx=b.x-a.x,dy=b.y-a.y,ratio=width/max(.01,hypot(dx,dy))
  const mx=a.x+dx*tip,my=a.y+dy*tip
  c.globalAlpha=clamp(alpha);c.fillStyle=color
  c.beginPath();c.moveTo(a.x,a.y)
  c.lineTo(mx-dy*ratio,my+dx*ratio);c.lineTo(b.x,b.y)
  c.lineTo(mx+dy*ratio,my-dx*ratio);c.closePath();c.fill()
 }
 function plume(origin,angle,size,color,alpha){
  if(alpha<.008)return
  c.save();c.translate(origin.x,origin.y);c.rotate(angle)
  stamp(bloom(color),size*.49,0,size*1.24,size*.43,alpha)
  stamp(bloom(color),0,0,size*.17,size*.77,alpha*.54)
  stamp(bloom(color),0,0,size*.74,size*.74,alpha*.84)
  c.restore()
 }
 function sparks(origin,heading,spread,size,seed,age,color,count){
  if(age>=1)return
  const fade=1-age,travel=size*(1-fade*fade)
  for(let i=0;i<count;i++){
   const phase=seed+i*2.4,angle=heading+spread*sin(phase)
   const radius=travel*(.68+.32*cos(phase*3.7))
   const dx=cos(angle)*radius,dy=sin(angle)*radius
   const end={x:origin.x+dx,y:origin.y+dy+size*age*age*.26}
   const start={x:end.x-.31*dx,y:end.y-.31*dy-size*age*age*.12}
   const width=max(.52,size*.018)
   tongue(start,end,color,width,fade*.98)
   if(i%2===0)glow(end,color,width*4,fade*.82)
  }
 }
 function ignition(p,heading,size,seed,t,heavy,small,rocket,alien,detail){
  const age=t/(rocket?.23:heavy?.37:.33)
  if(age>=2)return
  const reach=size*(small?.84:heavy?1.63:1.21)
  const frame=(Math.floor(seed*13+age*5)%flame.length+flame.length)%flame.length
  const tint=alien?'#ffe65c':'#ff852b'
  c.save();c.translate(p.x,p.y);c.rotate(heading)
  if(age<1){
   const flash=clamp(1.23-age*1.25)**1.47
   const length=reach*(.65+.53*sqrt(age))
   const breadth=reach*(.28+.41*age)
   stamp(bloom(tint),length*.24,0,reach*1.47,reach*1.07,flash*.48)
   stamp(flame[frame],length*.68,0,length,breadth,flash)
   stamp(bloom('#ffcc84'),length*.19,0,length*.75,breadth*.47,flash)
   if(heavy){
    c.save();c.rotate(1.21)
    stamp(flame[(frame+3)%6],length*.24,0,length*.35,breadth*.38,flash*.74)
    c.rotate(-2.42)
    stamp(flame[(frame+2)%6],length*.21,0,length*.31,breadth*.44,flash*.82)
    c.restore()
   }
  }
  const count=Math.ceil((heavy?16:small?5:9)*detail)
  const pixel=min(2.6,.48+reach*.017)
  for(let i=0;i<count;i++){
   const phase=seed+i*2.39
   const life=age/(1.24+.68*sin(phase*5))
   if(life>=1)continue
   const spread=(.77+.44*sin(i+seed))*sin(phase)
   const radius=reach*(.8+.61*cos(phase*3.31))*(2-life)*life
   const bright=clamp(1.26-1.21*life)*(.77+.23*cos(phase*7))
   c.save();c.rotate(spread)
   const length=max(pixel*2,reach*(.18+.09*sin(phase*2))*(1-life))
   stamp(streak,radius-length*.42,0,length*.5,pixel*3.8,bright)
   stamp(bloom(tint),radius,0,pixel*3.6,pixel*2.9,bright)
   c.restore()
  }
  c.restore()
 }
 function signature(style,point,angle,radius,t,alpha){
  if(!style?.faction||alpha<.02)return
  const light=bloom(style.tint)
  c.save();c.translate(point.x,point.y);c.rotate(angle)
  const dab=(x,y,w,h,a)=>stamp(light,x*radius,y*radius,w*radius,h*radius,alpha*a)
  switch(style.faction){
   case 'US':
    dab(-.5,0,.68,.16,.86)
    dab(-1.12,0,.26,.13,.61)
    break
   case 'RU':
    for(let i=-1;i<=1;i+=2){
     dab(-.58,.16*i,.64,.21,.9)
     dab(-.99,.22*i,.16,.15,.66)
    }
    break
   case 'CN':
    for(let i=0;i<4;i++)dab(-.14-i*.31,0,.18,.29-.04*i,.88-.13*i)
    break
   case 'JP':
    dab(-.16,0,.19,.69,.82)
    dab(-.68,0,.1,.35,.55)
    break
   case 'AX':
    for(let i=0;i<9;i++)dab(-i*.16,sin(i*.92+t*18)*.22,.29,.21,.91-i*.075)
    break
  }
  c.restore()
 }
 function shot(q,angle,distance,head,t,size,width,small,heavy,alien,style){
  const exposure=clamp((.76-t)/.16)
  if(!exposure)return
  const length=min(distance*head,size*(heavy?5.2:small?3.9:4.6)*(style?.stretch||1),distance*.48)*exposure
  if(length<.1)return
  const thickness=width*(small?.78:heavy?1.24:1)*(style?.girth||1)
  const tint=style?.tint||(alien?'#ffe95e':'#ff8224')
  c.save();c.translate(q.x,q.y);c.rotate(angle)
  const light=bloom(tint)
  const trail=(x,y,w,h,power)=>stamp(light,-x*length,y*thickness,w*length,h*thickness,exposure*power)
  switch(style?.role){
   case '01':
    trail(.15,0,.36,11,.35)
    for(let i=-1;i<=1;i+=2){
     c.save();c.rotate(.27*i)
     stamp(streak,-.29*length,0,.19*length,thickness*3.6,.54*exposure)
     c.restore()
    }
    break
   case '02':
    trail(.13,0,.06,5,.76);trail(.31,0,.08,3,.48)
    break
   case '05A':
    trail(.61,0,.33,2,.84);trail(.91,0,.12,1.7,.66)
    break
   case '05B':
    for(const side of [-1,1])trail(.37,side*2,.41,2.4,.88)
    break
   case '05C':
    for(let i=0;i<11;i++)trail(.085*i,sin(i*1.2-23*t)*3.7,.14,2.87,.83-i*.05)
    break
   case '05D':
    trail(.074,0,.16,11,.91)
    trail(.28,0,.08,6,.6)
    break
   case '05F':
    for(const side of [-1,1])for(let i=0;i<7;i++)trail(i*.13,side*3.2*sin(i*.7+12*t),.19,2,.63)
    break
   case '06':
    for(let i=0;i<5;i++)trail(.25+i*.14,sin(i*11+t*5)*i,.09,1.44,.88)
    break
   case '07':
    trail(.46,0,.61,1.21,.93)
    break
  }
  const narrow=style?.role==='07'||style?.role==='I1'
  stamp(streak,-.47*length,0,length*.5,thickness*(narrow?4.2:6.4),exposure)
  stamp(bloom(tint),-length*.1,0,length*.44,thickness*5.3,exposure*.53)
  stamp(bloom(tint),0,0,thickness*6.7,thickness*4.2,exposure*.95)
  stamp(bloom('#fff4bd'),0,0,thickness*2.8,thickness*1.8,exposure)
  c.restore()
 }
 function draw(f,p,r,t,dest,scale,detail=1){
  if(t>=1)return
  const dx=dest.x-p.x,dy=dest.y-p.y,distance=hypot(dx,dy)
  const style=f.other?.profile,role=style?.role
  const kind=f.kind,color=style?.tint||f.color,seed=f.seed||0
  const rocket=kind==='rocket',beam=kind==='beam'
  const size=min(82,max(7,r*.73+2)),width=min(4.8,max(1,sqrt(size)*.37))
  const {lift:arc,heavy=f.r>1,small=false,alien=false}=f.other||{}
  const lift=rocket?(arc!=null?arc*scale:min(2.25*scale,distance*.18)):0
  const head=clamp(t/.6),fade=clamp((1-t)/.4)
  const heading=atan2(dy-PI*lift,dx)
  function point(u){
   return {x:p.x+dx*u,y:p.y+dy*u-lift*sin(PI*u)}
  }
  const q=point(head)
  c.save()
  c.shadowBlur=0;c.globalAlpha=1;c.globalCompositeOperation='lighter'
  c.lineCap='round';c.lineJoin='round'
  if(kind==='heal'){
   const reduced=f.other.reduced,power=sin(PI*t)**.55
   const radius=min(10,max(4,scale*.19))
   if(!reduced){
    tongue(p,dest,color,width*.65,power*.34)
    glow(p,color,radius*1.8,power*.85)
    for(const offset of [0,.13,.26]){
     const phase=clamp(t*1.5-offset)
     glow(point(phase),color,radius*(1.5-offset*2),sin(PI*phase)*power)
    }
   }
   glow(dest,color,radius*2.7,power*.82)
   c.globalCompositeOperation='source-over'
   c.globalAlpha=power
   c.translate(dest.x,dest.y-(reduced?0:t*radius*.8))
   c.beginPath()
   c.moveTo(-radius,0);c.lineTo(radius,0)
   c.moveTo(0,-radius);c.lineTo(0,radius)
   c.lineCap='butt'
   c.lineWidth=radius*.68+2;c.strokeStyle='#123e34';c.stroke()
   c.lineWidth=radius*.68;c.strokeStyle=color;c.stroke()
   c.restore();return
  }
  if(kind==='repair'||kind==='block'){
   const guard=kind==='block',power=sin(PI*t)**.62
   const bend=min(scale*1.25,distance*.13)
   glow(p,color,size*.73,power)
   signature(style,point(t),heading,size*.91,t,power)
   if(role==='B13'){
    const scan={x:dest.x+size*(2*t-1),y:dest.y}
    const reach=size*(.5+power*.5)
    for(const side of [-1,1])tongue(p,{x:scan.x,y:scan.y+reach*side},color,width,power*.75)
    stamp(bloom(color),scan.x,scan.y,reach*.34,reach*1.76,power)
   }else if(role==='drones'){
    for(const side of [-1,1]){
     const phase=t*PI*2+seed
     const source={x:dest.x+cos(phase)*side*size,y:dest.y+sin(phase)*side*size*.71-size*.3}
     tongue(p,source,color,width*.82,power*.5)
     tongue(source,dest,'#efffff',width*.72,power)
     glow(source,color,size*.69,power)
    }
   }else for(let i=0;i<10;i++){
    const u=(t*1.72+i*.1)%1
    const drift=sin(PI*u)*bend,phase=i*2.4+seed+u*6
    const mote={x:p.x+dx*u+cos(phase)*drift*.32,y:p.y+dy*u-drift*(.8+sin(phase)*.31)}
    tongue({x:mote.x-.08*dx,y:mote.y-.08*dy},mote,color,width*.68,power)
    glow(mote,color,width*4.5,power)
   }
   glow(dest,color,size*1.42,power*.72)
   if(guard){
    const radius=size*(.9+.75*t)
    const shell=c.createRadialGradient(dest.x,dest.y,0,dest.x,dest.y,radius)
    shell.addColorStop(0,color+'00');shell.addColorStop(.8,color+'0c')
    shell.addColorStop(.96,color+'76');shell.addColorStop(1,color+'00')
    c.globalAlpha=power;c.fillStyle=shell
    c.fillRect(dest.x-radius,dest.y-radius,2*radius,2*radius)
    for(let i=0;i<16;i++){
     const angle=i*2.4+seed
     const spark={x:dest.x+cos(angle)*radius*.96,y:dest.y+sin(angle)*radius*.96}
     glow(spark,color,size*.27,power*(.6+.4*cos(i+t*14)))
    }
   }else{
    for(let i=0;i<7;i++){
     const u=(t+i*.143)%1
     glow({x:dest.x+cos(i*2.4+seed)*size*.71,y:dest.y-size*(u*1.72-.31)},color,width*4,power*sin(PI*u))
    }
   }
   c.restore();return
  }
  if(kind==='slash'){
   const angle=atan2(dy,dx)+2.2*(t-.6)
   const end={x:p.x+distance*cos(angle),y:p.y+distance*sin(angle)}
   signature(style,end,angle+PI/2,size,t,fade)
   for(let i=12;i>=0;i--){
    const a=angle-i*.045,reach=distance*(1-i*.012)
    const edge={x:p.x+reach*cos(a),y:p.y+reach*sin(a)}
    tongue(p,edge,i===0?'#ffffff':color,width*(i?2.3:1.2),fade*(i?.22/(i*.23+1):1))
    if(i%2===0)glow(edge,color,size*.42,fade*(1-i/13)*.33)
   }
   glow(end,color,size*.81,fade)
   if(t>.6)sparks(dest,angle,1.5,size*1.4,seed,(t-.6)/.4,color,6)
   c.restore();return
  }

  const angle=atan2(dy-PI*lift*cos(PI*head),dx)
  if(!beam)ignition(p,heading,size,seed,t,heavy,small,rocket,alien,detail)

  if(beam){
   plume(p,heading,size*1.31,color,clamp(1-t/.35)**1.45)
   sparks(p,heading,1.46,size*1.74,seed,t/.72,color,Math.ceil(5*detail))
   const start=clamp((t-.6)/.4)
   const tail=point(role==='I3'?max(start,head-.49):start)
   const pulse=fade*(.91+.09*cos(seed+t*21))
   if(role==='B5')for(const side of [-1,1]){
    const focus=point((start+head)*.5)
    focus.x+=sin(angle)*side*width*3.4;focus.y-=cos(angle)*side*width*3.4
    tongue(tail,focus,color,width*.65,pulse*.87)
    tongue(focus,q,color,width*.65,pulse*.87)
   }
   for(const [weight,alpha] of [[4,.14],[1.71,.44],[.67,.98]]){
    c.strokeStyle=weight<1?'#fffaff':color
    c.lineWidth=width*weight;c.globalAlpha=alpha*pulse
    c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(q.x,q.y);c.stroke()
   }
   const pulseSpan=min(head-start,role==='I3'?.49:1)
   for(let i=0;i<Math.ceil(5*detail);i++){
    const u=(t*2.3+i*.2)%1
    const spark=point(head-pulseSpan*u)
    const end=point(head-pulseSpan*min(1,u+.13))
    end.x+=width*sin(i*4+seed)*2
    end.y+=width*cos(i*7+seed)*2
    tongue(end,spark,color,width*.61,pulse*.58)
    glow(spark,color,size*.47,pulse*sin(u*PI)*.6)
   }
   plume(q,angle+PI,size*1.1,color,pulse*.62)
   glow(q,color,size*1.25,pulse)
   glow(p,color,size*.78,pulse*fade)
  }else if(rocket){
   const burning=clamp((.76-t)/.16)
   const engine=role==='09'?4.9:role==='03'?1.45:role==='04'?2.95:role==='08'?1.73:2.4
   const span=min(.56,size*engine*(style?.stretch||1)/max(1,distance))
   const tail=point(max(0,head-span*fade))
   const hue=style?.tint||'#ff9a39'
   const thrust=burning*(role==='03'?.33+.67*clamp(1-t*5):role==='08'?.75+.25*sin(t*55):1)
   plume(q,angle+PI,size*engine*.62,hue,thrust)
   c.save();c.translate(q.x,q.y);c.rotate(angle)
   if(role==='10'||role==='04'){
    for(const side of [-1,1]){
     c.save();c.rotate(side*(role==='10'?.095:.31))
     stamp(flame[Math.floor(t*21)%6],-size*.81,size*.14*side,size*.97,size*.32,thrust)
     c.restore()
    }
   }else if(role==='B4'){
    stamp(bloom('#a1dcff'),-size*.48,0,size*1.33,size*.58,thrust)
   }else if(role==='03'){
    stamp(bloom(hue),0,0,size*.38,size*.83,thrust)
   }else if(role==='08'||role==='09'){
    const count=role==='08'?3:6
    for(let i=1;i<=count;i++)stamp(bloom(hue),-size*.34*i,0,size*.25,size*.14,thrust*(1-i*.11))
   }else stamp(streak,-size*.66,0,size*.7,size*.6,thrust)
   c.restore()
   const embers=Math.ceil(5*detail)
   sparks(q,angle+PI,.36,size*1.64,seed,1-burning*(.73+.18*sin(21*t)),'#ff8131',Math.ceil(6*detail))
   for(let i=0;i<embers;i++){
    const fraction=(i+1)/(embers+1)
    const ember=point(max(0,head-fraction*span))
    ember.x+=size*.09*fraction*sin(seed+fraction*6+t*9)
    ember.y-=size*.19*fraction*(1+.5*cos(seed+fraction*9+t*4))
    glow(ember,hue,size*(.55-.19*fraction),(1-fraction)*fade*.52)
   }
   tongue(tail,q,hue,width*2.1,fade*.31)
   tongue(tail,q,hue,width*1.07,fade)
   tongue(point(max(0,head-span*.68*fade)),q,'#fff8e6',width*.61,fade)
   glow(q,hue,size*.84,burning)
   glow(q,'#ffedb0',width*2.44,burning)
  }else shot(q,angle,distance,head,t,size,width,small,heavy,alien,style)
  signature(style,q,angle,size,t,clamp((.78-t)/.18))
  c.restore()
 }
 return {draw,profile}
}

