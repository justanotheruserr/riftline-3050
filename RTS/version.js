'use strict'
window.RIFTLINE_VERSION='1.0.8'
window.RIFTLINE_SERVER='https://riftline.129-225-73-191.sslip.io'
window.riftAsset=path=>{
 const hash=window.RIFTLINE_ASSETS?.[path]
 return hash?path+'?v='+hash:path
}
window.riftUpdates=(()=>{
 const hosted=Boolean(window.RIFTLINE_BUILD),local=location.protocol==='file:'
 const desktop=window.riftDesktop
 let current=window.RIFTLINE_BUILD||'1.0.8-r3'
 let required='',pending,applying=false,ready=false
 const valid=value=>typeof value==='string'&&/^\d+\.\d+\.\d+(?:-r[1-9]\d*)?$/.test(value)
 const byId=id=>document.getElementById(id)
 const key=()=> 'riftline.required.'+current
 function remember(build){
  required=build
  try{
   if(build)localStorage.setItem(key(),build)
   else localStorage.removeItem(key())
  }catch{}
 }
 function render(force=false){
  if(!ready)return
  const modal=byId('releaseAlert'),banner=byId('releaseBanner')
  const playing=byId('lobby').hidden
  banner.hidden=!required||!playing||force
  if(!required){
   if(modal.open)modal.close()
   return
  }
  banner.textContent='Update v'+required+' required after this match'
  if(playing&&!force)return
  byId('releaseDetails').textContent='Version '+required+' is ready. Update from '+current+' to continue playing.'
  if(!modal.open)modal.showModal()
 }
 function requireBuild(build){
  if(valid(build)&&build!==current){
   remember(build)
   render()
  }
 }
 async function refresh(){
  if(!hosted&&!local)return
  try{
   let build
   if(desktop){
    const state=await desktop.status()
    if(valid(state?.current))current=state.current
    build=state?.build
   }else{
    const url=hosted?'/version.json':window.RIFTLINE_SERVER+'/version.json'
    const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4500)})
    if(!response.ok)throw Error('Offline')
    build=(await response.json()).build
   }
   if(!valid(build))throw Error('Invalid version')
   if(hosted||desktop||newer(build,current))remember(build===current?'':build)
   else remember('')
  }catch{
   try{
    const saved=localStorage.getItem(key())
    if(valid(saved)&&saved!==current)required=saved
   }catch{}
  }
  render()
 }
 function newer(next,previous){
  const parts=value=>value.split(/\.|-r/).map(Number)
  const left=parts(next),right=parts(previous)
  for(let i=0;i<4;i++){
   const diff=(left[i]||0)-(right[i]||0)
   if(diff!==0)return diff>0
  }
  return false
 }
 function check(){
  if(!applying&&!pending)pending=refresh().finally(()=>{pending=null})
  return pending
 }
 async function gate(){
  if(!required)await check()
  if(required||applying){render(true);return false}
  return true
 }
 async function apply(){
  if(applying||!required)return
  const button=byId('applyRelease')
  applying=true
  button.disabled=true
  button.textContent='Updating…'
  try{
   if(desktop){
    if(!await desktop.install(required))throw Error('Update failed')
   }else if(hosted)location.reload()
   else location.assign(window.RIFTLINE_SERVER+'/')
  }catch{
   applying=false
   button.disabled=false
   button.textContent='Retry update'
   await check()
   if(required)byId('releaseDetails').textContent='Update incomplete. Check your connection and retry. Your previous files are intact.'
  }
 }
 window.addEventListener('DOMContentLoaded',()=>{
  if(!byId('releaseAlert'))return
  ready=true
  byId('releaseAlert').oncancel=event=>event.preventDefault()
  byId('applyRelease').onclick=apply
  const status=byId('updateStatus')
  if(local&&!desktop&&status){
   const link=document.createElement('a')
   link.href=window.RIFTLINE_SERVER
   link.textContent='Play latest online'
   status.append(link)
  }
  if(!hosted&&!local)return
  new MutationObserver(()=>render()).observe(byId('lobby'),{attributes:true,attributeFilter:['hidden']})
  const poll=()=>{if(!document.hidden)check()}
  window.addEventListener('focus',poll)
  window.addEventListener('online',poll)
  document.addEventListener('visibilitychange',poll)
  setInterval(poll,45000)
  check()
 })
 return {check,gate,requireBuild,get required(){return required}}
})()
