// Logical map state is advanced only by the fixed simulation clock.
window.createWorldSimulation=function(sim,atlas){
  const {spec}=atlas
  const {min,max,floor,ceil,cos,PI}=Math
  const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
  const triggers=spec.triggers.slice().sort((a,b)=>a.at-b.at)
  const environment=sim.environment={
    phase:0,night:0,storm:false,scars:[],revision:0,nextEvent:0,nextSalvage:0,message:'',messageUntil:0
  }
  const {relays,players}=sim
  const reserve=spec.custom?.reserve??180
  if(spec.custom)for(const player of players)player.credits=spec.custom.funds
  if(spec.custom?.deposits)environment.deposits=atlas.deposits.map(({x,z})=>({x,z,amount:150,seen:[false,false]}))
  for(const [index,site] of relays.entries()){
    site.kind=atlas.relays[index].kind
    if(site.kind==='exchange')site.reserve=reserve
  }
  function announce(text){
    environment.message=text
    environment.messageUntil=sim.time+7
  }
  function events(){
    if(sim.time>=environment.messageUntil)environment.message=''
    const messages=[]
    while(environment.nextEvent<triggers.length){
      const event=triggers[environment.nextEvent]
      if(event.at>sim.time+1e-8)break
      environment.nextEvent++
      if(event.action==='grant'){
        for(const player of players){
          player.credits+=200
          player.earned+=200
        }
        messages.push('Supply drop +200 each')
      }else if(event.action==='storm'){
        if(sim.rules.weather)messages.push('Weather front arriving')
      }else if(event.text)messages.push(event.text)
    }
    if(messages.length)announce(messages.join(' / '))
  }

  // Merge touching intervals so the HUD always counts down to the next actual change.
  let weatherPeriod=-1,fronts=[]
  function schedule(period){
    weatherPeriod=period
    const windows=[]
    for(let n=period;n<=period+1;n++){
      const offset=n*120
      const variation=spec.volatility==='seeded'
      const state=Math.imul(spec.seed+Math.imul(n,1013904223),1664525)>>>0
      const start=variation?74+state%23:90
      const stop=variation?111+(state>>>12)%10:120
      windows.push([offset+start,offset+stop])
    }
    for(const event of triggers)if(event.action==='storm')windows.push([event.at,event.at+25])
    fronts=[]
    for(const item of windows.sort((a,b)=>a[0]-b[0])){
      const last=fronts[fronts.length-1]
      if(last&&last[1]>=item[0])last[1]=max(last[1],item[1])
      else fronts.push(item)
    }
  }
  const climate=spec.season==='winter'?'snow':atlas.layout.theme
  const visibilityLoss=({grass:.22,desert:.38,snow:.26})[climate]*spec.intensity
  const groundLoss=({grass:0,desert:.12,snow:.20})[climate]*spec.intensity
  const flightLoss=climate==='grass'?.25*spec.intensity:0
  const description='Sight -'+Math.round(visibilityLoss*100)+'%. '+
    (flightLoss?'Air speed -'+Math.round(flightLoss*100):'Ground speed -'+Math.round(groundLoss*100))+
    '%. Fords, ice and marshes take 36% longer to cross before damage.'
  function forecast(){
    const clock=sim.time+1e-8,period=floor(clock/120)
    if(period!==weatherPeriod)schedule(period)
    const front=sim.rules.weather&&fronts.find(item=>clock<item[1])
    const storm=!!front&&clock>=front[0]
    const weather=sim.weather
    weather.name=window.STRATEGY?.weather[climate].name||'Front'
    weather.desc=description
    weather.active=storm
    weather.remaining=front?ceil(front[storm?1:0]-clock):0
    if(environment.storm!==storm)environment.revision++
    environment.storm=storm
    environment.phase=spec.day==='cycle'?sim.time%240/240:spec.day==='dusk'?.25:0
    environment.night=(1-cos(environment.phase*2*PI))*.5
    const visibility=(storm?1-visibilityLoss:1)*(1-.18*environment.night)
    for(const player of players)player.sightFactor=visibility*(player.doctrines.includes('signals')?1.25:1)
  }
  function terrainSight(unit){
    if(unit.air)return 1
    const elevation=min(.08,max(0,atlas.height(unit.x,unit.z))*.01)
    return atlas.at(unit.x,unit.z).sight*(1+elevation)
  }
  function damage(point,level,salvage=0){
    if(spec.custom?.damage===false)return
    const scars=environment.scars
    let scar=scars.find(mark=>distance2(mark,point)<16)
    if(!scar){
      if(scars.length>=64)scars.shift()
      scar={x:point.x,z:point.z,r:0,level:0,salvage:0,work:0}
      scars.push(scar)
    }
    scar.level=min(3,scar.level+level)
    scar.r=3+scar.level*2
    scar.salvage=min(60,scar.salvage+salvage)
    scar.work=0
    environment.revision++
  }
  function movement(unit){
    if(unit.air)return environment.storm?1-flightLoss:1
    const {x,z}=unit
    const type=atlas.at(x,z)
    const base=type[unit.code[0]==='I'?'infantry':'vehicle']
    let level=0
    for(const scar of environment.scars){
      if(scar.level>level&&distance2(scar,unit)<=scar.r**2)level=scar.level
    }
    const wet=environment.storm&&atlas.nav.wet[atlas.index(x,z)]
    return base*(environment.storm?1-groundLoss:1)/(1+.17*level+(wet?.36:0))
  }
  function collectDeposits(scan,notify){
    for(const deposit of environment.deposits){
      if(!deposit.amount)continue
      for(const player of players){
        if(deposit.seen[player.team])continue
        const observer=sim.units.find(unit=>unit.team===player.team&&unit.hp>0&&distance2(unit,deposit)<=sim.sight(unit)**2)
        if(observer){
          deposit.seen[player.team]=true
          notify(observer,'Salvage deposit discovered')
        }
      }
      const present=unit=>!unit.air&&!unit.building&&distance2(unit,deposit)<=25
      const first=scan(deposit,5,0,present),second=scan(deposit,5,1,present)
      if(!!first===!!second)continue
      const recipient=first||second,player=players[recipient.team]
      player.credits+=deposit.amount
      player.earned+=deposit.amount
      notify(recipient,'Deposit recovered +'+deposit.amount)
      deposit.amount=0
    }
  }
  function service(dt,groundVehicle,scan,notify){
    if(environment.deposits)collectDeposits(scan,notify)
    for(const site of relays){
      if(site.contested||site.owner<0)continue
      if(site.kind==='repair'){
        scan(site,24,site.owner,unit=>{
          if(groundVehicle(unit)&&distance2(unit,site)<=24**2)unit.hp=min(unit.maxHp,unit.hp+6*dt)
        })
      }
    }
    if(environment.scars.length){
      const engineers=sim.units.filter(unit=>unit.hp>0&&unit.code==='I5'&&!unit.jammed&&!unit.moving&&!unit.path.length)
      for(let index=environment.scars.length-1;index>=0;index--){
        const scar=environment.scars[index]
        const engineer=engineers.find(unit=>distance2(unit,scar)<=25)
        if(!engineer||scan(scar,scar.r,1-engineer.team,unit=>!unit.air&&!unit.building&&distance2(scar,unit)<=scar.r**2)){
          scar.work=0
          continue
        }
        scar.work+=dt
        if(scar.work+1e-8<5)continue
        scar.work=max(0,scar.work-5)
        scar.level--
        scar.r=3+scar.level*2
        if(!scar.level)environment.scars.splice(index,1)
        environment.revision++
        notify(engineer,scar.level?'Ground damage reduced':'Ground restored')
      }
    }
    if(sim.time<environment.nextSalvage)return
    environment.nextSalvage=sim.time+.5
    for(const scar of environment.scars){
      if(!scar.salvage)continue
      const present=unit=>!unit.air&&!unit.building&&distance2(scar,unit)<=scar.r**2
      const first=scan(scar,scar.r,0,present),second=scan(scar,scar.r,1,present)
      if(!!first===!!second)continue
      const recipient=first||second,player=players[recipient.team]
      player.credits+=scar.salvage
      player.earned+=scar.salvage
      notify(recipient,'Salvage +'+scar.salvage)
      scar.salvage=0
    }
  }
  function income(player,dt){
    let credits=0,power=0
    for(const site of relays){
      const secured=site.owner===player.team&&!site.contested
      if(!secured&&site.owner>=0&&!site.contested)continue
      if(site.kind==='exchange'&&player.team===0&&site.owner<0&&!site.contested)site.reserve=min(reserve,site.reserve+dt)
      const bonus=site.reserve>0?(dt?min(2,site.reserve/dt):2):0
      site.baseRate=(7+bonus)*spec.resources
      site.rate=secured?(player.relayRate+bonus)*spec.resources:0
      if(!secured)continue
      if(site.kind==='exchange')site.reserve=max(0,site.reserve-bonus*dt)
      if(site.kind==='power')power+=6
      credits+=site.rate
    }
    return {credits,power}
  }
  function siteScore(site,army,player){
    const index=relays.indexOf(site),start=atlas.validation.starts[player.team]
    const profile=army.some(u=>!u.air&&u.code[0]!=='I')?'vehicle':'infantry'
    const cost=start[profile][index]
    if(!Number.isFinite(cost))return -Infinity
    const expectedStorm=environment.storm||sim.rules.weather&&sim.weather.remaining<cost/15
    const weather=expectedStorm?1+groundLoss+.36*min(1,start.wetCells/2300):1
    const damage=environment.scars.reduce((penalty,scar)=>penalty+(distance2(scar,site)<35**2?scar.level*2:0),0)
    const repairs=site.kind==='repair'?min(12,army.filter(u=>!u.air&&u.code[0]!=='I'&&u.hp<u.maxHp*.75).length*4):0
    const grid=site.kind==='power'&&player.power<8?14:0
    const recon=terrainSight(site)*(environment.night?6:3)
    return site.baseRate*3+repairs+grid+recon-cost*weather*.35/spec.scale-damage
  }
  function restore(data){
    const state=data.environment
    if(!state||state.signature!==atlas.signature||!Array.isArray(state.scars)||state.scars.length>64||
      !Number.isSafeInteger(state.revision)||state.revision<0||!Number.isFinite(state.nextSalvage)||
      typeof state.message!=='string'||state.message.length>750||!Number.isFinite(state.messageUntil)||
      state.nextEvent!==triggers.filter(event=>event.at<=data.time+1e-8).length||
      state.scars.some(scar=>!Number.isFinite(scar?.x+scar?.z)||Math.abs(scar.x)>atlas.halfX||Math.abs(scar.z)>atlas.halfZ||
        ![1,2,3].includes(scar.level)||scar.r!==3+scar.level*2||!Number.isInteger(scar.salvage)||scar.salvage<0||scar.salvage>60||
        !Number.isFinite(scar.work)||scar.work<0||scar.work>=5))
      throw Error('Invalid battlefield state')
    if(spec.custom?.damage===false&&state.scars.length)throw Error('Terrain damage disabled')
    if(spec.custom?.deposits||state.deposits!==undefined){
      if(!Array.isArray(state.deposits)||state.deposits.length!==(spec.custom?.deposits??0))throw Error('Invalid deposit count')
      for(const [index,deposit] of state.deposits.entries()){
        const expected=atlas.deposits[index]
        if(deposit?.x!==expected.x||deposit.z!==expected.z||![0,150].includes(deposit.amount)||
          !Array.isArray(deposit.seen)||deposit.seen.length!==2||deposit.seen.some(flag=>typeof flag!=='boolean')||
          !deposit.amount&&!deposit.seen.includes(true))throw Error('Invalid deposit state')
      }
    }
    for(const [index,site] of data.sites.entries()){
      if(![-1,0,1].includes(site?.owner)||!Number.isFinite(site.capture)||Math.abs(site.capture)>1||
        ![site.baseRate,site.rate].every(rate=>Number.isFinite(rate)&&rate>=0&&rate<=18)||
        relays[index].kind==='exchange'&&(!Number.isFinite(site.reserve)||site.reserve<0||site.reserve>reserve))
        throw Error('Invalid site state')
    }
    Object.assign(environment,state)
  }
  environment.signature=atlas.signature
  return {forecast,events,movement,terrainSight,damage,service,income,restore,siteScore}
}
