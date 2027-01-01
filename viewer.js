'use strict';
const el=id=>document.getElementById(id)
const tones={US:'#4f8df1',RU:'#ef873a',CN:'#da5040',JP:'#db597e',AX:'#a670f4'}
const pulses={US:0x66dfff,RU:0xff9c27,CN:0xffdc77,JP:0x55faff,AX:0xbbff36}
const role=u=>u.kit?u.kit+' jeep':u.role
function populate(){
 for(const key of new Set(ROSTER.map(u=>u.faction)))el('faction').add(new Option(key,key))
 for(const key of new Set(ROSTER.map(u=>u.role)))el('type').add(new Option(key,key))
 for(const u of ROSTER)el('mobile').add(new Option(u.id+' · '+u.name+' / '+role(u),u.id))
 function filter(){
  const list=ROSTER.filter(u=>(!el('faction').value||u.faction===el('faction').value)&&(!el('type').value||u.role===el('type').value)&&[u.name,u.id,u.faction,role(u)].join(' ').toLowerCase().includes(el('search').value.trim().toLowerCase()))
  el('rows').replaceChildren()
  el('count').textContent=list.length+' of '+ROSTER.length+' models'
  for(const u of list){
   const btn=document.createElement('button')
   btn.style.setProperty('--t',tones[u.id.slice(0,2)])
   btn.className='entry'+(u.id===selected?.id?' active':'')
   btn.dataset.id=u.id
   btn.innerHTML='<b>'+u.id+'</b><span>'+u.name+'<small>'+role(u)+'</small></span>'
   btn.onclick=()=>showUnit(u.id)
   el('rows').append(btn)
  }
  if(list.length&&!list.includes(selected))showUnit(list[0].id)
 }
 for(const key of ['search','faction','type'])el(key).oninput=filter
 el('mobile').onchange=()=>showUnit(el('mobile').value)
 filter()
}
let selected=ROSTER.find(u=>u.id===location.hash.slice(1))||ROSTER.find(u=>u.id==='US-01')
async function start(){
 const urls={}
 for(const [key,source] of Object.entries(window.libraries)){
  let code=source
  for(const [dep,id] of [['./three.core.js','three.core'],['three','three.module'],['../utils/BufferGeometryUtils.js','BufferGeometryUtils']]){
   if(urls[id])code=code.replaceAll("from '"+dep+"'","from '"+urls[id]+"'")
  }
  urls[key]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 }
 const [T,{GLTFLoader},{OrbitControls},{RoomEnvironment},{mergeGeometries}]=await Promise.all(['three.module','GLTFLoader','OrbitControls','RoomEnvironment','BufferGeometryUtils'].map(k=>import(urls[k])))
 const loader=new GLTFLoader(),scene=new T.Scene(),stage=el('stage'),cam=new T.OrthographicCamera(-1,1,1,-1,.01,180)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 stage.appendChild(renderer.domElement)
 renderer.setClearColor(0,0)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.86
 const controls=new OrbitControls(cam,renderer.domElement)
 controls.enablePan=false
 controls.minZoom=.46;controls.maxZoom=6
 const studio=new RoomEnvironment()
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(studio,.04).texture
 studio.dispose();pm.dispose()
 scene.environmentIntensity=.49
 const key=new T.DirectionalLight(0xffedce,2.52),rim=new T.DirectionalLight(0xd6e6ff,1.32)
 key.position.set(-8,8,3);rim.position.set(6,4,-4)
 key.castShadow=true
 key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:45})
 key.shadow.normalBias=.003;key.shadow.bias=-.00004
 scene.add(key,rim,new T.HemisphereLight(0xedf8ff,0xcacee1,.56))
 let contact
 const floor=new T.Mesh(new T.PlaneGeometry(140,140),new T.ShadowMaterial({opacity:.045}))
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
 let ship,span,center,points=[],ports=[],motions=[],angle='Orbit',moving=false,request=0,tick=0,dirty=true,proof=false
 const shots=[],spark=new T.SphereGeometry(1,14,8)
 const dirs={Orbit:[-1.16,.68,1.45],Front:[-1,0,0],Side:[0,0,1],Top:[0,1,0],Back:[1,0,0]}
 const buttonList=[...el('angles').children]
 const draw=()=>renderer.render(scene,cam)
 function resize(width,height,high=false){
  renderer.setPixelRatio(high?1:Math.min(devicePixelRatio,2))
  renderer.setSize(width,height)
 }
 function frame(view,ratio=stage.clientWidth/stage.clientHeight,pad=1.19){
  const d=new T.Vector3(...dirs[view]).normalize()
  const up=new T.Vector3(...(view==='Top'?[0,0,-1]:[0,1,0]))
  const right=new T.Vector3().crossVectors(up,d).normalize()
  up.crossVectors(d,right)
  let left=Infinity,bottom=Infinity,top=-Infinity,end=-Infinity
  for(let i=0;i<points.length;i+=3){
    const x=points[i]*right.x+points[i+1]*right.y+points[i+2]*right.z
    const y=points[i]*up.x+points[i+1]*up.y+points[i+2]*up.z
    left=Math.min(left,x);end=Math.max(end,x);top=Math.max(top,y);bottom=Math.min(bottom,y)
  }
  const target=center.clone()
  if(view!=='Orbit'){
    target.addScaledVector(right,(left+end)/2-target.dot(right))
    target.addScaledVector(up,(top+bottom)/2-target.dot(up))
  }
  const h=view==='Orbit'?Math.max(span*.81,(end-left)*1.22/ratio,(top-bottom)*1.24):Math.max((end-left)/ratio,top-bottom)*pad
  cam.up.copy(up)
  cam.position.copy(target).addScaledVector(d,32)
  cam.lookAt(target)
  controls.target.copy(target)
  Object.assign(cam,{left:-h*ratio/2,right:h*ratio/2,top:h/2,bottom:-h/2,zoom:1})
  cam.updateProjectionMatrix()
  floor.visible=view==='Orbit'
  if(contact)contact.visible=floor.visible
  if(!proof){
    controls.enableRotate=view==='Orbit'
    controls.update()
    buttonList.forEach(btn=>btn.classList.toggle('on',btn.textContent===view))
    el('info').textContent=view==='Orbit'?'Drag to orbit   ·   Scroll to zoom':'Orthographic   /   '+view+'   ·   Scroll to zoom'
  }
  dirty=true
 }
 function refresh(){
   if(!ship||proof)return
   resize(stage.clientWidth,stage.clientHeight);frame(angle)
 }
 new ResizeObserver(refresh).observe(stage)
 controls.addEventListener('change',()=>dirty=true)
 for(const btn of buttonList)btn.onclick=()=>{angle=btn.textContent;frame(angle)}
 function motion(on){
   moving=on
   el('play').classList.toggle('on',on)
   el('play').textContent=on?'Pause':'Motion'
   if(!on)for(const [o,,q] of motions)o.quaternion.copy(q)
   dirty=true
 }
 el('play').onclick=()=>motion(!moving)
 function clearShots(){
   for(const shot of shots){scene.remove(shot);shot.material.dispose()}
   shots.length=0
 }
 function fire(){
   if(!ports.length)return
   clearShots()
   ship.updateMatrixWorld()
   for(const point of ports){
    const p=point.getWorldPosition(new T.Vector3())
    const dir=new T.Vector3(-1,0,0).applyQuaternion(point.getWorldQuaternion(new T.Quaternion()))
    for(const outer of [false,true]){
     const obj=new T.Mesh(spark,new T.MeshBasicMaterial({color:outer?pulses[selected.id.slice(0,2)]:0xffffff,transparent:true,depthWrite:false,toneMapped:false}))
     obj.position.copy(p)
     obj.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir)
     obj.userData={p,dir,outer,time:performance.now()}
     shots.push(obj);scene.add(obj)
    }
   }
   dirty=true
 }
 el('fire').onclick=fire
 window.addEventListener('keydown',e=>{
   if(/INPUT|SELECT/.test(e.target.tagName)||el('preview').open)return
   if(e.code==='Space'&&!e.repeat){e.preventDefault();fire()}
   if(['ArrowLeft','ArrowRight'].includes(e.code)){
    const items=[...document.querySelectorAll('.entry')],idx=items.findIndex(b=>b.dataset.id===selected.id)
    items[(idx+(e.code==='ArrowRight'?1:-1)+items.length)%items.length]?.click()
   }
 })
 function animate(now){
  requestAnimationFrame(animate)
  if(proof||!ship)return
  if(moving){
   const dt=Math.min(.04,(now-tick)*.001)
   for(const [o,axis,,rate] of motions)o.rotateOnAxis(axis,dt*rate)
   dirty=true
  }
  tick=now
  if(shots.length){
   let t
   for(const shot of shots){
    const {p,dir,outer,time}=shot.userData
    t=Math.max(0,(now-time)/520)
    const r=span*(outer?.019:.008)*(1+1.6*Math.exp(-t*24))
    shot.position.copy(p).addScaledVector(dir,span*(.012+t*.81))
    shot.scale.set(span*(outer?.094:.064)*(1-Math.exp(-t*32))+.03,r,r)
    shot.material.opacity=(outer?.65:1)*Math.min(1,Math.max(0,(1-t)*3))
   }
   if(t>=1)clearShots()
   dirty=true
  }
  if(dirty){draw();dirty=false}
 }
 requestAnimationFrame(animate)
 const finish=createSurfaceFinish(T)
 async function showUnit(id){
   const entry=ROSTER.find(u=>u.id===id),ticket=++request
   const path='GLB/'+id+'.glb'
   const data=window.cacheGLB?Uint8Array.from(atob(cacheGLB[id]),c=>c.charCodeAt(0)).buffer:await (await fetch(window.riftAsset?.(path)||path)).arrayBuffer()
   const model=await loader.parseAsync(data,'')
   if(ticket!==request)return
   if(id==='JP-I7')model.scene.rotation.y=-Math.PI/2
   else{
    finish(model.scene,id)
    if(id.startsWith('B'))window.detailStructures(T,model.scene,id,mergeGeometries)
    else window.detailUnits(T,model.scene,id,mergeGeometries)
   }
   motion(false);clearShots()
   if(ship){
    scene.remove(ship)
    const skins=new Set(),textures=new Set()
    ship.traverse(o=>{
     if(!o.isMesh)return
     if(o.isSkinnedMesh){
      skins.add(o.skeleton)
      for(const value of Object.values(o.material))if(value?.isTexture)textures.add(value)
     }
     o.geometry.dispose();o.material.dispose()
    })
    for(const resource of [...skins,...textures])resource.dispose()
   }
   selected=entry;ship=model.scene;scene.add(ship);ship.updateMatrixWorld(true)
   points=[];ports=[];motions=[]
   let tris=0
   const pt=new T.Vector3()
   ship.traverse(o=>{
    if(o.isMesh){
     o.castShadow=true;o.receiveShadow=true
     const p=o.geometry.attributes.position
     tris+=(o.geometry.index?.count||p.count)/3
     for(let i=0;i<p.count;i++){pt.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);points.push(pt.x,pt.y,pt.z)}
    }
    if(o.name.startsWith('Fire_'))ports.push(o)
    const rotor=/^(Rotor|ForwardRotor|TailRotor)(_|$)/.test(o.name)
    const wheel=/^(Front|Rear)_[LR]$/.test(o.name)
    if(rotor||wheel||['Turret','Dish'].includes(o.name)){
     const axis=o.name.startsWith('Forward')?[1,0,0]:o.name.startsWith('Tail')||wheel?[0,0,1]:[0,1,0]
     motions.push([o,new T.Vector3(...axis),o.quaternion.clone(),rotor?(o.name.endsWith('2')?-7:7):wheel?2:.65])
    }
   })
   const bounds=new T.Box3().setFromArray(points)
   center=bounds.getCenter(pt).clone();span=Math.max(...bounds.getSize(pt).toArray())
   const shadowSize=span*.82
   Object.assign(key.shadow.camera,{left:-shadowSize,right:shadowSize,bottom:-shadowSize,top:shadowSize})
   key.shadow.camera.updateProjectionMatrix()
   floor.position.y=bounds.min.y-.013
   if(contact){
    scene.remove(contact);contact.geometry.dispose();contact.material.map.dispose();contact.material.dispose()
    contact=null
   }
   if(!window.batch){
    contact=contactShadow(T,ship,bounds)
    contact.position.y=floor.position.y+.002
    scene.add(contact)
   }
   el('unit').textContent=id+'   /   '+entry.faction
   el('unit').style.setProperty('--paint',tones[id.slice(0,2)]||tones.US)
   el('name').textContent=entry.name
   el('mobile').value=id
   el('role').textContent=role(entry)
   el('metrics').textContent=tris.toLocaleString('en-US')+' triangles'
   if(id.endsWith('-I5')||id.endsWith('-I6'))ports.length=0
   el('play').hidden=!motions.length;el('fire').hidden=!ports.length
   el('glb').href='GLB/'+id+'.glb';el('blend').href='Blender/'+id+'.blend'
   el('png').href='Views/'+id+'.png'
   el('studioRender').hidden=!id.startsWith('B')&&!id.endsWith('-11')&&!['US-01','CN-01','JP-01','RU-01','AX-01','RU-09','JP-08','US-05D','US-I1','CN-I3'].includes(id)
   el('studioRender').href='Studio/'+id+'.png'
   document.querySelectorAll('.entry').forEach(btn=>btn.classList.toggle('active',btn.dataset.id===id))
   document.querySelector('.entry.active')?.scrollIntoView({block:'nearest'})
   if(!window.batch)history.replaceState(null,'','#'+id)
   refresh()
   return {id,tris,ports:ports.length,span}
 }
 window.showUnit=showUnit
 window.renderSheet=()=>{
   proof=true;motion(false);clearShots()
   const page=document.createElement('canvas')
   page.width=1800;page.height=1200
   const g=page.getContext('2d')
   g.fillStyle='#f1f2ef';g.fillRect(0,0,1800,1200)
   g.fillStyle=tones[selected.id.slice(0,2)]||tones.US;g.fillRect(34,31,10,38)
   g.fillStyle='#18232c';g.font='bold 39px Arial'
   g.fillText(selected.id+'   /   '+selected.name.toUpperCase(),62,64)
   g.textAlign='right';g.font='bold 25px Arial'
   g.fillText([selected.faction,role(selected),'3050'].join('   /   ').toUpperCase(),1760,61)
   g.fillStyle='#bcc4c6';g.fillRect(32,94,1736,2);g.fillRect(899,110,2,1050);g.fillRect(32,646,1736,2)
   g.textAlign='center';g.font='bold 21px Arial';g.fillStyle='#263340'
   resize(1696,942,true)
   for(const [i,v] of ['Front','Side','Top','Back'].entries()){
     frame(v,848/471,1.09);draw()
     const x=26+900*(i%2),y=109+549*Math.floor(i/2)
     g.drawImage(renderer.domElement,x,y,848,471)
     g.fillText(v.toUpperCase(),x+424,y+502)
   }
   proof=false;refresh()
   return page.toDataURL()
 }
 el('sheet').onclick=()=>{
   const url=window.renderSheet()
   el('png').download=selected.id+'.png'
   el('png').href=url
   el('preview').querySelector('img').src=url
   el('preview').showModal()
 }
 populate()
 await showUnit(selected.id)
 window.ready=true
}
start().catch(e=>{el('error').textContent='Viewer could not start. '+e.message;console.error(e)})
