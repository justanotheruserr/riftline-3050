'use strict'
window.createUnitBatches=function(T,scene){
 const groups=new Map()
 const hidden=[]
 function dispose(group){
  for(const batch of group.batches){
   scene.remove(batch)
   batch.dispose()
  }
  group.batches.length=0
  group.capacity=0
 }
 function reserve(group,size){
  if(size<2||size<=group.capacity)return
  dispose(group)
  group.capacity=Math.max(8,2**Math.ceil(Math.log2(size)))
  for(const mesh of group.members.values().next().value){
   const batch=new T.InstancedMesh(mesh.geometry,mesh.material,group.capacity)
   batch.name='Formation '+mesh.name
   batch.castShadow=mesh.castShadow
   batch.receiveShadow=mesh.receiveShadow
   batch.frustumCulled=false
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   if(mesh.morphTargetInfluences)batch.setMorphAt(0,mesh)
   batch.count=0;batch.visible=false
   scene.add(batch)
   group.batches.push(batch)
  }
 }
 function attach(entry,template){
  const meshes=[]
  entry.body.traverseVisible(mesh=>{
   if(!mesh.isMesh||mesh.children.length||mesh.isSkinnedMesh||mesh.isInstancedMesh)return
   const material=mesh.material
   if(!material.isMeshStandardMaterial||material.transparent||/glass/i.test(material.name))return
   meshes.push(mesh)
  })
  if(!meshes.length)return
  let group=groups.get(template)
  if(!group){
   group={template,members:new Map(),batches:[],visible:[],capacity:0}
   groups.set(template,group)
  }
  group.members.set(entry,meshes)
  entry.batchGroup=group
  reserve(group,group.members.size)
 }
 function detach(entry){
  const group=entry.batchGroup
  if(!group)return
  entry.batchGroup=null
  group.members.delete(entry)
  if(group.members.size<2)dispose(group)
  if(!group.members.size)groups.delete(group.template)
 }
 function beforeRender(renderer,world,camera){
  if(!camera.isOrthographicCamera)return
  for(const {members,batches,visible} of groups.values()){
   if(!batches.length)continue
   for(const [entry,meshes] of members)if(entry.root.visible&&entry.body.visible)visible.push(meshes)
   if(visible.length>=2){
    for(let index=0;index<batches.length;index++){
     const batch=batches[index]
     let count=0
     for(const meshes of visible){
      const mesh=meshes[index]
      if(!mesh.visible||mesh.material!==batch.material)continue
      batch.setMatrixAt(count,mesh.matrixWorld)
      if(batch.morphTexture)batch.setMorphAt(count,mesh)
      count++
      mesh.visible=false
      hidden.push(mesh)
     }
     if(!count)continue
     batch.count=count;batch.visible=true
     batch.instanceMatrix.clearUpdateRanges()
     batch.instanceMatrix.addUpdateRange(0,count*16)
     batch.instanceMatrix.needsUpdate=true
     if(batch.morphTexture)batch.morphTexture.needsUpdate=true
    }
   }
   visible.length=0
  }
 }
 function afterRender(){
  if(!hidden.length)return
  for(const mesh of hidden)mesh.visible=true
  hidden.length=0
  for(const {batches} of groups.values())for(const batch of batches)batch.visible=false
 }
 scene.onBeforeRender=beforeRender
 scene.onAfterRender=afterRender
 return {attach,detach}
}
