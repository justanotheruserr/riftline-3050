// All simulation coordinates use the world XZ plane. Time is measured in seconds.
window.UNIT_SPANS=Object.freeze({'01':4.58,'02':3.35,'03':4.72,'04':4.08,'06':3.86,'07':1.62,'08':5.75,'09':6.13,'10':6.22,'11':10})
window.supportRules=Object.freeze({radius:8,shieldHP:75,duration:5,shieldCooldown:16,shipRecharge:12,interceptCooldown:4})
window.orbitalRules=Object.freeze({warning:6,radius:10,cooldown:180})
window.citadelRules=Object.freeze({cost:1200,hp:6000,radius:22,descent:2,duration:45,cooldown:150})
window.warpRules=Object.freeze({charge:1.6,recovery:.9,minCooldown:60,cooldown:120})
window.bunkerRules=Object.freeze({radius:4,seconds:5,cover:.45})
window.ensnareRules=Object.freeze({chance:.5,radius:6,targets:3,duration:60,cooldown:300,retry:30})
window.buildRadius=building=>23+building.r
window.UNIT_RANKS=Object.freeze([
  {name:'Private',abbr:'PVT',xp:0,bonus:0,reduction:0},
  {name:'Private First Class',abbr:'PFC',xp:50,bonus:.03,reduction:.02},
  {name:'Corporal',abbr:'CPL',xp:100,bonus:.06,reduction:.04},
  {name:'Sergeant',abbr:'SGT',xp:175,bonus:.08,reduction:.05},
  {name:'Staff Sergeant',abbr:'SSG',xp:250,bonus:.10,reduction:.07},
  {name:'Sergeant First Class',abbr:'SFC',xp:375,bonus:.12,reduction:.08},
  {name:'Master Sergeant',abbr:'MSG',xp:500,bonus:.13,reduction:.09},
  {name:'Sergeant Major',abbr:'SGM',xp:700,bonus:.15,reduction:.10},
  {name:'Lieutenant',abbr:'LT',xp:950,bonus:.17,reduction:.11},
  {name:'Captain',abbr:'CPT',xp:1250,bonus:.20,reduction:.12}
])
window.unitReach=(def,player)=>def.damage?def.range*(player.tech.optics?1.15:1)*(player.radar?1.08:1):def.range
window.unitSight=(u,def,player,terrain=1)=>{
  const offline=u.building&&(u.progress<1||u.jammed||player.power<0)
  const radius=offline?21:u.code==='B6'?84*(player.tech.deepScan?1.3:1):Math.max(21,window.unitReach(def,player)+5)
  const flightSight=u.faction?u.faction==='US':player.flightSight
  return Math.max(offline?0:window.unitReach(def,player),radius*(player.sightFactor??1)*(u.air&&flightSight?1.15:1)*terrain)
}
window.formationSlots=function(troops,x,z,defs,bounds=window.FIELD||{halfX:320,halfZ:216}){
  if(troops.length<2)return null
  const shape=troops[0].formation||'grid'
  const mean=(list,key)=>list.reduce((sum,item)=>sum+item[key],0)/list.length
  const dx=x-mean(troops,'x'),dz=z-mean(troops,'z')
  const heading=Math.hypot(dx,dz)<.1?(troops[0].team?Math.PI:0):Math.atan2(dz,dx)
  const fx=Math.cos(heading),fz=Math.sin(heading)
  const ranks={'01':0,'02':0,'06':0,I1:1,I4:1,'05A':1,'07':0,'09':0,'08':1,'10':2,'11':3,
    I2:2,'04':2,'03':3,I3:3,I5:5,I6:5,I7:6,'05F':4}
  const members=troops.map((unit,index)=>({
    index,unit,rank:ranks[unit.code]??2,width:Math.max(2*unit.r,defs[unit.code].span||0)+.2,
    side:unit.z*fx-unit.x*fz,depth:unit.x*fx+unit.z*fz
  }))
  const layers=shape==='grid'?[members.filter(m=>!m.unit.air),members.filter(m=>m.unit.air)]:[members]
  const slots=new Array(troops.length)
  for(const layer of layers){
    const count=layer.length
    if(!count)continue
    const width=Math.max(...layer.map(m=>m.width))
    const escorts=layer.filter(m=>m.rank<5).length
    const trailing=escorts>0&&escorts<count
    const flexible=trailing||shape==='grid'||shape==='screen'||shape==='wedge'
    const lateral=(a,b)=>a.side-b.side||a.unit.id-b.unit.id
    layer.sort((a,b)=>(flexible?a.rank-b.rank:0)||b.depth-a.depth||lateral(a,b))
    const length=layer.reduce((sum,member)=>sum+member.width,0)
    const files=Math.min(Math.ceil(length/56),Math.ceil(Math.sqrt(count/2)))
    let columns=shape==='column'?files:shape==='line'?Math.min(count,10):
      shape==='screen'?Math.ceil(Math.sqrt(count*1.8)):Math.ceil(Math.sqrt(count))
    if(shape==='grid'&&count===2&&layer[0].rank!==layer[1].rank)columns=1
    const offsets=[]
    let depth=0,wing=1
    for(let i=0;i<count;){
      const rear=trailing&&i>=escorts
      let size=columns
      if(shape==='wedge'&&!rear){
        const left=(trailing?escorts:count)-i
        size=wing>1&&left===wing+1?left:wing
        wing=Math.min(9,wing+1)
      }
      const row=layer.slice(i,Math.min(i+size,trailing&&!rear?escorts:count)).sort(lateral)
      const spacing=Math.max(...row.map(m=>m.width))
      if(rear&&i===escorts)depth-=1.5
      depth-=spacing*.5
      let edge=-row.reduce((sum,member)=>sum+member.width,0)/2
      row.forEach(member=>{
        const across=(edge+member.width*.5)*(shape==='screen'?1.12:1)
        const along=depth*(shape==='screen'?1.08:1)
        offsets.push({index:member.index,x:along*fx-across*fz,z:along*fz+across*fx})
        edge+=member.width
      })
      depth-=spacing*.5
      i+=row.length
    }
    function center(key,limit,origin){
      const values=offsets.map(slot=>slot[key])
      return Math.min(limit-width/2-Math.max(...values),Math.max(width/2-limit-Math.min(...values),origin-mean(offsets,key)))
    }
    const escort=layers.length===2&&layers[0].length&&layer===layers[1]
    const spacing=escort?Math.min(6,width*.4+Math.sqrt(layers[0].length)*.95):0
    const flank=fz>0?1:-1
    const anchorX=x-spacing*(fx*.67+flank*fz*.74)
    const anchorZ=z-spacing*(fz*.67-flank*fx*.74)
    const centerX=center('x',bounds.halfX,anchorX),centerZ=center('z',bounds.halfZ,anchorZ)
    for(const slot of offsets)slots[slot.index]={x:centerX+slot.x,z:centerZ+slot.z}
  }
  return slots
}
window.hardMemory={
  valid:profile=>Array.isArray(profile)&&profile.length===7&&
    profile.every(value=>Number.isInteger(value)&&value>=0&&value<=100),
  read(mode){
    try{
      const profile=JSON.parse(localStorage.getItem('riftline.hard.v1.'+mode))
      if(this.valid(profile))return profile
    }catch{}
    return null
  },
  record(mode,match){
    const profile=match?.lessons?.()
    if(!this.valid(profile))return
    try{localStorage.setItem('riftline.hard.v1.'+mode,JSON.stringify(profile))}catch{}
  }
}
window.createMatch=function(map,difficulty='normal',mission=null,rules={}){
  const {halfX,halfZ,baseX,baseZ}=map.atlas||window.FIELD||{halfX:320,halfZ:216,baseX:232,baseZ:84}
  const scale=map.atlas?.spec.scale??window.FIELD?.scale??4
  if(map.atlas&&!map.atlas.validation.ok)throw Error('Map validation failed')
  const outside=(x,z,r=0)=>Math.abs(x)>halfX-r||Math.abs(z)>halfZ-r
  const easy=difficulty==='easy',hard=difficulty==='hard',pvp=difficulty==='pvp'
  if(pvp)mission=null
  const defs={}
  const spans=window.UNIT_SPANS
  const protectionRules=window.supportRules
  function define(code,producer,cost,seconds,r,hp,speed,range,damage,interval,desc,power=0){
    const span=code.startsWith('05')?2.32:spans[code]
    defs[code]={code,producer,cost,seconds,r,hp,speed,range,damage,interval,desc,power,air:producer==='B8',span}
  }
  define('I1','B9',95,3,.46,90,4.6,10,10,.69,'Screens out assassins and rocketeers. Weak against armor.')
  define('I2','B9',180,5,.5,86,3.94,16,32,1.97,'Counters armor and aircraft in groups. Vulnerable to infantry.')
  define('I3','B9',215,6,.47,68,4.2,21,68,2.72,'Picks off infantry at range. Needs protection from assassins.')
  define('I4','B9',245,6,.46,119,7.4,3,62,1.04,'Dashes through fire to reach snipers. Avoid rifle squads.')
  define('I5','B9',160,4,.49,91,4.65,8,0,1,'Repairs allied vehicles, aircraft and buildings within 8.')
  define('I6','B9',170,5,.47,85,4.65,8,0,.95,'Stays behind the squad and heals allied infantry automatically. Right-click a wounded soldier to treat them first.')
  defs.I6.healing=12
  define('I7','B9',950,20,.48,145,4.65,37,17,1.55,'Japan only. Stays behind allies. Automatically attempts Ensnare in combat. A 50% chance to turn up to 3 nearby enemies for 60s. Recharges in 300s on success or 30s on failure.')
  Object.assign(defs.I7,{faction:'JP',limit:2})
  define('01','B11',580,11,1.6,650,4.7,17,69,1.83,'Breaks through vehicles. Vulnerable to rocketeers and air.')
  define('02','B10',325,7,1.31,329,6.33,14,35,1.39,'Hunts jeeps and APCs. Outmatched by heavy tanks.')
  define('03','B11',660,13,1.53,250,3.84,29,94,3.51,'Hits groups and structures at range. Needs a frontline escort.')
  define('04','B11',690,14,1.52,315,4.46,25,63,2.31,'Counters aircraft. Ground impacts splash nearby units.')
  define('05A','B10',225,5,1,195,8.8,13,11,.48,'Fires on the move. Hunts infantry and drones, weak against tanks.')
  define('05B','B10',295,6,1,193,8.2,11.5,11,.94,'Blocks one incoming projectile within 8 every 4s. Prioritizes lethal hits.')
  define('05C','B10',315,6,1,191,8.2,9.5,11,.94,'Disrupts enemy abilities within 12 every 7s.')
  define('05D','B10',340,7,1,213,8.1,11,11,.94,'Under fire, grants 75 shield to each nearby unit within 8 for 5s. Recharges in '+protectionRules.shieldCooldown+'s.')
  define('05F','B10',310,6,1,200,8.07,10.5,8,1,'Two drones repair allied vehicles or aircraft within 12.')
  define('06','B10',355,7,1.44,455,5.98,12,13,.58,'Clears infantry screens. Vulnerable to tanks and rocketeers.')
  for(const [code,turnRate] of Object.entries({'01':2.65,'02':3.45,'03':2.48,'04':2.78,'06':3.14}))defs[code].turnRate=turnRate
  define('07','B8',230,5,1.15,138,12,12.5,11,.69,'Fast armed scout. Captures remote relays.')
  define('08','B8',490,9,1.53,369,9.9,15.5,27,.9,'Hunts infantry, jeeps and scouts. Avoid fighters.')
  define('09','B8',575,10,1.55,301,17,22,41,.84,'Excels against aircraft. Limited ground damage.')
  define('10','B8',625,12,1.59,343,15,18,58,1.45,'Strikes armor and groups. Needs fighter cover.')
  define('11','B8',1950,34,3.1,1100,6.8,23.5,54,1.85,'Six guns. Strong vs ground, moderate vs air. Recharging shield.')
  Object.assign(defs['11'],{maxShield:340,banks:3,requires:['heavy']})
  const buildings=[
    [0,0,5,3800,-38,'Your headquarters. Keep it alive.'],
    [550,10,3.5,970,7,'Research upgrades and unlock heavy engineering.'],
    [420,8,3.5,820,5,'Adds 6 credits per second.'],
    [380,8,2,745,5,'Prioritizes aircraft. Weak against infantry.'],
    [345,7,2,665,5,'Rapid anti-infantry defense. Cannot target air.'],
    [395,8,3,750,5,'Surveys a radius of 84 and boosts attack range by 8%.'],
    [1050,22,3.5,1100,13,'Charges every '+window.orbitalRules.cooldown+' powered seconds. All mobile units in the ring at impact are destroyed, including allies under shields. Damages enemy buildings.'],
    [760,15,7.8,1700,9,'Builds aircraft. Set a rally point to deploy them.'],
    [310,6,3,840,3,'Trains infantry, including engineers and medics.'],
    [510,10,4,1240,6,'Produces light tanks, jeeps and APCs.'],
    [825,15,4.5,1400,9,'Builds heavy tanks, artillery and launchers.'],
    [325,7,3,750,-26,'Generates 26 power for expansion.'],
    [410,9,3.5,890,5,'Repairs allied vehicles and aircraft within 12.'],
    [1350,20,3.5,900,9,'Reveals the enemy base and forward positions in turn. One per team.'],
    [1200,20,3.8,910,11,'Earns 15 credits per second while powered. One per team.']
  ]
  buildings.forEach(([cost,sec,r,hp,power,desc],i)=>{
    const gun=i===3?[41,42,1.43]:i===4?[39,19,.56]:[0,0,1]
    define('B'+(i+1),null,cost,sec,r,hp,0,...gun,desc,power)
  })
  defs.B13.range=12
  defs.B3.limit=5
  defs.B4.limit=10
  defs.B5.limit=10
  Object.assign(defs.B14,{unique:'Spy Agency',scanRadius:54,scanDuration:8,scanInterval:40})
  Object.assign(defs.B15,{unique:'Black Market',income:15})
  defs['05C'].supportRange=12
  defs['05F'].supportRange=12
  defs['05B'].supportRange=defs['05D'].supportRange=protectionRules.radius
  define('armor','B2',590,21,0,0,0,0,0,0,'All mobile units take 20% less damage.')
  define('weapons','B2',650,23,0,0,0,0,0,0,'All attacks deal 20% more damage.')
  define('heavy','B2',390,14,0,0,0,0,0,0,'Unlocks the advanced factory and Sky dreadnought.')
  define('composite','B2',870,25,0,0,0,0,0,0,'Ground vehicles take 18% less damage.')
  define('optics','B2',860,24,0,0,0,0,0,0,'Adds 15% to attack range.')
  define('regeneration','B2',810,24,0,0,0,0,0,0,'Mobile units regenerate 3 HP per second.')
  define('fabrication','B2',830,25,0,0,0,0,0,0,'Buildings go up 25% faster.')
  define('coordination','B2',850,26,0,0,0,0,0,0,'Ground and air units capture relays 25% faster.')
  define('fieldcare','B2',850,25,0,0,0,0,0,0,'Medics, engineers, repair jeeps and workshops restore 30% more HP.')
  define('reactors','B2',1000,28,0,0,0,0,0,0,'Each power reactor generates 8 extra power.')
  define('academy','B2',1100,32,0,0,0,0,0,0,'Mobile units earn 40% more experience.')
  define('resilience','B2',1150,34,0,0,0,0,0,0,'Powered buildings recover 4 HP/s after 10 seconds without taking damage.')
  define('warp','B2',1650,40,0,0,0,0,0,0,'Sky dreadnoughts can jump to any point on the map.')
  define('deepScan','B2',1200,32,0,0,0,0,0,0,'Powered radar stations gain 30% more sight range.')
  define('lattice','B2',1400,36,0,0,0,0,0,0,'New Citadel shields have 50% more health.')
  const research=['heavy','weapons','armor','composite','optics','regeneration',
    'fabrication','coordination','fieldcare','reactors','academy','resilience','warp','deepScan','lattice']
  const projectNames=['Heavy engineering','Pulse calibration','Adaptive armor','Composite plating','Advanced optics','Self repair',
    'Rapid assembly','Relay sync','Field service','Grid cores','War academy','Hull weave','Warp Drive','Deep Scan','Citadel Lattice']
  research.forEach((code,i)=>Object.assign(defs[code],{name:projectNames[i],requires:i<3?[]:[research[i-3]]}))
  const players=[0,1].map(team=>({team,credits:team&&mission?1700:2500,income:0,power:0,buildQueue:[],buildSerial:0,
    tech:Object.fromEntries(research.map(key=>[key,false])),cooldowns:{orbital:20,citadel:0},citadel:null}))
  const units=[],events=[],relays=map.relays.map(({x,z})=>({x,z,capture:0,owner:-1,claimant:-1}))
  const sim={units,players,events,relays,defs,research,difficulty,time:0,winner:null,mission,objective:'',reason:''}
  const world=map.atlas&&window.createWorldSimulation(sim,map.atlas)
  const strategy=window.STRATEGY
  function configure(options){
    const classic=!!mission||!strategy||!options?.factions||options.classic===true
    const factions=[mission?.faction||'US',mission?.enemy||'AX'].map((fallback,team)=>{
      const id=options?.factions?.[team]
      return !mission&&Object.hasOwn(strategy?.factions||{},id)?id:fallback
    })
    const theme=mission?.theme||(Object.hasOwn(strategy?.weather||{},options?.theme)?options.theme:'grass')
    const personality=!mission&&Object.hasOwn(strategy?.personalities||{},options?.personality)?options.personality:'balanced'
    rules={classic,factions,theme,personality,weather:!mission&&!!strategy&&options?.weather===true,
      logistics:!mission&&options?.logistics===true,victory:!mission&&options?.victory==='control'?'control':'hq'}
    if(hard&&!mission&&window.hardMemory.valid(options?.profile))rules.profile=options.profile.slice()
    if(!classic&&!pvp&&Array.isArray(options.allies)&&options.allies.length===2&&options.allies[0]===factions[0]&&
       options.allies.every(id=>Object.hasOwn(strategy.factions,id))){
      rules.allies=[...options.allies]
      rules.mode='coop'
    }
    sim.rules=rules
    sim.weather={name:'Clear',desc:'',...strategy?.weather?.[theme],active:false,remaining:0}
    for(const p of players){
      p.faction=factions[p.team]
      p.doctrines??=[]
      p.earned??=0
      p.spent??=0
      p.control??=0
      p.disconnected??=0
      p.flightSight=specialty(p)==='US'
    }
    forecast()
  }
  const specialty=(player,unit)=>rules.classic?null:unit?.faction||player.faction
  function forecast(){
    if(world)return world.forecast()
    const cycle=sim.time%120,storm=rules.weather&&cycle>=90
    sim.weather.active=storm
    sim.weather.remaining=rules.weather?Math.ceil((storm?120:90)-cycle):0
    const visibility=storm?(rules.theme==='desert'?.62:rules.theme==='snow'?.74:.78):1
    for(const p of players)p.sightFactor=visibility*(p.doctrines.includes('signals')?1.25:1)
  }
  configure(rules)
  sim.statsByTeam=players.map(()=>({trained:0,lost:0,destroyed:0,constructed:0,captures:0,byCode:{}}))
  const record=(team,code)=>sim.statsByTeam[team].byCode[code]??={kills:0,losses:0,damage:0}
  sim.stats=sim.statsByTeam[0]
  const {hypot,atan2,PI,min,max,ceil,sqrt,cos,sin}=Math
  const distanceSquared=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
  const dist=(a,b)=>sqrt(distanceSquared(a,b))
  const clamp=(n,a,b)=>max(a,min(n,b))
  const mobile=u=>!u.building&&u.hp>0
  const ready=u=>u.hp>0&&u.progress>=1
  const rearSupport=u=>u.code==='I5'||u.code==='I6'
  const backline=u=>rearSupport(u)||u.code==='I7'
  const infantry=u=>u.code[0]==='I'
  const bunkerRules=window.bunkerRules
  function bunkerSite(site){
    const sign=site.z<0||!site.z&&site.x<0?-1:1
    const axis=atan2(baseX,baseZ)
    const clear=({x,z},radius)=>!outside(x,z,radius)&&(!world||map.atlas.passable(x,z,radius))&&
      !map.obstacles.some(rock=>(rock.r+radius)**2>distanceSquared(rock,{x,z}))
    const angles=site.x||site.z?[0,PI,PI/4,-PI/4,3*PI/4,-3*PI/4,PI/2,-PI/2]:[0,PI]
    for(const offset of [10,8,7]){
      for(const turn of angles){
        const dx=sign*offset*cos(axis+turn),dz=sign*offset*sin(axis+turn)
        const spot={x:site.x+dx,z:site.z+dz}
        if(!clear(spot,offset===7?1:3)||!clear({x:site.x+dx*.5,z:site.z+dz*.5},1))continue
        if(relays.some(other=>other!==site&&(distanceSquared(other,spot)<81||other.bunker&&distanceSquared(other.bunker,spot)<64)))continue
        if(map.atlas?.deposits?.some(deposit=>distanceSquared(deposit,spot)<64))continue
        return spot
      }
    }
    return {x:site.x+sign*5*cos(axis),z:site.z+sign*5*sin(axis)}
  }
  const bunkerSites=relays.map(site=>{
    const point=bunkerSite(site)
    site.bunker={...point,owner:-1,capture:0,claimant:-1,contested:false}
    return point
  })
  const bunkerAt=point=>relays.find(site=>site.bunker&&distanceSquared(site.bunker,point)<=bunkerRules.radius**2)?.bunker
  const serviceable=(code,ally)=>ready(ally)&&(code==='I6'?infantry(ally):!infantry(ally)&&(!ally.building||code==='I5'))
  const needsCare=(code,ally)=>serviceable(code,ally)&&ally.hp<ally.maxHp-(code==='I6'?0:.1)
  const owns=(team,code)=>units.some(u=>u.team===team&&u.code===code&&ready(u))
  function spend(player,cost){
    player.spent+=cost
    player.credits-=cost
  }
  function canDoctrine(id,team=0){
    const p=players[team],choice=strategy?.doctrines.find(item=>item.id===id)
    if(rules.classic)return 'Classic rules'
    if(!p||!choice)return 'Unknown doctrine'
    if(p.doctrines.length+1!==choice.stage)return 'Choose one doctrine per stage'
    if(!owns(team,'B2'))return 'Build a research lab'
    if(choice.stage===2&&!research.some(code=>p.tech[code]))return 'Complete a research project'
    return p.credits<choice.cost?'Insufficient credits':''
  }
  function chooseDoctrine(id,team=0){
    const error=canDoctrine(id,team)
    if(error)return error
    const p=players[team],choice=strategy.doctrines.find(item=>item.id===id)
    spend(p,choice.cost)
    p.doctrines.push(id)
    forecast()
    economy(p)
    notify(units.find(u=>u.team===team&&u.code==='B2'),choice.name+' adopted')
    return ''
  }
  const groundVehicle=u=>!u.air&&!u.building&&u.code[0]!=='I'
  function outputRate(p,b,d){
    let rate=(p.power<0?.45:1)*(b.connected===false?.55:1)
    const group=specialty(p,b)
    if(!d.r){
      if(group==='CN')rate*=.85
      if(group==='JP')rate*=1.25
      if(p.doctrines.includes('signals'))rate*=1.15
    }else{
      if(group==='CN'&&['B10','B11'].includes(b.code))rate*=1.12
      if(group==='RU'&&b.code==='B8')rate*=.90
      if(group==='US'&&b.code==='B8')rate*=1.15
      if(group==='US'&&b.code==='B11')rate/=1.12
      if(p.doctrines.includes('vanguard')&&b.code==='B9')rate*=1.2
      if(p.doctrines.includes('reserves'))rate*=1.2
    }
    return rate
  }
  let cachedWalls=[],wallRevision=-1,wallCount=-1
  const walls=new Map(),buckets=[new Map(),new Map()],occupied=[[],[]]
  const cell=x=>Math.floor(x/12)
  const cellKey=(x,z)=>x+z*4096
  function insert(grid,key,value,active){
    let group=grid.get(key)
    if(!group){group=[];grid.set(key,group)}
    if(!group.length&&active)active.push(group)
    group.push(value)
  }
  function blockers(){
    if(revision===wallRevision&&wallCount===map.obstacles.length)return cachedWalls
    cachedWalls=Object.freeze(map.obstacles.concat(units.filter(u=>u.building&&u.hp>0)))
    wallRevision=revision;wallCount=map.obstacles.length
    walls.clear()
    for(const b of cachedWalls){
      const pad=b.r+(b.building?2:3.25)
      for(let x=cell(b.x-pad);x<=cell(b.x+pad);x++)
        for(let z=cell(b.z-pad);z<=cell(b.z+pad);z++)insert(walls,cellKey(x,z),b)
    }
    return cachedWalls
  }
  const sensors=[[],[]],guards=[[],[]],generators=new Map(),projected=new Set()
  function indexUnits(dt=0){
    for(const active of occupied){
      for(const group of active)group.length=0
      active.length=0
    }
    sensors[0].length=sensors[1].length=0
    guards[0].length=guards[1].length=0
    generators.clear()
    projected.clear()
    for(const u of units)if(u.hp>0){
      if(dt)advanceStatus(u,dt)
      insert(buckets[u.team],cellKey(cell(u.x),cell(u.z)),u,occupied[u.team])
      if(u.code==='B6'||defs[u.code].range>=17)sensors[u.team].push(u)
      if(u.code==='05D')generators.set(u.id,u)
      if(u.code==='05B'&&!u.ability&&!u.jammed)guards[u.team].push(u)
      if(u.barrierSource)projected.add(u)
    }
    refreshFields()
  }
  function scan(center,radius,team,predicate){
    const grid=buckets[team]
    const west=cell(center.x-radius),east=cell(center.x+radius)
    const north=cell(center.z-radius),south=cell(center.z+radius)
    for(let z=north;z<=south;z++)for(let x=west;x<=east;x++){
      const list=grid.get(cellKey(x,z))
      if(list)for(let i=0;i<list.length;i++){
        const unit=list[i]
        if(unit.hp>0&&predicate(unit))return unit
      }
    }
    return null
  }
  function around(center,radius,team){
    const found=[]
    scan(center,radius,team,u=>{
      if(Math.abs(u.x-center.x)<=radius&&Math.abs(u.z-center.z)<=radius)found.push(u)
    })
    return found
  }
  const memories=[new Map(),new Map()]
  let nextIntel=0
  const sight=u=>window.unitSight(u,defs[u.code],players[u.team],world?.terrainSight(u))
  function inSight(u,team){
    const sweep=players[team].sweep
    if(sweep&&distanceSquared(sweep,u)<=(defs.B14.scanRadius+u.r)**2)return true
    const detects=observer=>distanceSquared(observer,u)<=(sight(observer)+u.r)**2
    return !!scan(u,42+u.r,team,detects)||sensors[team].some(observer=>observer.hp>0&&detects(observer))
  }
  function visible(u,team=0,includeObjectives=true){
    return !!u&&u.hp>0&&(u.team===team||includeObjectives&&u.code==='B1'||inSight(u,team))
  }
  function updateIntel(){
    const scanMobile=nextIntel<=sim.time
    if(scanMobile)nextIntel=sim.time+.25
    for(const u of units){
      if(u.code==='B1'||!u.building&&!scanMobile)continue
      const team=1-u.team
      if(!inSight(u,team))continue
      const item={id:u.id,x:u.x,z:u.z,code:u.code,time:sim.time}
      if(u.building)Object.assign(item,{building:true,progress:u.progress})
      memories[team].set(u.id,item)
    }
    for(const [team,memory] of memories.entries())for(const [id,item] of memory){
      if(item.building){
        if(item.time!==sim.time&&inSight({x:item.x,z:item.z,r:defs[item.code].r},team))memory.delete(id)
      }else if(scanMobile&&sim.time-item.time>=12)memory.delete(id)
    }
  }
  function contacts(team=0){
    const known=memories[team],hidden=new Set(known.keys())
    for(const u of units)if(hidden.has(u.id)&&visible(u,team,false))hidden.delete(u.id)
    return Array.from(hidden,id=>known.get(id)).filter(item=>item.building||sim.time-item.time<12)
  }
  const emit=(type,from,to,text='')=>events.push({type,from,to,x:to.x,z:to.z,text})
  function notify(u,text,team=u.team){
    if(team===1&&!pvp)return
    events.push({type:'notice',from:u,to:u,x:u.x,z:u.z,text,team})
  }
  let serial=0,revision=0
  const altitude=code=>code==='09'?7:code==='11'?5.8:5
  function maxHealth(unit){
    const base=defs[unit.code].hp,group=specialty(players[unit.team],unit)
    if(unit.building&&group==='JP')return Math.round(base*.92)
    if(groundVehicle(unit)&&group==='RU')return Math.round(base*1.12)
    return base
  }
  function spawn(code,team,x,z,progress=1,commander=0){
    const d=defs[code],air=d.air,building=code[0]==='B'
    const u={id:++serial,code,team,x,z,r:d.r,
      angle:team?PI:0,building,air,progress,alt:air?altitude(code):0,
      queue:[],path:[],moving:false,goal:null,target:null,
      cooldown:0,ability:0,shield:0,barrier:0,jammed:0,revision}
    if(!building)Object.assign(u,{xp:0,rank:0})
    if(d.maxShield)Object.assign(u,{shield:d.maxShield,maxShield:d.maxShield,recharge:0})
    if(code==='05D')u.fieldTime=0
    if(code==='I7')u.ensnareCooldown=0
    if(rules.allies&&!team){
      u.commander=commander===1?1:0
      u.faction=rules.allies[u.commander]
    }
    u.maxHp=maxHealth(u)
    u.hp=u.maxHp*(.2+.8*progress)
    units.push(u)
    insert(buckets[team],cellKey(cell(x),cell(z)),u,occupied[team])
    if(building)revision++
    return u
  }
  function connectivity(p){
    const structures=units.filter(u=>u.team===p.team&&u.building&&u.hp>0)
    const linked=[]
    for(const u of structures){
      u.connected=u.code==='B1'
      if(u.connected)linked.push(u)
    }
    for(const node of linked)for(const u of structures){
      if(!u.connected&&distanceSquared(node,u)<=(23+node.r+u.r)**2){
        u.connected=true
        if(ready(u))linked.push(u)
      }
    }
    p.disconnected=structures.filter(u=>!u.connected).length
  }
  function surveillance(p,agency,dt){
    if(!agency||p.sweep?.until<=sim.time+1e-8)p.sweep=null
    if(!agency||!dt)return
    agency.scanIn=max(0,(agency.scanIn||0)-dt)
    if(agency.scanIn>1e-8)return
    const base=units.find(u=>u.team!==p.team&&u.code==='B1'&&ready(u))
    if(!base)return
    let target=base
    if(agency.forwardScan)for(const unit of units){
      if(unit.team!==p.team&&mobile(unit)&&distanceSquared(unit,base)>distanceSquared(target,base))target=unit
    }
    agency.forwardScan=!agency.forwardScan
    agency.scanIn=defs.B14.scanInterval
    p.sweep={x:target.x,z:target.z,until:sim.time+defs.B14.scanDuration}
    notify(p.sweep,'Spy Agency · '+(target===base?'Base sector':'Forward position')+' revealed for 8s',p.team)
  }
  function economy(p,dt=0){
    let demand=0,generation=0,airUsed=0,income=0,agency,market
    if(rules.logistics)connectivity(p)
    const industry=p.doctrines.includes('industry')?1:0
    const depotRate=group=>6+(group==='CN'?1:group==='AX'?-1:0)+industry
    for(const u of units)if(u.team===p.team&&u.hp>0){
      if(u.air)airUsed++
      if(!u.building)continue
      const w=defs[u.code].power
      if(w>0)demand+=w
      else if(ready(u))generation+=-w+(u.code==='B12'&&p.tech.reactors?8:0)
      if(ready(u))income+=u.code==='B1'?9:u.code==='B3'?depotRate(specialty(p,u)):0
      if(ready(u)&&!u.jammed&&u.connected!==false){
        if(u.code==='B14')agency=u
        if(u.code==='B15')market=u
      }
    }
    const exchange=specialty(p)==='AX'||(!p.team&&rules.allies?.includes('AX'))
    p.relayRate=7+(exchange?1:0)+(p.doctrines.includes('exchange')?2:0)
    p.depotRate=depotRate(specialty(p))
    if(world){
      const services=world.income(p,dt)
      income+=services.credits
      generation+=services.power
    }else income+=relays.filter(r=>r.owner===p.team&&!r.contested).length*p.relayRate
    const power=generation-demand
    if(power>=0&&market)income+=defs.B15.income
    surveillance(p,power>=0&&agency,dt)
    Object.assign(p,{generation,demand,power,income,airUsed,radar:power>=0&&units.some(u=>u.team===p.team&&u.code==='B6'&&ready(u)&&!u.jammed)})
  }
  function producer(team,code,commander=0){
    let best,score=Infinity
    for(const u of units)if(u.team===team&&u.code===defs[code].producer&&ready(u)){
      if(defs[code].faction&&defs[code].faction!==(u.faction||players[team].faction))continue
      const rank=u.queue.length+(u.commander!==undefined&&u.commander!==commander?7:0)
      if(rank<score){best=u;score=rank}
    }
    return best
  }
  function resourceIssue(cost,power,team=0){
    const player=players[team]
    const credits=Math.max(0,Math.ceil(cost-player.credits))
    const energy=power>0?Math.max(0,Math.ceil(power-player.power)):0
    if(!credits&&!energy)return null
    const deficits=[]
    if(credits)deficits.push(credits+(credits===1?' credit':' credits'))
    if(energy)deficits.push(energy+' power')
    return {reason:credits&&energy?'both':credits?'credits':'power',message:'Short by '+deficits.join(' and ')}
  }
  const producerNames={B2:'research lab',B9:'barracks',B10:'factory',B11:'advanced factory',B8:'airstrip'}
  const unitLimit=65
  function armySize(team){
    let total=0
    for(const unit of units)if((unit.originalTeam??unit.team)===team&&unit.hp>0){
      if(mobile(unit))total++
      else if(unit.code!=='B2')total+=unit.queue.length
    }
    return total
  }
  function purchaseIssue(code,team=0,commander=0,pending=0,site=null){
    const player=players[team],def=defs[code]
    if(!def||code==='B1')return {reason:'unavailable',message:'Unavailable'}
    const faction=team===0&&rules.allies?rules.allies[commander]:player.faction
    if(def.faction&&faction!==def.faction)return {reason:'unavailable',message:'Lunara requires a Japanese barracks'}
    if(def.limit||def.unique)pending+=player.buildQueue.filter(order=>order!==site&&order.code===code).length
    if(def.limit&&def.producer)for(const building of units){
      if(building.team===team&&building.code===def.producer&&building.hp>0)pending+=building.queue.filter(item=>item.code===code).length
    }
    if(def.limit&&pending+units.filter(u=>(u.originalTeam??u.team)===team&&u.code===code&&u.hp>0).length>=def.limit){
      const name={B3:'Supply depot',B4:'Rocket turret',B5:'Laser turret',I7:'Lunara'}[code]
      return {reason:'limit',message:name+' limit reached · '+def.limit+' per team'}
    }
    if(def.unique&&(pending||units.some(u=>u.team===team&&u.code===code&&u.hp>0))){
      return {reason:'unavailable',message:'Only one '+def.unique+' per team'}
    }
    if(code==='B11'&&!player.tech.heavy)return {reason:'research',message:'Research Heavy engineering first'}
    for(const tech of def.requires||[])if(!player.tech[tech])return {reason:'research',message:'Research '+defs[tech].name+' first'}
    if(def.producer){
      const source=producer(team,code,commander)
      if(!source)return {reason:def.producer,message:'Requires '+producerNames[def.producer]}
      if(!def.r&&(player.tech[code]||units.some(b=>b.team===team&&b.queue.some(q=>q.code===code)))){
        return {reason:player.tech[code]?'complete':'queued',message:'Already researched or queued'}
      }
      if(source.queue.length>=6)return {reason:'queue',message:'Queue full · 6 / 6'}
      if(def.r&&armySize(team)>=unitLimit){
        return {reason:'limit',message:'Unit limit reached · '+unitLimit+' / '+unitLimit}
      }
    }
    return resourceIssue(def.cost,def.power,team)
  }
  function canBuy(code,team=0,commander=0,site=null){
    const issue=purchaseIssue(code,team,commander,0,site)
    if(!issue)return ''
    if(!site&&(team===0||pvp)&&code[0]==='B'&&['credits','power','both'].includes(issue.reason))return ''
    return issue.message
  }
  function check(code,x,z,team=0,commander=0,site=null){
    const err=canBuy(code,team,commander,site)
    if(err)return err
    if(code[0]!=='B'||!Number.isFinite(x)||!Number.isFinite(z))return 'Invalid site'
    const r=defs[code].r,p={x,z}
    if(outside(x,z,r))return 'Outside map'
    if(world&&!map.atlas.canBuild(x,z,r))return 'Needs level, buildable terrain'
    if(!units.some(b=>b.building&&b.team===team&&ready(b)&&dist(b,p)<=window.buildRadius(b)))return 'Build closer to your base'
    if(players[team].buildQueue.some(order=>order!==site&&dist(order,p)<defs[order.code].r+r+1.2))return 'Site occupied'
    if(blockers().some(b=>dist(b,p)<b.r+r+1.2)||relays.some(b=>dist(b,p)<r+5||b.bunker&&dist(b.bunker,p)<r+bunkerRules.radius)||units.some(u=>mobile(u)&&!u.air&&dist(u,p)<r+u.r))return 'Site occupied'
    return ''
  }
  function startConstruction(code,x,z,team,commander){
    spend(players[team],defs[code].cost)
    spawn(code,team,x,z,0,commander)
    economy(players[team])
  }
  function build(code,x,z,team=0,commander=0){
    const err=check(code,x,z,team,commander)
    if(err)return err
    const player=players[team],def=defs[code]
    if(resourceIssue(def.cost,def.power,team)){
      player.buildQueue.push({id:++player.buildSerial,code,x,z,commander})
    }else startConstruction(code,x,z,team,commander)
    return ''
  }
  function buildWait(id,team=0){
    const site=players[team].buildQueue.find(item=>item.id===id)
    return site?check(site.code,site.x,site.z,team,site.commander,site):''
  }
  function processConstruction(player){
    const {buildQueue,team}=player
    for(let index=0;index<buildQueue.length;){
      const site=buildQueue[index],def=defs[site.code]
      if(def.cost>player.credits||def.power>0&&def.power>player.power||
         check(site.code,site.x,site.z,team,site.commander,site)){
        index++
        continue
      }
      buildQueue.splice(index,1)
      startConstruction(site.code,site.x,site.z,team,site.commander)
    }
  }
  function cancelBuild(id,team=0){
    const queue=players[team].buildQueue
    const index=queue.findIndex(site=>site.id===id)
    if(index<0)return 'Nothing queued'
    queue.splice(index,1)
    return ''
  }
  function buy(code,team=0,commander=0){
    const err=canBuy(code,team,commander)
    if(err)return err
    if(!defs[code].producer)return 'Choose a construction site'
    spend(players[team],defs[code].cost)
    producer(team,code,commander).queue.push({code,progress:0})
    economy(players[team])
    return ''
  }
  function cancel(code,team=0,commander=0){
    if(code[0]==='B')return cancelBuild(players[team].buildQueue.findLast(site=>site.code===code)?.id,team)
    const producers=units.filter(b=>b.team===team&&b.queue.some(q=>q.code===code))
    if(!producers.length)return 'Nothing queued'
    const b=producers.sort((a,b)=>Number(b.commander===commander)-Number(a.commander===commander)||b.queue.length-a.queue.length)[0]
    const index=b.queue.map(q=>q.code).lastIndexOf(code)
    const [item]=b.queue.splice(index,1)
    spend(players[team],-Math.floor(defs[code].cost*(1-item.progress)))
    economy(players[team])
    return ''
  }
  for(const team of [0,1]){
    if(rules.allies&&!team){
      spawn('B1',0,-baseX,baseZ)
      spawn('B12',0,-baseX-19,baseZ,1,1)
      for(const commander of [0,1]){
        const side=commander?-1:1
        for(const [code,x,z] of [['B8',0,16.5],['B10',11,-8],['B9',11,2.2],['B3',13,11.2]]){
          spawn(code,0,x*side-baseX,z*side+baseZ,1,commander)
        }
        for(const [code,x,z] of [['02',21,5],['I1',18,2],['I2',18,4],['I3',18,6],['I4',18,8],['I5',16,5],['08',22,10]]){
          spawn(code,0,x-baseX,baseZ+z*side,1,commander)
        }
      }
      economy(players[team])
      continue
    }
    const s=team?-1:1
    for(const [code,x,z] of [['B1',0,0],['B9',10,3],['B10',5,-10],['B3',-10,-4],['B8',-3,14],['02',15,-5]]){
      spawn(code,team,(x-baseX)*s,(z+baseZ)*s)
    }
    const formation=[[16,-1.55],[14,-1.55],[15,.6],[17,.6],[16,2.8]]
    formation.forEach(([x,z],i)=>spawn('I'+(i+1),team,(x-baseX)*s,(z+baseZ)*s))
    spawn('08',team,(11-baseX)*s,(baseZ+8)*s)
    economy(players[team])
  }

  // An idle producer previews the exit for its first trainable class.
  const exitTypes={B8:'07',B9:'I1',B10:'02',B11:'01'}
  function exitPoint(b){
    if(!b||!exitTypes[b.code]||b.hp<=0)return null
    const d=defs[b.queue[0]?.code||exitTypes[b.code]]
    const blocks=d.air?[]:blockers()
    const attempts=d.air?240:80
    for(let i=0;i<attempts;i++){
      const t=(b.team?PI:0)+i*2.4,sep=b.r+d.r+1+Math.floor(i/13)*(d.air?3.8:1.7)
      const x=b.x+sep*cos(t),z=b.z+sep*sin(t)
      if(outside(x,z,d.r)||!d.air&&world&&!map.atlas.passable(x,z,d.r))continue
      if(blocks.some(v=>dist(v,{x,z})<v.r+d.r+.12)||units.some(v=>mobile(v)&&v.air===d.air&&dist(v,{x,z})<d.r+v.r))continue
      return {x,z}
    }
    return null
  }
  const constructionRate=player=>player.tech.fabrication?1.25:1
  function production(b,dt){
    const p=players[b.team]
    if(!ready(b)){
      const added=min(1-b.progress,dt*constructionRate(p)/defs[b.code].seconds)
      b.progress+=added
      b.hp=min(b.maxHp,b.hp+b.maxHp*added*.8)
      if(ready(b)){
        notify(b,'Construction complete');sim.statsByTeam[b.team].constructed++
        economy(p)
      }
      return
    }
    history?.producer(b,dt)
    const item=b.queue[0]
    if(!item)return
    const code=item.code,d=defs[code]
    item.progress=min(1,item.progress+dt*outputRate(p,b,d)/d.seconds)
    if(item.progress<1)return
    if(!d.r){
      p.tech[code]=true
      if(code==='reactors')economy(p)
      notify(b,d.name+' complete')
    }else{
      const place=exitPoint(b)
      if(!place)return
      const recruit=spawn(code,b.team,place.x,place.z,1,b.commander)
      if(recruit.air)p.airUsed++
      if(b.rally)order([recruit],b.rally.x,b.rally.z)
    }
    if(d.r){sim.statsByTeam[b.team].trained++;notify(b,'Ready · '+code)}
    b.queue.shift()
  }
  function route(u,goal){
    u.goal={x:clamp(goal.x,u.r-halfX,halfX-u.r),z:clamp(goal.z,u.r-halfZ,halfZ-u.r)}
    u.path=u.air?[u.goal]:window.findRoute(u,u.goal,u.r,blockers(),false,map.atlas,sim.environment)
    if(world&&!u.air)u.terrainRevision=sim.environment.revision
    u.revision=revision
    u.repath=1.09
    if(!u.path.length)u.march=null
  }
  function marchClear(from,to,r){
    if(outside(to.x,to.z,r))return false
    const dx=to.x-from.x,dz=to.z-from.z,length2=dx*dx+dz*dz
    const samples=max(1,ceil(sqrt(length2)/.45))
    if(world)for(let i=1;i<=samples;i++){
      if(!map.atlas.passable(from.x+dx*i/samples,from.z+dz*i/samples,r))return false
    }
    for(const obstacle of blockers()){
      const x=obstacle.x-from.x,z=obstacle.z-from.z
      const dot=x*dx+z*dz
      if(dot<=0&&length2)continue
      const t=length2?min(1,dot/length2):0
      if((x-t*dx)**2+(z-t*dz)**2<(r+obstacle.r+.01)**2)return false
    }
    return true
  }
  function routeMarch(troops){
    const ground=troops.filter(u=>!u.air)
    const base=ground.length?ground:troops
    const center=list=>({x:list.reduce((sum,u)=>sum+u.x,0)/list.length,z:list.reduce((sum,u)=>sum+u.z,0)/list.length})
    const end=center(base.map(u=>u.march.focus?u.goal:{x:u.goal.x-u.march.x,z:u.goal.z-u.march.z}))
    let start=center(base.map(u=>({x:u.x-u.march.x,z:u.z-u.march.z})))
    const widest=base.reduce((largest,u)=>u.r>largest.r?u:largest)
    if(ground.length&&!marchClear(start,start,widest.r))start=widest
    const spine=ground.length?window.findRoute({...start,code:widest.code},end,widest.r,blockers(),false,map.atlas,sim.environment):[end]
    const stations=[]
    let prior=start,travel=0
    for(const point of spine){
      const distance=dist(prior,point),steps=max(1,ceil(distance/10))
      for(let i=1;i<=steps;i++)stations.push({x:prior.x+(point.x-prior.x)*i/steps,z:prior.z+(point.z-prior.z)*i/steps,at:travel+distance*i/steps})
      travel+=distance
      prior=point
    }
    for(const u of troops){
      if(!stations.length){route(u,u.goal);continue}
      const path=[]
      const offset=u.march
      let from=u
      for(const station of stations){
        const last=station===stations.at(-1)
        const left=travel-station.at
        const taper=offset.focus?min(1,left/12):1
        let next=last?u.goal:{x:station.x+offset.x*taper,z:station.z+offset.z*taper}
        if(!u.air&&!marchClear(from,next,u.r)){
          if(!last){
            for(const fraction of [.5,0]){
              next={x:station.x+offset.x*taper*fraction,z:station.z+offset.z*taper*fraction}
              if(marchClear(from,next,u.r))break
            }
          }
          if(!marchClear(from,next,u.r)){
            const detour=window.findRoute({...from,code:u.code},next,u.r,blockers(),false,map.atlas,sim.environment)
            if(!detour.length)continue
            for(const point of detour)path.push({...point,left:left+dist(point,next)})
            from=detour.at(-1)
            continue
          }
        }
        const waypoint={x:clamp(next.x,u.r-halfX,halfX-u.r),z:clamp(next.z,u.r-halfZ,halfZ-u.r),left}
        path.push(waypoint)
        from=waypoint
      }
      u.path=path
      if(!path.length)u.march=null
      u.revision=revision
      if(world)u.terrainRevision=sim.environment.revision
      u.repath=1.09
    }
  }
  function idleDrive(u){
    if(!defs[u.code].turnRate)return
    u.drive=0
    u.pivoting=false
    u.reversing=false
  }
  function stop(list){
    for(const u of list.filter(mobile)){
      if(u.direct)u.direct=null
      idleDrive(u)
      u.goal=u.target=null;u.path=[];u.moving=false;u.engage=false
      u.holdPosition=true;u.response=null;u.anchor=null;u.nextDecision=0;u.hunt=null
      u.counterMove=null
      delete u.haltReports
      delete u.scatter
      for(const report of [u.pressure,u.assistance])if(report?.until>sim.time){
        delete report.origin
        for(const hit of report.others||[])delete hit.origin
      }
      u.march=null;u.prior=null;u.lastCheck=0
    }
    return ''
  }
  function canDirect(unit,team=0,commander=0,solo=false){
    if(!unit||unit.team!==team||!mobile(unit)||!units.includes(unit))return 'Select a friendly mobile unit'
    if(rules.allies&&!team&&!solo&&unit.commander!==commander)return 'Select a unit from your own army'
    if(unit.warp)return 'Warp in progress'
    return ''
  }
  function directInput(input){
    if(!input||![input.x,input.z,input.heading,input.pitch].every(Number.isFinite)||
      Math.abs(input.x)>1.00001||Math.abs(input.z)>1.00001||typeof input.fire!=='boolean'||
      input.target!=null&&(!Number.isInteger(input.target)||input.target<0||input.target>2147483647))return null
    const length=max(1,hypot(input.x,input.z))
    return {x:input.x/length,z:input.z/length,heading:atan2(sin(input.heading),cos(input.heading)),
      pitch:clamp(input.pitch,-PI/2,PI/2),target:input.target||null,fire:input.fire}
  }
  function releaseControl(unit){
    unit.direct=null
    unit.moving=false
    idleDrive(unit)
  }
  function direct(unit,input,team=0,commander=0,solo=false){
    const error=canDirect(unit,team,commander,solo)
    if(error)return error
    if(input===null){
      if(unit.direct)releaseControl(unit)
      return ''
    }
    const controls=directInput(input)
    if(!controls)return 'Invalid pilot controls'
    if(!unit.direct){
      for(const other of units)if(other.direct&&other.team===team&&(solo||other.commander===unit.commander))releaseControl(other)
      sim.stop([unit])
      unit.holdPosition=unit.stance==='hold'
    }
    const previous=unit.direct
    unit.direct={...controls,until:sim.time+.45}
    if(previous?.until===unit.direct.until){
      const press=previous.tap||(previous.fire&&previous.target&&previous)
      if(press&&(!controls.fire||controls.target!==press.target)){
        unit.direct.tap={fire:true,target:press.target,heading:press.heading}
      }
    }
    return ''
  }
  function targetError(unit,target){
    if(!target||target===unit||!visible(target,unit.team,false))return 'No target'
    const def=defs[unit.code]
    if(rearSupport(unit)){
      if(unit.jammed)return 'Jammed'
      const medic=unit.code==='I6'
      if(target.team!==unit.team||!serviceable(unit.code,target))return medic?'Aim at allied infantry':'Aim at allied vehicles or buildings'
      if(!needsCare(unit.code,target))return medic?'Fully healed':'Fully repaired'
      return dist(unit,target)<=def.range+target.r?'':'Out of range'
    }
    if(target.team===unit.team)return 'Friendly'
    if(!compatible(unit,target))return 'Cannot target air'
    return dist(unit,target)<=window.unitReach(def,players[unit.team])+target.r?'':'Out of range'
  }
  function directTarget(unit,target,team=0,commander=0,solo=false){
    return canDirect(unit,team,commander,solo)||(!units.includes(target)?'No target':targetError(unit,target))
  }
  function aimedTarget(unit,input){
    if(!input.fire||!input.target)return null
    const target=units.find(other=>other.id===input.target)
    if(targetError(unit,target))return null
    const distance=dist(unit,target)
    if(distance<=target.r)return target
    const bearing=atan2(target.z-unit.z,target.x-unit.x)
    return cos(bearing-input.heading)>=cos(Math.asin(target.r/distance)+PI/30)?target:null
  }
  function scatterOrder(troops,x,z,engage){
    x=clamp(x,-halfX,halfX)
    z=clamp(z,-halfZ,halfZ)
    const zones=players.map(player=>player.descent).filter(Boolean)
    const radius=window.orbitalRules.radius
    if(zones.some(zone=>dist(zone,{x,z})<=radius))return false
    const near=zones.filter(zone=>troops.some(unit=>dist(unit,zone)<=radius+unit.r+2||unit.scatter?.until===zone.arrives))
    if(!near.length)return false
    const id=1+units.reduce((latest,unit)=>max(latest,unit.scatter?.id||0),0)
    const until=max(...near.map(zone=>zone.arrives))
    const slots=window.formationSlots(troops,x,z,defs,{halfX,halfZ})
    for(const [index,unit] of troops.entries()){
      const drive=unit.scatter&&unit.drive
      stop([unit])
      if(drive)unit.drive=drive
      unit.holdPosition=false
      unit.scatter={id,x,z,engage,until}
      const danger=near.find(zone=>dist(zone,unit)<=radius+unit.r+.8)
      const goal=slots?.[index]||{x,z}
      if(danger){
        const exit=escapePoint(unit,danger,goal)
        if(exit){route(unit,exit);continue}
      }
      route(unit,goal)
    }
    return true
  }
  function resumeScattered(){
    const groups=new Map()
    for(const unit of units)if(unit.scatter&&mobile(unit)&&unit.scatter.until<=sim.time+1e-8){
      const id=unit.scatter.id
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(unit)
    }
    for(const group of groups.values()){
      const {x,z,engage}=group[0].scatter
      order(group,x,z,null,engage)
    }
  }
  function order(list,x,z,target=null,engage=false){
    let troops=list.filter(u=>mobile(u)&&!u.warp&&u!==target)
    if(!troops.length)return 'Select mobile units'
    if(!target&&(pvp||!troops[0].team)&&(players[0].descent||players[1].descent)&&scatterOrder(troops,x,z,engage))return ''
    if(target&&troops.every(u=>rearSupport(u)&&target.team!==u.team)){
      if(troops.every(u=>u.code==='I5'))return 'Engineers cannot attack'
      return troops.every(u=>u.code==='I6')?'Medics cannot attack':'Engineers and medics cannot attack'
    }
    if(target&&target.team===troops[0].team){
      troops=troops.filter(u=>!rearSupport(u)||(u.code==='I6'?needsCare(u.code,target):!infantry(target)))
      if(!troops.length)return !infantry(target)?'Medics can only heal allied infantry':
        target.hp>=target.maxHp?'Fully healed':'Select a medic to heal allied infantry'
    }
    const slots=window.formationSlots(troops,x,z,defs,{halfX,halfZ})
    const escorted=slots&&troops.some(u=>!backline(u))
    const departing=[]
    const id=slots?1+units.reduce((latest,u)=>max(latest,u.march?.id||0),0):0
    troops.forEach((u,i)=>{
      stop([u])
      u.holdPosition=false
      u.engage=engage
      u.target=target
      if(target&&target.team!==u.team&&rearSupport(u))u.target=null
      const slot=slots?.[i]||{x,z}
      const p=u.target||slot
      u.goal={x:clamp(p.x,u.r-halfX,halfX-u.r),z:clamp(p.z,u.r-halfZ,halfZ-u.r)}
      if(slots)u.march={id,x:slot.x-x,z:slot.z-z,focus:!!u.target}
      if(escorted&&backline(u)&&(!u.target||u.code==='I7'&&target.team!==u.team))u.march.escort=target?.id||0
      departing.push(u)
    })
    if(departing.length>1)routeMarch(departing)
    else if(departing.length){const unit=departing[0];unit.march=null;route(unit,unit.goal)}
    return ''
  }
  const ranks=window.UNIT_RANKS
  const maxXP=ranks[ranks.length-1].xp
  const rankOf=xp=>ranks.reduce((level,entry,index)=>xp>=entry.xp?index:level,0)
  const bonus=unit=>ranks[unit.rank||0].bonus
  function earn(unit,points){
    if(!unit||!mobile(unit)||!(points>0)||unit.xp>=maxXP)return
    const gain=points*(players[unit.team].tech.academy?1.4:1)
    unit.xp=min(maxXP,(unit.xp||0)+gain)
    const rank=rankOf(unit.xp)
    if(rank<=(unit.rank||0))return
    unit.rank=rank
    if(!unit.team||pvp)events.push({type:'promotion',from:unit,to:unit,x:unit.x,z:unit.z,rank,text:ranks[rank].name})
  }
  function cover(u,point=u){
    if(!u||u.air||u.building||u.hp<=0)return 0
    if(infantry(u)&&bunkerAt(point)?.owner===u.team)return bunkerRules.cover
    if(world)return map.atlas.at(point.x,point.z).cover
    blockers()
    const nearby=walls.get(cellKey(cell(point.x),cell(point.z)))
    if(nearby)for(const rock of nearby){
      if(rock.building||rock.kind==='oasis'||rock.kind==='water'||rock.kind==='tree'||rock.cover===false)continue
      const edge=rock.r+u.r,gap=distanceSquared(rock,point)
      if(gap>=edge**2&&gap<=(edge+1.5)**2)return u.code[0]==='I'?.16:.10
    }
    return 0
  }
  function protection(u,player=players[u.team],shelter=cover(u)){
    const tech=player.tech
    if(u.building)return player.doctrines.includes('fortify')?.8:1
    return (tech.armor?.8:1)*(tech.composite&&!u.air&&u.code[0]!=='I'?.82:1)*(1-shelter)*(1-ranks[u.rank||0].reduction)
  }
  const inField=(source,ally)=>distanceSquared(source,ally)<=protectionRules.radius**2
  const eligible=ally=>!ally.building&&!ally.maxShield
  const charm=window.ensnareRules
  function changeSide(unit,caster=null){
    sim.stop([unit])
    for(const ally of units){
      if(ally.target===unit||ally.response?.ally===unit.id||ally.response?.counter===unit.id||
        ally.counterMove?.source===unit.id||ally.hunt?.id===unit.id||ally.march?.escort===unit.id){
        stop([ally])
        ally.holdPosition=ally.stance==='hold'
      }
      if(ally.haltReports)delete ally.haltReports[unit.id]
    }
    for(const key of ['pressure','assistance','lastVictim','evasion','reposition','recovery','task','duty','warp'])delete unit[key]
    for(const memory of memories)memory.delete(unit.id)
    if(brain.intel)delete brain.intel[unit.id]
    if(brain.volley)delete brain.volley[unit.id]
    if(caster){
      unit.originalTeam=unit.team
      unit.originalCommander=unit.commander??null
      unit.originalStance=unit.stance??'auto'
      unit.faction=unit.faction||players[unit.team].faction
      unit.team=caster.team
      unit.commander=caster.commander
      unit.stance='aggressive'
      unit.ensnared=charm.duration
      unit.cooldown=0
    }else{
      unit.team=unit.originalTeam
      unit.commander=unit.originalCommander??undefined
      unit.stance=unit.originalStance
      unit.ensnared=0
      unit.originalTeam=unit.originalCommander=unit.originalStance=null
    }
    unit.holdPosition=unit.stance==='hold'
  }
  function castEnsnare(){
    for(const caster of units){
      if(caster.code!=='I7'||!ready(caster)||caster.ensnared||caster.jammed||caster.ensnareCooldown||
        caster.stance==='passive'&&caster.target?.team!==1-caster.team)continue
      const range=window.unitReach(defs.I7,players[caster.team])
      const candidates=around(caster,range+4,1-caster.team).filter(v=>mobile(v)&&!v.ensnared&&!v.warp&&
        defs[v.code].damage&&distanceSquared(v,caster)<=(range+v.r)**2&&visible(v,caster.team,false))
      if(!candidates.length)continue
      const focus=candidates.includes(caster.target)?caster.target:candidates.reduce((best,enemy)=>
        distanceSquared(enemy,caster)<distanceSquared(best,caster)?enemy:best)
      const group=candidates.filter(v=>distanceSquared(v,focus)<=charm.radius**2)
        .sort((a,b)=>distanceSquared(a,focus)-distanceSquared(b,focus)||a.id-b.id).slice(0,charm.targets)
      // Both lockstep peers roll from the same battlefield, tick and unit IDs.
      let roll=(map.atlas?.spec.seed??window.FIELD?.seed??3050)^Math.round(sim.time*1000)^Math.imul(caster.id,0x9e3779b1)^focus.id
      roll=Math.imul(roll^(roll>>>16),0x7feb352d)
      roll=Math.imul(roll^(roll>>>15),0x846ca68b)
      caster.engagedUntil=sim.time+4
      if((roll>>>0)/4294967296>=charm.chance){
        caster.ensnareCooldown=charm.retry
        emit('resist',caster,focus)
        continue
      }
      caster.ensnareCooldown=charm.cooldown
      emit('ensnare',caster,focus)
      for(const unit of group){
        changeSide(unit,caster)
        emit('ensnared',caster,unit)
      }
      indexUnits()
    }
  }
  function advanceStatus(u,dt){
    if(u.ensnareCooldown)u.ensnareCooldown=u.ensnareCooldown>dt+1e-8?u.ensnareCooldown-dt:0
    if(u.ensnared){
      if(u.ensnared>dt+1e-8)u.ensnared-=dt
      else changeSide(u)
    }
    for(const key of ['ability','jammed','barrier'])u[key]=u[key]>dt+1e-8?u[key]-dt:0
    if(u.fieldTime){
      u.fieldTime=u.fieldTime>dt+1e-8?u.fieldTime-dt:0
      if(!u.fieldTime)u.fieldReserve=null
    }
    if(!u.maxShield&&!u.barrier)u.shield=0
  }
  function project(source){
    scan(source,protectionRules.radius,source.team,ally=>{
      if(!eligible(ally)||!inField(source,ally)||ally.shield>0&&ally.barrierSource!==source.id)return false
      const remaining=source.fieldReserve[ally.id]??protectionRules.shieldHP
      if(remaining>0){
        projected.add(ally)
        ally.barrierSource=source.id
        ally.barrier=source.fieldTime
        ally.shield=remaining
      }
      return false
    })
  }
  function refreshFields(){
    for(const ally of projected){
      const source=generators.get(ally.barrierSource)
      if(!source?.fieldTime||source.hp<=0||source.jammed||source.team!==ally.team||!inField(source,ally)||!ally.shield){
        ally.barrierSource=ally.barrier=0
        if(!ally.maxShield)ally.shield=0
        projected.delete(ally)
      }
    }
    for(const source of generators.values())if(source.fieldTime&&source.hp>0&&!source.jammed)project(source)
  }
  function nearestSupport(ally,providers){
    let best=null,gap=protectionRules.radius**2
    for(const unit of providers){
      if(unit.team!==ally.team||unit.hp<=0||unit.jammed||unit.ability)continue
      const d=distanceSquared(unit,ally)
      if(d<gap||d===gap&&(!best||unit.id<best.id)){best=unit;gap=d}
    }
    return best
  }
  function raiseField(ally){
    const source=nearestSupport(ally,generators.values())
    if(!source)return
    source.fieldTime=protectionRules.duration
    source.fieldReserve={}
    source.ability=protectionRules.shieldCooldown/(1+bonus(source))
    project(source)
    emit('shield',source,source)
  }
  let fallen=0
  function hurt(u,amount,from,resistance=protection(u)){
    if(u.hp<=0)return
    amount*=resistance
    const absorbed=min(u.shield,amount)
    const dealt=min(amount,u.hp+u.shield)
    if(from.team!==u.team)record(from.team,from.code).damage+=dealt
    if(absorbed&&u.barrier&&u.barrierSource){
      const source=generators.get(u.barrierSource)
      if(source?.fieldReserve)source.fieldReserve[u.id]=u.shield-absorbed
      earn(source,absorbed*.20)
    }
    u.lastHit=sim.time
    u.underAttackUntil=sim.time+4
    u.shield-=absorbed
    if(u.maxShield)u.recharge=protectionRules.shipRecharge
    u.hp=max(0,u.hp-amount+absorbed)
    if(from.team!==u.team)earn(from,dealt*(u.building?.055:.18)+(u.hp<=0?35:0))
    emit('hit',from,u)
    events[events.length-1].absorbed=absorbed
    if(u.hp<=0){
      if(u.air)players[u.team].airUsed--
      sim.statsByTeam[u.team].lost++
      record(u.team,u.code).losses++
      if(from.team!==u.team){
        sim.statsByTeam[from.team].destroyed++
        record(from.team,from.code).kills++
      }
      if(inSight(u,from.team))memories[from.team].delete(u.id)
      emit('explode',from,u)
      if(world&&u.building)world.damage(u,2)
      if(world&&groundVehicle(u))world.damage(u,1,12)
      if(u.building)revision++
      if(u.code==='B1'){
        if(!mission||!u.team||mission.type==='assault')fallen|=1<<u.team
        else notify(u,'Enemy command down · Finish the operation',0)
      }
    }
  }
  const validPoint=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&!outside(x,z)
  function warpShips(list,team){
    if(!Array.isArray(list))return []
    const selected=new Set(list)
    return units.filter(unit=>selected.has(unit)&&unit.team===team&&unit.code==='11'&&unit.hp>0&&
      !unit.jammed&&!unit.warp&&!(unit.warpReadyAt>sim.time+1e-8))
  }
  function canWarp(list,x,z,team=0){
    if(!players[team]?.tech.warp)return 'Research Warp Drive first'
    if(!validPoint(x,z))return 'Outside map'
    return warpShips(list,team).length?'':'Select a ready Sky dreadnought'
  }
  function warpSlots(count,x,z){
    const columns=ceil(Math.sqrt(count)),rows=ceil(count/columns)
    const spacing=defs['11'].span+.5
    const offset=(at,limit,count)=>clamp(at,spacing*count/2-limit,limit-spacing*count/2)
    return Array.from({length:count},(_,index)=>{
      const row=Math.floor(index/columns),width=min(columns,count-row*columns)
      return {
        x:offset(x,halfX,width)+(index%columns-(width-1)/2)*spacing,
        z:offset(z,halfZ,rows)+(row-(rows-1)/2)*spacing
      }
    })
  }
  function warpPoints(list,x,z,team=0){
    if(canWarp(list,x,z,team))return []
    return warpSlots(warpShips(list,team).length,x,z)
  }
  function warp(list,x,z,team=0){
    const error=canWarp(list,x,z,team)
    if(error)return error
    const ships=warpShips(list,team),points=warpSlots(ships.length,x,z)
    sim.stop(ships)
    const {charge,recovery,minCooldown,cooldown}=window.warpRules
    const diagonal=2*hypot(halfX,halfZ)
    const arrives=sim.time+charge
    ships.forEach((ship,index)=>{
      ship.warp={...points[index],arrives,ends:arrives+recovery}
      const fraction=min(1,dist(ship,points[index])/diagonal)
      ship.warpReadyAt=sim.time+ceil(minCooldown+(cooldown-minCooldown)*fraction)
      emit('warpCharge',ship,{x:ship.x,z:ship.z})
    })
    return ''
  }
  function advanceWarp(ship,dt){
    const jump=ship.warp
    if(sim.time+1e-8<jump.arrives)return
    if(sim.time-dt+1e-8<jump.arrives){
      const origin={x:ship.x,z:ship.z}
      ship.x=jump.x
      ship.z=jump.z
      emit('warpArrive',ship,{x:ship.x,z:ship.z})
      events[events.length-1].origin=origin
    }
    if(sim.time+1e-8>=jump.ends){
      ship.warp=null
      if(ship.stance!=='hold')ship.holdPosition=false
      emit('warpReady',ship,{x:ship.x,z:ship.z})
    }
  }
  function canCitadel(x,z,team=0){
    const player=players[team]
    if(!player||!validPoint(x,z))return 'Outside map'
    if(player.citadel||player.cooldowns.citadel>1e-8)return 'Citadel recharging'
    return player.credits<window.citadelRules.cost?'Insufficient credits':''
  }
  function citadelEvent(type,player,point){
    const {x,z}=player.citadel
    emit(type,{team:player.team,code:'citadel',x,z},point||{x,z})
    return events[events.length-1]
  }
  function citadel(x,z,team=0){
    const error=canCitadel(x,z,team)
    if(error)return error
    const player=players[team],rule=window.citadelRules
    const maxHp=rule.hp*(player.tech.lattice?1.5:1),arrives=sim.time+rule.descent
    spend(player,rule.cost)
    player.cooldowns.citadel=rule.cooldown
    player.citadel={x,z,hp:maxHp,maxHp,arrives,expires:arrives+rule.duration}
    citadelEvent('citadelDrop',player)
    return ''
  }
  function advanceCitadel(player,dt){
    const dome=player.citadel
    const time=player.cooldowns.citadel
    player.cooldowns.citadel=time>dt+1e-8?time-dt:0
    if(!dome||sim.time+1e-8<dome.arrives)return
    if(sim.time-dt+1e-8<dome.arrives)citadelEvent('citadelReady',player)
    if(sim.time+1e-8>=dome.expires){
      citadelEvent('citadelDown',player)
      player.citadel=null
    }
  }
  function protectedByCitadel(unit){
    const dome=players[unit.team].citadel
    return dome&&sim.time+1e-8>=dome.arrives&&distanceSquared(dome,unit)<=window.citadelRules.radius**2
  }
  function absorbCitadel(attacker,unit,damage,shot){
    if(attacker.team===unit.team||!protectedByCitadel(unit))return false
    const player=players[unit.team],dome=player.citadel
    const distance=dist(attacker,dome),radius=window.citadelRules.radius
    const scale=distance>radius?radius/distance:0
    const point={x:dome.x+(attacker.x-dome.x)*scale,z:dome.z+(attacker.z-dome.z)*scale}
    if(shot)Object.assign(shot,{citadelHit:point,blocked:true,to:point,...point})
    const absorbed=min(dome.hp,damage)
    dome.hp-=absorbed
    citadelEvent('citadelHit',player,point).absorbed=absorbed
    if(!dome.hp){
      citadelEvent('citadelDown',player)
      player.citadel=null
    }
    return true
  }
  function strike(x,z,team=0){
    const p=players[team],b=units.find(u=>u.team===team&&u.code==='B7'&&ready(u))
    if(!b)return 'Build an orbital uplink first'
    if(b.jammed||p.power<0)return 'Uplink offline'
    if(p.cooldowns.orbital>0)return 'Orbital strike charging'
    if(!Number.isFinite(x+z)||outside(x,z))return 'Outside map'
    p.cooldowns.orbital=window.orbitalRules.cooldown
    p.descent={x,z,arrives:sim.time+window.orbitalRules.warning}
    emit('charge',b,{x,z})
    return ''
  }
  function arrival(player){
    const target=player.descent
    if(!target||sim.time+1e-8<target.arrives)return
    player.descent=null
    const source={team:player.team,code:'B7',x:target.x,z:target.z}
    const result={lost:0,friendlyLost:0,escaped:0,buildings:0,buildingDamage:0}
    emit('orbital',source,{...target,result})
    world?.damage(target,3)
    for(const unit of units){
      if(unit.hp<=0||dist(unit,target)>window.orbitalRules.radius+unit.r)continue
      if(unit.building){
        if(unit.team===player.team)continue
        const before=unit.hp
        hurt(unit,480,source)
        result.buildings++
        result.buildingDamage+=before-unit.hp
      }else{
        if(unit.team===player.team)result.friendlyLost++
        else result.lost++
        hurt(unit,unit.hp+unit.shield+1,source,1)
      }
    }
  }
  function careAmount(code,player){
    const base=code==='I6'?defs.I6.healing:code==='B13'?28:code==='I5'?(player.doctrines.includes('fortify')?27.3:21):15
    return base*(player.tech.fieldcare?1.3:1)
  }
  const careInterval=unit=>(unit.code==='I6'?defs.I6.interval:.95)/(1+bonus(unit))
  function repairPriority(ally,strength){
    const missing=ally.maxHp-ally.hp
    const urgency=ally.pressure?.until>sim.time ? .34 : 0
    return (missing/ally.maxHp+urgency)*min(1,missing/strength)
  }
  function support(u,patient=null){
    if(u.jammed||u.ability>0)return
    const c=u.code
    const near=(same,r)=>around(u,r+8,same?u.team:1-u.team).filter(v=>v!==u&&dist(v,u)<=r+v.r&&(same||!world||visible(v,u.team)))
    if(c==='05C'){
      const foes=near(false,defs[c].supportRange)
      const affected=foes.filter(v=>!v.jammed)
      for(const v of foes)v.jammed=3.5
      earn(u,min(4,affected.length)*7)
      if(foes.length){
        u.ability=7/(1+bonus(u))
        emit('jam',u,u)
      }
    }
    if(rearSupport(u)||c==='05F'||c==='B13'){
      const allies=patient?[patient]:near(true,defs[c].supportRange??defs[c].range).filter(v=>needsCare(c,v))
      if(!allies.length)return
      const capacity=careAmount(c,players[u.team])
      allies.sort((a,b)=>Number(b===u.target)-Number(a===u.target)||
        repairPriority(b,capacity)-repairPriority(a,capacity)||a.id-b.id)
      for(const v of allies.slice(0,rearSupport(u)?1:c==='05F'?2:4)){
        const restored=min(v.maxHp-v.hp,capacity)
        v.hp+=restored
        if(c==='I6'&&!u.moving&&!u.direct)u.angle=atan2(v.z-u.z,v.x-u.x)
        earn(u,restored*.35)
        emit(c==='I6'?'heal':'repair',u,v)
      }
      u.ability=careInterval(u)
    }
  }
  const classes={infantry:0,jeep:1,armor:2,air:3,building:4}
  const matchup={
    I1: [1.18, .62, .29, 0, .68],
    I2: [.40, 1.50, 2.04, 1.52, 1.08],
    I3: [1.40, .20, .08, 0, .17],
    I4: [.78, .15, .055, 0, .12],
    I7: [1.05, .66, .34, .58, .17],
    '01':[.56, 1.26, 1.32, 0, 1.12],
    '02':[.76, 1.29, .98, 0, 1],
    '03':[.89, .95, .86, 0, 1.72],
    '04':[.72, .82, .71, 2.28, 1],
    '05A':[1.09, .94, .43, .74, .66],
    '05B':[.94, .78, .44, 0, .61],
    '05C':[.94, .78, .44, 0, .61],
    '05D':[.94, .78, .44, 0, .61],
    '05F':[.84, .69, .36, 0, .54],
    '06':[1.62, .87, .52, 0, .79],
    '07':[.92, .68, .36, .62, .46],
    '08':[1.08, 1.17, .86, .83, .91],
    '09':[.22, .24, .13, 1.78, .19],
    '10':[.82, 1.09, 1.32, 0, 1.12],
    '11':[1.46, 1.27, 1.36, .49, 1.22],
    B4:[.39, .84, .84, 1.38, .58],
    B5:[1.02, .79, .47, 0, .46]
  }
  const category=v=>v.building?classes.building:v.code[0]==='I'?classes.infantry:
    v.air?classes.air:v.code.startsWith('05')?classes.jeep:classes.armor
  const attackDamage=(unit,player,factor=1)=>defs[unit.code].damage*factor*(player.tech.weapons?1.2:1)*(1+bonus(unit))
  function damageFor(u,v){
    const role=u.code
    let factor=matchup[role][category(v)]
    if(role==='I3'&&v.code==='I4')factor=.85
    if(role==='I4'&&v.code==='I3')factor=1.68
    if(v.dash>0&&dist(u,v)>4)factor*=.65
    return attackDamage(u,players[u.team],factor)
  }
  const attacks=[],moves=[],speedFactors=[],impacts=[],incoming=new Map(),pressure=new Map(),engaged=new Set()
  const assistance=new Map(),assistRadius=16
  const halts=new Map()
  const ambushGroups=new Map()
  function registerAmbush(victim,attacker){
    if(victim.scatter||!victim.path.length||victim.target||victim.response)return
    const id=victim.march?.id
    let group
    if(id==null){
      if(victim.stance!=='returnFire')return
      group=[victim]
    }else{
      group=ambushGroups.get(id)
      if(!group){
        group=units.filter(u=>u.march?.id===id&&u.team===victim.team)
        if(!group.some(u=>u.stance==='returnFire'))group=[]
        ambushGroups.set(id,group)
      }
    }
    for(const unit of group){
      const reports=unit.haltReports??={}
      reports[attacker.id]={x:attacker.x,z:attacker.z,until:sim.time+4}
    }
  }
  function prepareHalts(){
    halts.clear()
    const groups=new Map()
    for(const unit of units)if(unit.haltReports){
      if(!unit.path.length||unit.target||unit.direct){delete unit.haltReports;continue}
      const id=unit.march?.id??-unit.id
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(unit)
    }
    for(const group of groups.values()){
      const reports=group[0].haltReports
      const contacts=[]
      if(group.some(unit=>unit.stance==='returnFire')){
        for(const enemy of units){
          const report=reports[enemy.id]
          if(!report||enemy.hp<=0)continue
          const seen=visible(enemy,group[0].team,false)
          const point=seen?enemy:report
          let closest=Infinity
          for(const unit of group){
            const def=defs[unit.code]
            if(!def.damage||unit.stance==='passive'||!compatible(unit,enemy))continue
            closest=min(closest,dist(unit,point)-enemy.r-window.unitReach(def,players[unit.team]))
          }
          if(closest<=0&&seen||closest<=42&&report.until>sim.time)contacts.push({enemy,point,closest})
          else for(const unit of group)delete unit.haltReports[enemy.id]
        }
      }
      if(!contacts.length){
        for(const unit of group)delete unit.haltReports
        continue
      }
      const firing=contacts.some(contact=>contact.closest<=0)
      for(const unit of group){
        const range=window.unitReach(defs[unit.code],players[unit.team])
        let target=null,gap=Infinity
        for(const contact of contacts)if(compatible(unit,contact.enemy)){
          const distance=dist(unit,contact.point)-contact.enemy.r
          if(distance<gap){target=contact;gap=distance}
        }
        halts.set(unit,{focus:gap<=range?target.enemy:null,approach:!firing&&target&&gap>range?target:null})
      }
    }
  }
  function reportFire(inbox,defender,attacker){
    let sources=inbox.get(defender)
    if(!sources){sources=new Set();inbox.set(defender,sources)}
    sources.add(attacker)
  }
  function incomingFire(victim,attacker){
    if(pressure.get(victim)?.has(attacker))return
    victim.underAttackUntil=sim.time+4
    registerAmbush(victim,attacker)
    reportFire(pressure,victim,attacker)
    scan(victim,assistRadius,victim.team,ally=>{
      if(ally!==victim&&defs[ally.code].damage&&compatible(ally,attacker)&&
         distanceSquared(ally,victim)<=assistRadius**2)reportFire(assistance,ally,attacker)
      return false
    })
  }
  function recentAttack(report,id){
    if(!(report?.until>sim.time))return
    if(report.source===id)return report
    return report.others?.find(hit=>hit.source===id&&hit.until>sim.time)
  }
  function deliverReports(inbox,key){
    for(const [unit,sources] of inbox){
      const recent=[],attackers=Array.from(sources)
      const locate=!unit.path.length||unit.response||unit.engage
      for(let i=attackers.length-1;i>=0&&recent.length<16;i--){
        const attacker=attackers[i],hit={source:attacker.id,until:sim.time+4}
        if(locate)hit.origin={x:attacker.x,z:attacker.z}
        recent.push(hit)
      }
      const prior=unit[key]
      if(recent.length<16&&prior?.until>sim.time){
        for(const {source,until,origin} of [prior,...(prior.others||[])]){
          if(recent.length===16)break
          if(until>sim.time&&!recent.some(hit=>hit.source===source))recent.push({source,until,origin})
        }
      }
      unit[key]=recent[0]
      unit[key].others=recent.slice(1)
      if(!unit.path.length)unit.nextDecision=0
    }
    inbox.clear()
  }
  function queueImpact(u,v,amount){
    if(generators.size&&!v.shield&&eligible(v))raiseField(v)
    const resistance=protection(v)
    impacts.push({u,v,amount,resistance})
    incoming.set(v,(incoming.get(v)||0)+amount*resistance)
  }
  const projectile=code=>code!=='I3'&&code!=='I4'&&code!=='B5'&&code!=='11'
  function shoot(u,v,overrun,bank,guard){
    const d=defs[u.code],c=u.code
    u.lastVictim=v.id
    u.lastShot=sim.time
    u.engagedUntil=sim.time+4
    incomingFire(v,u)
    u.cooldown=d.interval-overrun
    if(!u.moving&&!u.building&&!d.turnRate)u.angle=atan2(v.z-u.z,v.x-u.x)
    emit('fire',u,v)
    if(c==='11')events[events.length-1].bank=bank
    const amount=damageFor(u,v)
    if(absorbCitadel(u,v,amount,events[events.length-1]))return
    if(guard){
      Object.assign(events[events.length-1],{blocked:true,guardId:guard.id})
      emit('intercept',guard,v)
      Object.assign(events[events.length-1],{attackerId:u.id,bank})
      earn(guard,12)
      volleyResistance.delete(guard)
      guard.ability=protectionRules.interceptCooldown/(1+bonus(guard))
      return
    }
    queueImpact(u,v,amount)
    if(!v.air&&['03','04','10'].includes(c)){
      for(const a of around(v,12,v.team)){
        if(a===v||a.team!==v.team||a.air||a.hp<=0)continue
        const gap=max(0,dist(a,v)-a.r)
        if(gap<4){
          incomingFire(a,u)
          const splash=damageFor(u,a)*(.56-.105*gap)
          if(!absorbCitadel(u,a,splash))queueImpact(u,a,splash)
        }
      }
    }
  }
  const firingBeforeVolley=new Map()
  const recentlyFired=unit=>sim.time-(unit.lastShot??-Infinity)<4
  function threatTo(u,v,gap){
    if(!ready(v)||v.building&&(v.jammed||players[v.team].power<0))return 0
    const enemy=defs[v.code]
    let threat=(firingBeforeVolley.get(v)??recentlyFired(v))?6:0
    if(!v.jammed&&(rearSupport(v)||['05B','05C','05D','05F','B13'].includes(v.code)))threat+=2.5
    if(!enemy.damage)return threat
    const danger=damageFor(v,u)*(enemy.banks||1)/enemy.interval
    const withinReach=gap+v.r-u.r<=window.unitReach(enemy,players[v.team])
    return threat+min(8,danger*.14)*(withinReach?1:.35)
  }
  function priority(u,v,gap,resistance=protection(v)){
    const role=u.code,foot=v.code[0]==='I'
    const airborne=v.air
    const armor=!v.building&&!foot&&!v.air
    const remaining=v.hp+v.shield-(incoming.get(v)||0)
    const hit=damageFor(u,v)*resistance
    let value=gap*.59+(v.building?5:0)-threatTo(u,v,gap)
    value-=min(2,hit/defs[role].damage)*4
    if(v.id===u.lastVictim&&recentlyFired(u))value-=2.25
    if(remaining<=hit)value-=5.5
    if(recentAttack(u.pressure,v.id))value-=200
    else if(recentAttack(u.assistance,v.id))value-=100
    if(airborne&&['09','B4','04'].includes(role))value-=28
    if(role==='I4'&&v.code==='I3')value-=32
    if(role==='I2'&&(armor||airborne))value-=11
    if(foot&&['06','I1','I3','05A','B5'].includes(role))value-=10
    if(role==='I3'&&v.code==='I4')value+=7
    if(armor&&['01','02','10'].includes(role))value-=5
    if(role==='02'&&(v.code.startsWith('05')||v.code==='06'))value-=5
    if(role==='08'&&(foot||v.code.startsWith('05')||v.code==='07'))value-=5
    if(role==='05A'&&v.code==='07')value-=10
    if(role==='11'&&!airborne)value-=14
    if(v.building&&['03','10'].includes(role))value-=7
    if(hard&&u.team&&protectedByCitadel(v))value+=300
    return value
  }
  const bearings=Array.from({length:12},(_,index)=>({x:cos(index*PI/6),z:sin(index*PI/6)}))
  function coverSpot(u,threat,range,nearSite){
    const gap=threat?dist(u,threat)-threat.r:0
    const occupiedByAlly=spot=>scan(spot,10,u.team,ally=>{
      if(ally===u||ally.air||ally.building)return false
      const space=(ally.r+u.r+.22)**2
      return distanceSquared(ally,spot)<space||ally.response&&ally.goal&&distanceSquared(ally.goal,spot)<space
    })
    let best=null,score=0
    for(let radius=1.25;radius<=6.25;radius+=1.25){
      for(const dir of bearings){
        const spot={x:u.x+radius*dir.x,z:u.z+radius*dir.z}
        const bonus=cover(u,spot)
        if(!bonus||nearSite&&dist(spot,nearSite)>6.1||dist(u.anchor,spot)>10)continue
        const nextGap=threat?dist(spot,threat)-threat.r:0
        if(threat&&gap<=range&&nextGap>range)continue
        if(threat&&nextGap<min(gap,3.5))continue
        const value=100*bonus-radius+.35*(nextGap-gap)
        if(value<=score||occupiedByAlly(spot)||!marchClear(u,spot,u.r))continue
        score=value;best=spot
      }
    }
    return best
  }
  const compatible=(u,v)=>!v.air||matchup[u.code]?.[classes.air]>0
  function exposedApproach(medic,spot,step=Infinity){
    const dx=spot.x-medic.x,dz=spot.z-medic.z
    const length=dx*dx+dz*dz
    if(!length)return false
    const end=min(1,step/sqrt(length))
    return scan(medic,52,1-medic.team,enemy=>{
      const def=defs[enemy.code]
      if(!def.damage||!ready(enemy)||enemy.building&&(enemy.jammed||players[enemy.team].power<0))return false
      const x=enemy.x-medic.x,z=enemy.z-medic.z
      const along=min(end,(x*dx+z*dz)/length)
      return along>0&&(x-along*dx)**2+(z-along*dz)**2<(window.unitReach(def,players[enemy.team])+medic.r+1)**2&&
        visible(enemy,medic.team,false)
    })
  }
  function counterPoint(u,range){
    let source,point,nearest=Infinity,helping=false
    for(const report of [u.pressure,u.assistance]){
      if(!(report?.until>sim.time))continue
      for(const enemy of units){
        if(enemy.team===u.team||enemy.hp<=0||!compatible(u,enemy))continue
        const hit=recentAttack(report,enemy.id)
        if(!hit?.origin)continue
        const contact=visible(enemy,u.team,false)?enemy:hit.origin
        const gap=dist(u,contact)-enemy.r
        if(gap<=range)return false
        if(gap<nearest){nearest=gap;source=enemy;point=contact}
      }
      if(source){helping=report===u.assistance;break}
    }
    if(!source||!helping&&u.code==='I4'&&source.code==='I3'&&point===source)return false
    const ratio=(range+source.r-.75)/(nearest+source.r)
    const spot={x:point.x+(u.x-point.x)*ratio,z:point.z+(u.z-point.z)*ratio}
    const leash=helping?24:max(10,window.unitReach(defs[source.code],players[source.team])+u.r-range+1)
    return {source,spot,helping,leash}
  }
  function returnFire(u,range,stepAside){
    if(!defs[u.code].damage||u.march)return false
    const counter=counterPoint(u,range)
    if(!counter)return false
    const {source,spot,helping,leash}=counter
    if(!stepAside(spot,helping?'Supporting ally':'Moving to return fire',0,0,leash))return false
    u.response.counter=source.id
    if(helping)u.response.assisting=true
    return true
  }
  function advanceUnderFire(unit,range,halt){
    const active=unit.counterMove
    const allowed=(halt?halt.approach:unit.engage)&&!unit.target&&!unit.hunt&&!unit.recovery&&!unit.response&&
      unit.path.length&&unit.stance!=='hold'&&unit.stance!=='passive'
    if(active){
      const enemy=units.find(other=>other.id===active.source&&other.hp>0)
      const report=active.helping?unit.assistance:unit.pressure
      if(allowed&&enemy&&unit.path[0].counter&&sim.time<active.until&&(halt?halt.approach.enemy===enemy:recentAttack(report,enemy.id))&&
         !(active.helping&&unit.pressure?.until>sim.time)&&dist(unit,enemy)>range+enemy.r)return
      unit.counterMove=null
      route(unit,unit.goal)
      if(unit.march)unit.march.refresh=true
    }
    if(!allowed||sim.time<(unit.nextCounter||0)||
       !(halt||unit.pressure?.until>sim.time||unit.assistance?.until>sim.time))return
    unit.nextCounter=sim.time+.35
    let counter
    if(halt){
      const {enemy,point}=halt.approach
      const ratio=(range+enemy.r-.75)/max(.01,dist(unit,point))
      const spot={x:point.x+(unit.x-point.x)*ratio,z:point.z+(unit.z-point.z)*ratio}
      counter={source:enemy,spot,helping:false,leash:44}
    }else counter=counterPoint(unit,range)
    if(!counter)return
    const {source,spot,helping,leash}=counter
    if(outside(spot.x,spot.z,unit.r)||dist(unit,spot)>leash)return
    let obstacles=blockers()
    if(infantry(unit)){
      const screens=around(unit,8,unit.team).filter(ally=>groundVehicle(ally)&&!ally.moving)
      if(screens.length)obstacles=obstacles.concat(screens.map(ally=>({x:ally.x,z:ally.z,r:ally.r-.06})))
    }
    const path=unit.air?[spot]:window.findRoute(unit,spot,unit.r,obstacles,false,map.atlas,sim.environment)
    if(!path.length||dist(path.at(-1),spot)>1.4)return
    let length=0,from=unit
    for(const point of path){length+=dist(from,point);from=point}
    if(length>leash+2)return
    unit.counterMove={source:source.id,helping,until:sim.time+length/defs[unit.code].speed+1}
    unit.path=path.map(point=>({...point,counter:true}))
    unit.path.push(unit.goal)
  }
  function initiative(u,range,canHit){
    if(u.building||u.holdPosition||u.target||u.hunt||u.recovery||u.stance==='hold'||u.stance==='passive')return
    const underFire=u.pressure?.until>sim.time
    const alerted=underFire||u.assistance?.until>sim.time
    if(u.air&&!alerted&&!u.response)return
    if(u.response){
      const action=u.response,ally=action.ally&&units.find(v=>v.id===action.ally)
      let retarget=false
      if(action.counter){
        const source=units.find(v=>v.id===action.counter)
        if(action.assisting&&underFire){
          if(recentAttack(u.pressure,action.counter)){
            action.assisting=false
            action.label='Moving to return fire'
          }else retarget=units.some(enemy=>enemy.team!==u.team&&enemy.hp>0&&compatible(u,enemy)&&
            recentAttack(u.pressure,enemy.id)?.origin)
        }
        const report=recentAttack(action.assisting?u.assistance:u.pressure,action.counter)
        if(!source||source.hp<=0||!report||retarget||
           dist(u,source)<=range+source.r&&visible(source,u.team,false))u.path=[]
      }
      if(action.ally&&(!ally||ally.hp<=0||dist(u,ally)<=action.reach||
        (action.protect?!(ally.pressure?.until>sim.time):u.jammed||!needsCare(u.code,ally))))u.path=[]
      if(u.code==='I6'&&u.path.length&&(exposedApproach(u,u.path[0])||scan(u,range+1,u.team,unit=>
        unit!==u&&needsCare(u.code,unit)&&dist(u,unit)<=range+unit.r)))u.path=[]
      if(u.path.length&&sim.time<action.until)return
      u.path=[];u.response=null;u.goal=null;u.nextDecision=retarget?0:sim.time+.48
    }
    if(u.path.length||sim.time<(u.nextDecision||0))return
    u.nextDecision=sim.time+.44+(u.id%7)*.037
    if(!u.anchor)u.anchor={x:u.x,z:u.z}
    const shelter=infantry(u)&&bunkerAt(u)
    const nearSite=relays.find(site=>dist(u,site)<6.45)
    const stepAside=(spot,label,ally=0,reach=0,leash=10)=>{
      if(shelter&&distanceSquared(spot,shelter)>bunkerRules.radius**2)return false
      if(outside(spot.x,spot.z,u.r)||nearSite&&dist(spot,nearSite)>6.1)return false
      if(dist(u.anchor,spot)>leash||dist(spot,u)<.7)return false
      const obstacles=rearSupport(u)&&ally?blockers().concat(around(u,15,u.team).filter(unit=>
        unit!==u&&!unit.moving&&!unit.air&&!unit.building&&unit.code[0]!=='I')):blockers()
      const path=u.air?[spot]:window.findRoute(u,spot,u.r,obstacles,false,map.atlas,sim.environment)
      if(!path.length||dist(path[path.length-1],spot)>1.4)return false
      let length=0,prev=u
      for(const node of path){length+=dist(node,prev);prev=node}
      if(length>leash+2||nearSite&&path.some(node=>dist(node,nearSite)>6.1))return false
      if(u.code==='I6'&&path.some(node=>exposedApproach(u,node)))return false
      u.goal=spot;u.path=path;u.revision=revision
      u.response={label,ally,reach,until:sim.time+length/defs[u.code].speed+1}
      return true
    }
    if(u.air){
      if(alerted)returnFire(u,range,stepAside)
      return
    }
    const service=rearSupport(u)||u.code==='05F'
    const escort=(u.code==='05B'||u.code==='05D')&&!u.jammed&&(u.fieldTime||u.ability<1)
    const spacing=['I2','I3','03','04'].includes(u.code)
    const patients=[]
    let danger=null,nearest=Infinity,attacker=null,ward=null,wardGap=16
    const awareness=max(27,range+8+(u.stance==='aggressive'?8:0))
    for(const unit of [...around(u,24,u.team),...around(u,awareness,1-u.team)]){
      if(unit===u||unit.hp<=0)continue
      const gap=dist(u,unit)-unit.r
      if(unit.team!==u.team){
        if(!canHit(unit))continue
        if(underFire&&unit.id===u.pressure.source)attacker=unit
        if(gap<nearest){nearest=gap;danger=unit}
      }else if(service&&!u.jammed&&gap<19&&needsCare(u.code,unit)){
        patients.push({unit,gap,priority:repairPriority(unit,careAmount(u.code,players[u.team]))-gap*.012})
      }else if(unit.pressure?.until>sim.time){
        if(escort&&(u.code==='05B'||eligible(unit))&&gap+unit.r<wardGap){
          wardGap=gap+unit.r
          ward=unit
        }
      }
    }
    if(ward){
      const reach=protectionRules.radius
      if(wardGap>reach){
        const offset=(reach-1)/wardGap
        const spot={x:ward.x+(u.x-ward.x)*offset,z:ward.z+(u.z-ward.z)*offset}
        if(stepAside(spot,'Protecting ally',ward.id,reach))u.response.protect=true
      }
      return
    }
    if(patients.length){
      const radius=defs[u.code].supportRange??defs[u.code].range
      if(patients.some(item=>item.gap<=radius))return
      patients.sort((a,b)=>b.priority-a.priority||a.unit.id-b.unit.id)
      for(const {unit:patient} of patients){
        const reach=radius+patient.r,offset=(reach-1)/dist(u,patient)
        const label=u.code==='I6'?'Moving to heal':'Moving to repair'
        if(stepAside({x:patient.x+(u.x-patient.x)*offset,z:patient.z+(u.z-patient.z)*offset},label,patient.id,reach,12))break
      }
      return
    }
    if(u.code==='I7'){
      if(danger&&nearest<range*.55&&!danger.building&&!shelter){
        const away=atan2(u.z-danger.z,u.x-danger.x)
        for(const offset of [0,.65,-.65]){
          const spot={x:u.x+4*cos(away+offset),z:u.z+4*sin(away+offset)}
          if(stepAside(spot,'Keeping distance'))break
        }
      }
      return
    }
    if((underFire||alerted&&!service)&&returnFire(u,range,stepAside))return
    if(spacing&&danger&&!danger.building&&nearest<min(6,range*.34)&&u.cooldown>.45){
      const angle=atan2(u.z-danger.z,u.x-danger.x)
      for(const offset of [0,.77,-.77]){
        const spot={x:u.x+2.35*cos(angle+offset),z:u.z+2.35*sin(angle+offset)}
        if(stepAside(spot,'Opening distance'))return
      }
    }
    if(u.code!=='I4'&&!u.march&&(world||map.obstacles.length)&&sim.time>=(u.nextCover||0)&&
       (underFire||danger&&nearest<=range&&defs[danger.code].damage)&&!cover(u)){
      u.nextCover=sim.time+1.25
      const threat=attacker&&dist(u,attacker)-attacker.r<=range?attacker:danger
      const spot=coverSpot(u,threat,range,nearSite)
      if(spot&&stepAside(spot,'Taking cover')){
        u.response.until+=1.5
        u.nextCover=u.response.until+2
        return
      }
    }
    if(u.stance==='aggressive'&&!service&&danger&&nearest>range&&nearest<=min(range+8,sight(u))){
      const ratio=(range+danger.r-.35)/dist(danger,u)
      if(stepAside({x:danger.x+(u.x-danger.x)*ratio,z:danger.z+(u.z-danger.z)*ratio},'Closing distance'))return
    }
  }
  function closeOnSniper(u,focus){
    if(u.hunt){
      const prey=units.find(v=>v.id===u.hunt.id)
      if(prey&&prey.hp>0&&sim.time<u.hunt.until&&u.stance!=='passive'&&u.stance!=='hold'&&(!world||visible(prey,u.team)))return prey
      const resume=u.hunt.goal
      u.hunt=null
      if(resume)route(u,resume)
    }
    if(u.holdPosition||u.jammed||u.recovery||u.stance==='hold'||u.stance==='passive'||focus&&!focus.building)return focus
    const counter=!focus&&!u.path.length&&u.pressure?.until>sim.time&&!bunkerAt(u)&&!relays.some(r=>dist(u,r)<6.45)
    if(!counter&&(!u.engage||!u.path.length))return focus
    let nearest=null,distance=counter?max(25,window.unitReach(defs.I3,players[1-u.team])+u.r+.5):20
    for(const enemy of around(u,distance,1-u.team)){
      if(enemy.team===u.team||enemy.code!=='I3'||enemy.hp<=0)continue
      if(world&&!visible(enemy,u.team))continue
      if(counter&&enemy.id!==u.pressure.source)continue
      const gap=dist(u,enemy)
      if(gap<distance){distance=gap;nearest=enemy}
    }
    if(!nearest||sim.time<(u.nextHunt||0))return focus
    u.hunt={id:nearest.id,goal:counter?{x:u.x,z:u.z}:u.goal,until:sim.time+4}
    u.nextHunt=sim.time+4.5
    route(u,nearest)
    return nearest
  }
  function updateDash(u,dt){
    u.dash=max(0,(u.dash||0)-dt)
    if(u.moving&&!u.ability&&!u.jammed&&scan(u,20,1-u.team,v=>!v.air&&!v.building&&dist(u,v)<20&&(!world||visible(v,u.team)))){
      u.dash=2.1;u.ability=10
      emit('dash',u,u)
    }
  }
  function actDirect(u,dt,overrun){
    const input=u.direct
    if(sim.time+1e-8>=input.until){releaseControl(u);return}
    const def=defs[u.code],focus=(input.tap&&aimedTarget(u,input.tap))||aimedTarget(u,input)
    if(input.tap)delete input.tap
    u.moving=!!(input.x||input.z)
    if(!def.turnRate)u.angle=input.heading
    if(u.code==='I4')updateDash(u,dt)
    if(rearSupport(u)){
      if(focus)support(u,focus)
    }else{
      support(u)
      if(focus&&def.damage&&!u.cooldown){
        const range=window.unitReach(def,players[u.team]),canHit=target=>target===focus
        for(let bank=0;bank<(def.banks||1);bank++)attacks.push({u,range,focus,canHit,overrun,bank})
      }
    }
    if(u.moving)moves.push(u)
    else idleDrive(u)
  }
  function act(u,dt){
    const p=players[u.team],c=u.code,d=defs[c]
    const overrun=u.cooldown>0?max(0,dt-u.cooldown):0
    u.cooldown=u.cooldown<=dt+1e-8?0:u.cooldown-dt
    if(u.maxShield){
      u.recharge=max(0,u.recharge-dt)
      if(!u.recharge&&!u.jammed)u.shield=min(u.maxShield,u.shield+dt*18)
    }
    if(u.building){
      if(c==='B6'&&ready(u)&&p.power>=0)u.scanTime=(u.scanTime||0)+dt
      production(u,dt)
      if(!ready(u)||p.power<0||u.jammed)return
      if(p.tech.resilience&&sim.time-(u.lastHit??-10)>=10)u.hp=min(u.maxHp,u.hp+4*dt)
    }else{
      const regen=specialty(p,u)==='AX'&&sim.time-max(u.lastHit??-10,u.lastShot??-10)>=6?2:0
      u.hp=min(u.maxHp,u.hp+dt*(regen+(p.tech.regeneration?3:0)))
    }
    if(u.warp)return
    if(u.direct)return actDirect(u,dt,overrun)
    support(u)
    const range=window.unitReach(d,p)
    let focus=u.target
    if(focus&&focus.team!==u.team&&focus.hp>0&&!visible(focus,u.team))u.target=focus=null
    const repaired=focus&&focus.team===u.team&&(c==='I6'?!needsCare(c,focus):
      c==='I5'&&focus.hp>=focus.maxHp-.1&&dist(u,focus)<=range+focus.r)
    if(focus&&(focus.hp<=0||repaired)){stop([u]);u.holdPosition=false;focus=null}
    const canHit=v=>compatible(u,v)&&(!world||visible(v,u.team))
    if(!u.evasion&&!u.scatter)initiative(u,range,canHit)
    if(focus&&!canHit(focus)&&focus.team!==u.team){u.target=focus=null}
    const halt=halts.get(u)
    if(c==='I4'&&!u.march&&!u.evasion&&!u.scatter&&!halt&&u.stance!=='returnFire')focus=closeOnSniper(u,focus)
    if(c!=='I7'&&d.damage&&(u.counterMove||halt||u.engage&&u.path.length))advanceUnderFire(u,range,halt)
    const hold=focus&&dist(u,focus)<=(focus.team===u.team?(rearSupport(u)?range:u.r+1):range-.12)+focus.r
    if(focus&&!hold){
      u.repath-=dt
      if(u.repath<=0&&(!u.path.length||dist(focus,u.goal)>2)){
        if(u.march&&u.path.length)u.march.refresh=true
        else route(u,focus)
      }
    }
    u.moving=!hold&&u.path.length>0&&(!halt||!!u.counterMove)
    if(c==='I6'&&u.moving&&u.march?.escort==null&&(focus||u.engage)&&exposedApproach(u,u.path[0],1))u.moving=false
    if(c==='I4')updateDash(u,dt)
    const passive=u.stance==='passive'
    const longRange=c==='I7'&&!u.evasion&&!u.scatter&&(u.engage||focus&&focus.team!==u.team)
    if(!passive&&(u.engage||longRange)&&!u.counterMove&&!u.hunt&&!u.response&&d.damage&&u.moving&&scan(u,range+8,1-u.team,v=>canHit(v)&&distanceSquared(u,v)<=(range+v.r)**2)){
      u.moving=false
      if(c!=='I7'&&u.march&&!(hard&&u.team&&u.task==='wave'))engaged.add(u.march.id)
    }
    if(halt&&!passive)focus=halt.focus
    if((!passive||focus&&focus.team!==u.team)&&d.damage&&!u.cooldown){
      for(let bank=0;bank<(d.banks||1);bank++)attacks.push({u,range,focus,canHit:volleyTarget,overrun,bank})
    }
    if(!u.moving){
      idleDrive(u)
      return
    }
    moves.push(u)
  }
  const volleySight=new Map(),volleyResistance=new Map()
  function volleyTarget(unit){
    if(!world)return true
    const seen=volleySight.get(unit)
    if(seen!==undefined)return seen
    const detected=visible(unit,1-unit.team)
    volleySight.set(unit,detected)
    return detected
  }
  function chooseVictim({u,range,focus,canHit}){
    let victim=null,score=Infinity
    const assigned=hard&&u.team&&brain.volley?.[u.id]
    const passive=u.stance==='passive'
    return scan(u,range+8,1-u.team,v=>{
      if(passive&&v!==focus||!compatible(u,v))return false
      const squared=distanceSquared(u,v)
      if(squared>(range+v.r)**2||(incoming.get(v)||0)>=v.hp+v.shield||!canHit(v))return false
      if(assigned?v.id===assigned:v===focus)return true
      let resistance=volleyResistance.get(v)
      if(resistance===undefined){
        resistance=protection(v)
        volleyResistance.set(v,resistance)
      }
      const rating=priority(u,v,sqrt(squared)-v.r,resistance)
      if(rating<score||rating===score&&v.id<victim.id){score=rating;victim=v}
      return false
    })||victim
  }
  function interceptVolley(){
    const candidates=[]
    for(const shot of attacks){
      const {u}=shot,team=1-u.team
      if(!guards[team].length||!projectile(u.code))continue
      const target=chooseVictim(shot)
      if(!target){shot.skip=true;continue}
      if(protectedByCitadel(target)||!nearestSupport(target,guards[team]))continue
      const damage=damageFor(u,target)*protection(target)
      const lethal=damage>=target.hp+target.shield
      candidates.push({shot,target,damage,lethal})
    }
    candidates.sort((a,b)=>b.lethal-a.lethal||b.damage-a.damage||a.shot.u.id-b.shot.u.id)
    for(const {shot,target} of candidates){
      const guard=nearestSupport(target,guards[target.team])
      if(!guard)continue
      const {u,overrun,bank}=shot
      firingBeforeVolley.set(u,recentlyFired(u))
      shoot(u,target,overrun,bank,guard)
      shot.skip=true
    }
  }
  function resolveAttacks(){
    if(!attacks.length)return
    if(guards[0].length||guards[1].length)interceptVolley()
    for(const shot of attacks){
      if(shot.skip)continue
      const victim=chooseVictim(shot)
      if(!victim)continue
      const {u,overrun,bank}=shot
      if(!bank)firingBeforeVolley.set(u,recentlyFired(u))
      const guard=guards[victim.team].length&&projectile(u.code)&&nearestSupport(victim,guards[victim.team])
      shoot(u,victim,overrun,bank,guard)
    }
    firingBeforeVolley.clear()
    volleySight.clear()
    volleyResistance.clear()
    ambushGroups.clear()
    deliverReports(pressure,'pressure')
    deliverReports(assistance,'assistance')
    for(const {u,v,amount,resistance} of impacts)hurt(v,amount,u,resistance)
    attacks.length=impacts.length=0
    incoming.clear()
  }
  function baseSpeed(u){
    const d=defs[u.code]
    const group=specialty(players[u.team],u)
    let speed=d.speed
    if(group==='JP'&&(u.code.startsWith('05')||u.code==='07'))speed*=1.14
    if(group==='RU'&&groundVehicle(u))speed*=.94
    return speed
  }
  function terrainSpeed(u){
    let speed=baseSpeed(u)
    if(world)speed*=world.movement(u)
    else if(sim.weather.active)speed*=u.air?(rules.theme==='grass'?.75:1):rules.theme==='snow'?.8:rules.theme==='desert'?.88:1
    return speed
  }
  function movementEntry(u){
    const d=defs[u.code]
    const speed=terrainSpeed(u)
    const top=!u.march&&u.dash>0?speed*1.46:speed
    return {unit:u,speed:top,acceleration:d.turnRate?speed*(d.turnRate+.4):0}
  }
  const matchups={
    I1:['Assassins, rocketeers','Snipers, armor'],
    I2:['Armor, aircraft','Rifle squads, snipers'],
    I3:['Infantry at range','Assassins, armor'],
    I4:['Snipers','Rifle squads, APCs'],
    I5:['Vehicle and building repairs','Unarmed, needs an escort'],
    I6:['Heals wounded allied infantry','Unarmed, needs an escort'],
    I7:['Ensnaring groups at long range','Flanking attackers, jamming, defense towers'],
    '01':['Tanks, APCs, jeeps','Rocketeers, aircraft'],
    '02':['Jeeps, APCs','Heavy tanks, rocketeers'],
    '03':['Buildings, clustered units','Aircraft, fast flanking units'],
    '04':['Aircraft, grouped ground units','Heavy tanks, artillery'],
    '05A':['Infantry, drones','Tanks, rocketeers'],
    '05B':['Intercepts single projectiles','Rapid fire, lasers'],
    '05C':['Disrupts nearby abilities','Tanks, long-range fire'],
    '05D':['Shields nearby allies','Jammers, sustained fire'],
    '05F':['Repairs two allies at once','Tanks, aircraft'],
    '06':['Infantry, assassins','Tanks, rocketeers'],
    '07':['Scouting, relay capture','Fighters, rocket towers'],
    '08':['Infantry, jeeps, drones','Fighters, launchers'],
    '09':['Aircraft, drones','Launchers, rocket towers'],
    '10':['Armor, clustered ground units','Fighters, rocket towers'],
    '11':['Ground forces, structures','Fighter groups, launchers'],
    B1:['Base power and income','Siege fire, orbital strikes'],
    B2:['Research, heavy engineering','Artillery, attack jets'],
    B3:['Steady credit income','Tanks, artillery'],
    B4:['Aircraft, drones','Infantry, power loss'],
    B5:['Infantry, light vehicles','Aircraft, power loss'],
    B6:['Wide vision, extra range','Jammers, power loss'],
    B7:['Buildings and clustered units','Jammers, power loss'],
    B8:['Aircraft production','Artillery, attack jets'],
    B9:['Infantry production','Tanks, artillery'],
    B10:['Light vehicles and support','Artillery, attack jets'],
    B11:['Heavy armor and artillery','Siege fire, orbital strikes'],
    B12:['Power generation','Tanks, artillery'],
    B13:['Vehicle and aircraft repairs','Jammers, power loss'],
    B14:['Reveals a sector for 8s every 40s','Jammers, power loss'],
    B15:['+15 credits per second','Jammers, power loss']
  }
  function unitInfo(code,faction,unit=null,viewerTeam=0){
    const def=defs[code],viewer=players[viewerTeam]
    if(!def?.r||!viewer)return null
    if(unit&&(unit.code!==code||!units.includes(unit)||!visible(unit,viewerTeam,false)))return null
    const enemy=unit&&unit.team!==viewerTeam
    const group=unit?unit.faction||players[unit.team].faction:faction||viewer.faction
    const player=enemy?{faction:group,tech:{},doctrines:[],power:0}:viewer
    const live=enemy?null:unit
    const model=live||{code,air:def.air,building:code.startsWith('B'),team:viewerTeam,
      faction:rules.classic?undefined:group,progress:1}
    const maxHp=unit?.maxHp??maxHealth(model)
    const maxShield=def.maxShield||(unit?.barrier?protectionRules.shieldHP:0)
    const [strengths,weaknesses]=matchups[code]
    let rate=constructionRate(player)
    if(def.producer){
      const commander=live?.commander??rules.allies?.indexOf(group)??0
      const factory=!enemy&&producer(viewerTeam,code,commander)
      const connected=factory&&(!factory.faction||factory.faction===group)?factory.connected:undefined
      rate=outputRate(player,{code:def.producer,faction:group,connected},def)
    }
    return {code,faction:group,strengths,weaknesses,hp:unit?.hp??maxHp,maxHp,shield:unit?.shield??maxShield,maxShield,
      ...(def.healing?{healing:careAmount(code,player),healInterval:careInterval(model)}:{}),
      cost:def.cost,seconds:def.seconds/rate,damage:attackDamage(model,player),interval:def.damage?def.interval:0,
      range:window.unitReach(def,player),supportRange:def.supportRange,banks:def.damage?(def.banks||1):0,
      speed:live&&!live.building?movementEntry(live).speed:baseSpeed(model),
      sight:live?sight(live):window.unitSight(model,def,player),
      rank:live?.rank||0,xp:live?.xp||0,damageReduction:1-protection(model,player,live?cover(live):0)}
  }
  function turnHull(u,heading,rate,acceleration,time,backOut){
    u.reversing=cos(heading-u.angle)<-.68&&(u.reversing||backOut)
    const target=heading+(u.reversing?PI:0)
    const turn=atan2(sin(target-u.angle),cos(target-u.angle))
    if(Math.abs(turn)>rate*time){
      u.angle+=Math.sign(turn)*rate*time
      u.pivoting=true
      u.drive=max(0,(u.drive||0)-acceleration*time)
      return 0
    }
    u.angle=atan2(sin(target),cos(target))
    return time-Math.abs(turn)/rate
  }
  function moveDirect(unit,dt){
    const input=unit.direct,def=defs[unit.code],entry=movementEntry(unit)
    let speed=entry.speed
    if(def.turnRate){
      unit.pivoting=false
      speed=min(speed,(unit.drive||0)+dt*entry.acceleration)
      dt=turnHull(unit,atan2(input.z,input.x),def.turnRate,entry.acceleration,dt,true)
      if(unit.pivoting)return
      if(unit.reversing)speed=min(speed,def.speed*.8)
      unit.drive=speed
    }
    const x=clamp(unit.x+input.x*speed*dt,unit.r-halfX,halfX-unit.r)
    const z=clamp(unit.z+input.z*speed*dt,unit.r-halfZ,halfZ-unit.r)
    if(unit.air||marchClear(unit,{x,z},unit.r)){unit.x=x;unit.z=z}
    else if(!def.turnRate&&x!==unit.x&&marchClear(unit,{x,z:unit.z},unit.r))unit.x=x
    else if(!def.turnRate&&z!==unit.z&&marchClear(unit,{x:unit.x,z},unit.r))unit.z=z
    else{unit.moving=false;idleDrive(unit)}
  }
  function advance({unit:u,speed,acceleration},dt){
    const rate=defs[u.code].turnRate
    let time=dt
    if(rate){
      u.pivoting=false
      const braking=Math.sqrt(2*acceleration*dist(u,u.goal))
      speed=min(speed,(u.drive||0)+dt*acceleration,braking)
    }
    while(time>1e-8&&u.path.length){
      const wp=u.path[0],gap=dist(wp,u)
      if(!wp.counter&&!u.air&&u.path.length>1&&gap<u.r+1.6&&marchClear(u,u.path[1],u.r)){
        u.path.shift()
        continue
      }
      if(gap<1e-7){u.path.shift();continue}
      const heading=atan2(wp.z-u.z,wp.x-u.x)
      let velocity=speed
      if(rate){
        const backOut=!!u.scatter||dist(u,u.goal)<14||sim.time-(u.lastHit??-10)<2
        time=turnHull(u,heading,rate,acceleration,time,backOut)
        if(u.pivoting)return
        if(u.reversing)velocity=min(speed,defs[u.code].speed*.8)
        u.drive=velocity
      }else u.angle=heading
      if(velocity<=0)break
      const step=time*velocity
      if(u.scatter){
        const fraction=min(1,step/gap)
        const next={x:u.x+(wp.x-u.x)*fraction,z:u.z+(wp.z-u.z)*fraction}
        if(players.some(player=>{
          const zone=player.descent
          if(!zone)return false
          const radius=window.orbitalRules.radius+u.r
          const current=dist(zone,u)
          return current>radius&&dist(zone,next)<min(current,radius+.5)
        })){
          u.moving=false
          idleDrive(u)
          break
        }
      }
      if(gap>step){u.x+=step*cos(heading);u.z+=step*sin(heading);break}
      u.x=wp.x;u.z=wp.z;u.path.shift();time-=gap/velocity
      if(wp.counter&&!u.path[0]?.counter)break
    }
    if(!u.path.length){u.march=null;u.moving=false;idleDrive(u)}
  }
  function screenSupport(u,speed,dt){
    const attack=u.march.escort
    const medic=u.code==='I6'
    let lead=null,best=Infinity
    for(const ally of units){
      if(ally.team!==u.team||backline(ally)||ally.hp<=0||ally.march?.id!==u.march.id)continue
      if(attack&&ally.target?.id!==attack)continue
      const preferred=medic?infantry(ally):['01','02','06'].includes(ally.code)
      const need=u.code!=='I7'&&medic===infantry(ally)?repairPriority(ally,careAmount(u.code,players[u.team])):0
      const gap=dist(u,ally)
      const triage=medic&&need>0&&gap<19?16:0
      const score=gap+(preferred?0:ally.air?24:10)-need*9-triage
      if(score<best){best=score;lead=ally}
    }
    if(!lead){
      if(!attack&&!u.engage)return false
      stop([u]);u.holdPosition=false
      return true
    }
    const holding=!u.moving||attack&&!lead.moving
    const destination=lead.target||lead.path[0]||lead.goal
    const angle=atan2(destination.z-lead.z,destination.x-lead.x)
    const fx=cos(angle),fz=sin(angle),dx=lead.x-u.x,dz=lead.z-u.z
    const ahead=dx*fx+dz*fz,across=dx*fz-dz*fx
    const clearance=lead.r+u.r+(u.code==='I7'?3.5:medic?1.45:.75)
    if(!holding&&(ahead>=clearance||!attack&&dist(u,u.goal)<4))return false
    u.march.waiting=true
    u.moving=false
    const standoff=medic&&holding?4.5:clearance
    if(ahead>=standoff&&dist(u,lead)<=defs[u.code].range+lead.r-.35)return true
    const flank=Math.abs(across)>.1?Math.sign(across):u.id%2?1:-1
    const side=flank*(clearance+.5)
    const rear=ahead<0&&Math.abs(across)<clearance?-ahead:standoff+1.5
    const spot={x:lead.x-fx*rear-fz*side,z:lead.z-fz*rear+fx*side}
    const gap=dist(u,spot)
    if(gap<.05)return true
    const step=min(1,speed*dt/gap)
    const next={x:u.x+(spot.x-u.x)*step,z:u.z+(spot.z-u.z)*step}
    if(marchClear(u,next,u.r)){
      u.angle=atan2(next.z-u.z,next.x-u.x)
      u.x=next.x;u.z=next.z;u.moving=true
    }
    return true
  }
  function moveTroops(dt){
    const groups=new Map()
    for(const u of moves){
      if(u.hp<=0)continue
      if(!u.moving){
        if(u.march?.escort!=null)screenSupport(u,terrainSpeed(u),dt)
        continue
      }
      if(u.direct){moveDirect(u,dt);continue}
      let reroute=!u.air&&u.revision!==revision
      if(world&&!u.air&&u.terrainRevision!==sim.environment.revision&&distanceSquared(u,u.goal)>24**2){
        if((u.reconsiderAt??=sim.time+.08*(u.id%17))<=sim.time)reroute=true
      }
      if(reroute)u.reconsiderAt=null
      const entry=movementEntry(u)
      speedFactors.push(entry)
      if(u.counterMove&&!reroute)continue
      if(!u.march){
        if(reroute)route(u,u.goal)
        continue
      }
      const id=u.march.id
      let group=groups.get(id)
      if(!group){group={members:[],speed:Infinity,refresh:false};groups.set(id,group)}
      group.members.push(entry)
      group.speed=min(group.speed,entry.speed)
      if(reroute||u.march.refresh)group.refresh=true
    }
    for(const group of groups.values()){
      if(group.refresh){
        const members=group.members.map(entry=>entry.unit)
        for(const u of members){
          if(u.target)u.goal={x:u.target.x,z:u.target.z}
          if(u.march.escort){
            const target=members.find(ally=>ally.target?.id===u.march.escort)?.target
            if(target)u.goal={x:target.x+u.march.x,z:target.z+u.march.z}
          }
          u.march.refresh=false
          u.reconsiderAt=null
        }
        routeMarch(members)
      }
      let rear=0,paceSetter=0
      for(const entry of group.members){
        const u=entry.unit,wp=u.path[0]
        entry.remaining=wp?dist(u,wp)+(wp.left??dist(wp,u.goal)):0
        rear=max(rear,entry.remaining)
        if(entry.speed===group.speed)paceSetter=max(paceSetter,entry.remaining)
      }
      for(const entry of group.members){
        const lead=rear-entry.remaining
        const floor=clamp(1-lead/(4+sqrt(group.members.length)*2),0,.4)
        const catchUp=max(0,entry.remaining-paceSetter-9)
        const pace=min(entry.speed,group.speed+catchUp*1.8)
        entry.speed=max(group.speed*floor,pace-2.5*lead)
        if(entry.unit.march?.escort!=null)entry.escortSpeed=group.speed
        if(entry.unit.march)entry.unit.march.waiting=entry.speed<group.speed*.25
      }
    }
    for(const entry of speedFactors){
      if(entry.escortSpeed&&screenSupport(entry.unit,entry.escortSpeed,dt))continue
      advance(entry,dt)
    }
    moves.length=speedFactors.length=0
  }

  function separate(dt){
    const army=units.filter(v=>mobile(v)&&!v.air)
    blockers()
    function push(a,b,fraction,padding){
      const r=a.r+b.r+padding,dx=a.x-b.x,dz=a.z-b.z
      if(Math.abs(dx)>=r||Math.abs(dz)>=r)return
      const d=hypot(dx,dz)
      if(d>=r)return
      if(fraction===null){
        const weightA=defs[a.code].turnRate,weightB=defs[b.code].turnRate
        fraction=weightA&&!weightB?0:weightB&&!weightA?1:.5
      }
      const x=d?dx/d:cos(a.id),z=d?dz/d:sin(a.id)
      a.x+=x*(r-d)*fraction;a.z+=z*(r-d)*fraction
      if(fraction<1){b.x-=x*(r-d)*(1-fraction);b.z-=z*(r-d)*(1-fraction)}
    }
    const local=new Map()
    for(const a of army){
      const pad=a.r+2
      for(let z=cell(a.z-pad);z<=cell(a.z+pad);z++)for(let x=cell(a.x-pad);x<=cell(a.x+pad);x++){
        const prior=local.get(cellKey(x,z))
        if(prior)for(const b of prior)push(a,b,null,0)
      }
      insert(local,cellKey(cell(a.x),cell(a.z)),a)
    }
    for(const a of army){
      const nearby=walls.get(cellKey(cell(a.x),cell(a.z)))
      if(nearby)for(const b of nearby)push(a,b,1,.003)
      a.x=clamp(a.x,a.r-halfX,halfX-a.r);a.z=clamp(a.z,a.r-halfZ,halfZ-a.r)
      map.atlas?.resolve(a)
      if(a.pivoting){a.prior=null;a.lastCheck=0}
      if(!a.air&&a.moving&&!a.direct&&!a.pivoting&&!a.march?.waiting){
        a.lastCheck=(a.lastCheck||0)+dt
        if(a.lastCheck>=.75){
          if(a.prior&&dist(a,a.prior)<.45&&a.goal){
            if(dist(a,a.goal)<3&&!a.target){a.path=[];a.march=null}
            else if(!a.march||a.path[0]?.left===undefined)route(a,a.goal)
            else if(a.march.stalled)route(a,a.goal)
            else a.march.stalled=true
          }else if(a.march){
            a.march.stalled=false
          }
          a.prior={x:a.x,z:a.z};a.lastCheck=0
        }
      }
    }
  }
  function claim(site,n,m,dt,seconds,rate){
    site.contested=!!(m&&n)
    site.claimant=site.contested||!m&&!n?-1:m?1:0
    if(site.claimant===-1)return
    const change=dt*rate*min(2,sqrt(m+n))*(m?-1:1)/seconds
    site.capture=clamp(site.capture+change,-1,1)
    if(Math.abs(site.capture)>1-1e-8)site.capture=Math.sign(site.capture)
    if(Math.abs(site.capture)<1e-8)site.capture=0
    if(site.capture===1)site.owner=0
    else if(site.capture===-1)site.owner=1
    else if((site.owner===0&&site.capture<=0)||(site.owner===1&&site.capture>=0))site.owner=-1
  }
  function capture(dt){
    let changed=false
    for(const site of relays){
      const bunker=site.bunker
      let n=0,m=0,blue=0,red=0
      for(const u of units)if(mobile(u)){
        if(distanceSquared(site,u)<6.45**2)u.team?m++:n++
        if(bunker&&infantry(u)&&distanceSquared(bunker,u)<=bunkerRules.radius**2)u.team?red++:blue++
      }
      if(bunker){
        const owner=bunker.owner
        claim(bunker,blue,red,dt,bunkerRules.seconds,1)
        if(owner!==bunker.owner)notify(bunker,bunker.owner===0?'Bunker captured':bunker.owner===1?'Enemy captured a bunker':'Bunker neutralized')
      }
      const before=site.owner
      const player=players[m?1:0]
      const rate=(player.doctrines.includes('vanguard')?1.35:1)*(player.tech.coordination?1.25:1)
      if(!!site.contested!==!!(m&&n))changed=true
      claim(site,n,m,dt,6,rate)
      if(before!==site.owner&&site.owner!==-1){
        sim.statsByTeam[site.owner].captures++
        for(const unit of units)if(unit.team===site.owner&&mobile(unit)&&dist(site,unit)<6.45)earn(unit,35)
      }
      if(before!==site.owner){
        changed=true
        notify(site,site.owner===0?'Relay captured':site.owner===1?'Enemy captured a relay':'Relay neutralized')
      }
    }
    if(changed)for(const player of players)economy(player)
  }
  const operation={elapsed:0,visits:[0,0,0],sent:false,targets:[]}
  if(mission){
    operation.targets=units.filter(u=>mission.type==='raid'?u.team&&['B8','B10'].includes(u.code):
      mission.type==='defend'&&!u.team&&mission.asset===u.code).map(u=>u.id)
    players[0].credits+=mission.chapter===1?450:mission.chapter===3?650:300
    missionTick(0)
  }
  function missionTick(dt){
    if(!mission||sim.winner!==null){
      if(mission&&sim.winner!==null&&!sim.reason)sim.reason=sim.winner?'Your command center fell.':mission.victory
      return
    }
    const {type,seconds,count,dispatch,limit}=mission
    const base=units.find(u=>!u.team&&u.code==='B1')
    if(!base){sim.winner=1;sim.reason='Your command center fell.';return}
    if(!operation.sent&&sim.time>=dispatch[0]){
      operation.sent=true
      const group=dispatch.slice(2)
      if(armySize(0)+group.length<=unitLimit){
        group.forEach((code,i)=>spawn(code,0,base.x+15+i*3.5,base.z+6))
        notify(base,dispatch[1])
      }else{
        const converted=group.reduce((sum,k)=>sum+defs[k].cost,0)
        players[0].credits+=converted
        players[0].earned+=converted
        notify(base,'Roster full · Reinforcements converted to credits')
      }
    }
    const center=relays[0],player=players[0],powered=player.power>=0
    const secure=site=>site.owner===0&&!site.contested
    const nearby=units.filter(u=>!u.team&&mobile(u)&&dist(u,center)<6.45)
    const controlled=relays.filter(secure).length
    const survivors=operation.targets.filter(id=>units.some(u=>u.id===id)).length
    let valid=false,complete=false,label=''
    switch(type){
      case 'defend':
        if(!survivors){
          sim.winner=1;sim.reason='The '+mission.assetName+' was lost.';return
        }
        valid=true;label='Protect '+mission.assetName;break
      case 'escort':{
        const escorts=['06','I5'].filter(code=>nearby.some(u=>u.code===code))
        valid=escorts.length===2&&secure(center)
        label='Center · '+(escorts.includes('06')?'APC ✓':'Need APC')+' · '+(escorts.includes('I5')?'Engineer ✓':'Need engineer')
        break
      }
      case 'hold':
        valid=controlled>=count
        label='Secure relays '+min(controlled,count)+'/'+count;break
      case 'grid':
        valid=powered&&player.income>=count
        label=powered?'Income '+player.income+'/'+count+' per second':'Restore power';break
      case 'industry':{
        const depots=units.filter(u=>!u.team&&u.code==='B3'&&ready(u)).length
        valid=powered&&depots>=count&&owns(0,'B11')
        label=powered?'Depots '+depots+'/'+count+' · '+(owns(0,'B11')?'Factory ✓':'Need advanced factory'):'Restore power'
        break
      }
      case 'scan':
        valid=player.radar&&secure(center)
        label=player.radar?'Radar online · Hold center':'Bring radar online';break
      case 'upload':
        valid=powered&&owns(0,'B7')&&controlled>=2
        label=powered&&owns(0,'B7')?'Uploading · Relays '+controlled+'/2':'Power an uplink + hold 2 relays';break
      case 'survey':{
        const flying=nearby.filter(u=>u.air&&u.alt>2).length
        valid=flying>=count;label='Aircraft over center '+flying+'/'+count;break
      }
      case 'research':{
        const upgrades=research.filter(k=>player.tech[k]).length
        valid=powered&&owns(0,'B2')&&upgrades>=count
        label=powered&&owns(0,'B2')?'Upgrades '+upgrades+'/'+count:'Power a research lab';break
      }
      case 'visit':
        relays.forEach((site,i)=>{if(secure(site))operation.visits[i]=min(mission.scanTime,operation.visits[i]+dt)})
        complete=operation.visits.every(t=>t>=mission.scanTime)
        label=relays.map((site,i)=>(i===0?'Center ':site.z<0?'North ':'South ')+(operation.visits[i]>=mission.scanTime?'✓':ceil(mission.scanTime-operation.visits[i])+'s')).join(' · ')
        break
      case 'accord':
        valid=player.tech.optics&&player.tech.regeneration&&secure(center)
        label=!player.tech.optics?'Research Advanced optics':!player.tech.regeneration?'Research Self repair':'Hold center';break
      case 'raid':
        complete=!survivors
        label=complete?'Both sites disabled':'Destroy '+units.filter(u=>operation.targets.includes(u.id)).map(u=>u.code==='B8'?'airstrip':'factory').join(' + ')
        break
      case 'assault':label='Destroy enemy command center';break
    }
    if(seconds){
      if(valid)operation.elapsed+=dt
      else if(type!=='upload'&&type!=='survey')operation.elapsed=0
      complete=operation.elapsed+1e-7>=seconds
      label+=' · '+min(seconds,Math.floor(operation.elapsed+1e-7))+'/'+seconds+'s'
    }
    if(limit){
      const left=max(0,ceil(limit-sim.time))
      label+=' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
    }
    sim.objective=label
    if(complete){sim.winner=0;sim.reason=mission.victory}
    else if(limit&&sim.time>=limit){sim.winner=1;sim.reason='Time expired. '+mission.objective}
  }
  const chapter=mission?.chapter||2
  const pace=(easy?1.5:hard?.68:1)*(chapter===1?1.23:chapter===3?.88:1)
  const defending=mission?.type==='defend'
  const plans={
    balanced:{wave:1,patrol:1,picks:['signals','reserves']},
    aggressive:{wave:.58,patrol:.53,picks:['vanguard','reserves'],roster:['I1','I2','02','05D','06','I3','05F']},
    defensive:{wave:1.47,patrol:1.18,picks:['industry','fortify'],roster:['I2','I3','05B','06','I1','05D']},
    industrialist:{wave:1.32,patrol:.91,picks:['industry','reserves'],roster:['05F','I1','I2','02','06']},
    mobile:{wave:.82,patrol:.6,picks:['vanguard','exchange'],roster:['05A','05D','02','05C','05F','I2','05B']},
    technologist:{wave:1.17,patrol:1.21,picks:['signals','fortify'],roster:['05B','I2','05F','I3','02']},
    opportunist:{wave:.92,patrol:.78,picks:['signals','exchange'],roster:['07','I4','05A','I2','05C','02','I3']},
    air:{wave:.88,patrol:1.04,picks:['signals','reserves'],roster:['07','10','09','08','I2','05B','02']},
    expansionist:{wave:1.06,patrol:.43,picks:['vanguard','exchange'],roster:['02','I1','05D','06','I2','05F']}
  }
  const plan=()=>plans[rules.personality]||plans.balanced
  let nextAI=4,wave=(defending?34:86)*pace*plan().wave,patrol=27*pace*plan().patrol,trained=0,waveIndex=0
  const brain={intel:{},retreats:0}
  const lane=site=>site.z<-.16*halfZ?4:site.z>.16*halfZ?6:5
  function observeStrategy(seen,home){
    const contacts=seen.filter(mobile)
    const study=brain.study??={samples:0,next:0,totals:Array(7).fill(0),recent:[0,0,0],forecast:[],opening:0}
    const sample=contacts.length&&sim.time>=study.next
    const counts=Array(7).fill(0)
    if(sample){
      study.next=sim.time+5
      if(sim.time<150)study.opening++
      for(const unit of contacts){
        counts[unit.air?0:infantry(unit)?2:1]++
        if(sim.time<150&&dist(unit,home)<45)counts[3]++
        let nearest=null,gap=34
        for(const site of relays)if(dist(unit,site)<gap){nearest=site;gap=dist(unit,site)}
        if(nearest)counts[lane(nearest)]++
      }
      for(let i=0;i<counts.length;i++){
        const ratio=counts[i]*100/contacts.length
        study.totals[i]+=ratio
        if(i<3)study.recent[i]=study.samples ? .55*study.recent[i]+.45*ratio : ratio
      }
      study.samples++
    }
    const prior=rules.profile||[]
    const weight=rules.profile?max(0,1-study.samples/4):0
    study.bias=study.recent.map((value,i)=>value*(1-weight)+weight*(prior[i]||0))
    study.rush=sim.time<150&&((prior[3]||0)>=15&&study.samples<4||study.totals[3]>0)
    study.forecast=relays.map(site=>{
      const observedLane=study.totals[lane(site)]/max(1,study.samples)
      let score=(prior[lane(site)]||0)*.5*weight+observedLane*.3*(1-weight)
      for(const unit of contacts){
        const last=brain.intel[unit.id],gap=dist(unit,site)
        if(!last||gap>85||sim.time-last.time>3||dist(last,site)-gap<1)continue
        const look=min(6,gap/max(1,dist(last,unit)))
        const predicted={x:unit.x+look*(unit.x-last.x),z:unit.z+look*(unit.z-last.z)}
        if(dist(predicted,site)<gap*.7)score+=max(8,38-gap*.32)
      }
      return min(90,score)
    })
  }
  function lessons(){
    const study=brain.study
    if(!hard||mission||!study||study.samples<3)return null
    const weight=rules.profile ? .6 : 0
    return study.totals.map((value,i)=>Math.round((rules.profile?.[i]||0)*weight+
      (1-weight)*value/(i===3?max(1,study.opening):study.samples)))
  }
  function assignmentEnd(squad,minimum,extra){
    const speed=max(.1,min(...squad.map(terrainSpeed)))
    let longest=0
    for(const unit of squad){
      let from=unit,length=0
      for(const point of unit.path){
        length+=dist(from,point)
        from=point
      }
      longest=max(longest,length)
    }
    return sim.time+max(minimum,longest/speed+extra)
  }
  function placeEnemy(code){
    const extra=owns(1,code)
    if(extra&&(code==='B4'||code==='B5')){
      const front=atan2(baseZ,-baseX)
      const offset=code==='B4'?.5:-.5
      for(const radius of [24,31,18,38]){
        for(let index=0;index<16;index++){
          const step=index%2?-(index+1)/2:index/2
          const angle=front+(step+offset)*PI/8
          if(!build(code,baseX+radius*cos(angle),-baseZ+radius*sin(angle),1))return true
        }
      }
    }
    const preferred={B3:[12,11],B12:[12,-7],B4:extra?[-14,-11]:[-19,5],B5:extra?[-14,13]:[-18,-5],B2:[-3,15],
      B11:[-14,-15],B13:[-11,6],B6:[8,17],B7:[10,-15],B8:[-8,-16],B14:[-2,-22],B15:[20,3]}
    const [x,z]=preferred[code]||[-12,-3]
    if(!build(code,baseX+x,z-baseZ,1))return true
    for(let i=0;i<86;i++){
      const radius=9+Math.floor(i/10)*4
      if(!build(code,baseX+radius*cos(i*2.4),-baseZ+radius*sin(i*2.4),1))return true
    }
    return false
  }
  const unsafe=(point,radius)=>players.some(p=>p.descent&&dist(p.descent,point)<=window.orbitalRules.radius+radius)
  function escapePoint(unit,zone,goal=null){
    const distance=window.orbitalRules.radius+unit.r+2.5
    const heading=dist(unit,zone)>.25?atan2(unit.z-zone.z,unit.x-zone.x):
      goal?atan2(goal.z-zone.z,goal.x-zone.x):unit.id*2.4
    let best=null,score=Infinity
    for(let i=0;i<24;i++){
      const angle=heading+i*PI/12
      const point={x:zone.x+distance*cos(angle),z:zone.z+distance*sin(angle)}
      if(outside(point.x,point.z,unit.r)||unsafe(point,unit.r+1))continue
      if(!unit.air&&world&&!map.atlas.passable(point.x,point.z,unit.r))continue
      const length=dist(unit,point)
      const turn=defs[unit.code].turnRate?1-Math.abs(cos(atan2(point.z-unit.z,point.x-unit.x)-unit.angle)):0
      let cost=length+turn*3
      if(goal)cost+=dist(point,goal)*.08
      if(cost>=score)continue
      if(!unit.air&&!marchClear(unit,point,unit.r))cost+=30
      if(cost<score){best=point;score=cost}
    }
    return best
  }
  function saveIntent(unit){
    return {goal:unit.path.length&&unit.goal?{...unit.goal}:null,target:unit.target?.id,
      engage:unit.engage,hold:unit.holdPosition}
  }
  function resumeIntent(unit,saved){
    const target=units.find(v=>v.id===saved.target&&visible(v,1))
    const goal=target||saved.goal
    if(goal)order([unit],goal.x,goal.z,target||null,saved.engage)
    else{stop([unit]);unit.holdPosition=saved.hold}
  }
  function evacuate(){
    if(!players[0].descent&&!players[1].descent&&!brain.alert)return
    const zones=players.map(p=>p.descent).filter(Boolean).sort((a,b)=>a.arrives-b.arrives)
    brain.alert=zones.length>0
    for(const unit of units){
      if(!unit.team||!mobile(unit))continue
      const saved=unit.evasion
      if(!zones.length){
        if(!saved)continue
        if(unit.warp){brain.alert=true;continue}
        delete unit.evasion
        resumeIntent(unit,saved)
        continue
      }
      if(unit.warp)continue
      const clearance=window.orbitalRules.radius+unit.r+1.2
      const danger=zones.find(zone=>dist(unit,zone)<=clearance)
      if(!danger){
        const next=unit.path[0]
        if(!next)continue
        const dx=next.x-unit.x,dz=next.z-unit.z
        const ahead=zones.some(zone=>{
          const length=max(.001,hypot(dx,dz))
          const t=clamp(((zone.x-unit.x)*dx+(zone.z-unit.z)*dz)/(length*length),0,
            min(1,terrainSpeed(unit)*(zone.arrives-sim.time+.2)/length))
          return dist(zone,{x:unit.x+dx*t,z:unit.z+dz*t})<clearance
        })
        if(!ahead)continue
      }
      if(!saved){
        unit.evasion=unit.reposition||saveIntent(unit)
        delete unit.reposition
      }
      if(!danger){stop([unit]);continue}
      if(saved&&unit.path.length&&unit.goal&&!unsafe(unit.goal,unit.r+1)&&saved.check>sim.time)continue
      const point=escapePoint(unit,danger)
      if(!point)continue
      unit.evasion.check=sim.time+1.25
      if(unit.goal&&unit.path.length&&dist(point,unit.goal)<1)continue
      if(unit.code==='11'&&danger.arrives-sim.time>window.warpRules.charge&&
         dist(unit,point)>terrainSpeed(unit)*(danger.arrives-sim.time-.3)&&!warp([unit],point.x,point.z,1))continue
      order([unit],point.x,point.z)
    }
    if(!brain.alert)delete brain.alert
  }
  function recallPoint(home,ship,destination){
    if(!unsafe(destination,ship.r))return destination
    return Array.from({length:12},(_,i)=>({x:home.x+7*cos(i*PI/6),z:home.z+7*sin(i*PI/6)}))
      .find(point=>!outside(point.x,point.z,ship.r)&&!unsafe(point,ship.r))
  }
  function recallShips(){
    if(!players[1].tech.warp||sim.time<(brain.recallAt||0))return
    brain.recallAt=sim.time+(hard?.35:easy?1:.6)
    const home=units.find(unit=>unit.team===1&&unit.code==='B1'&&ready(unit))
    if(!home)return
    for(const ship of warpShips(units,1)){
      if(ship.evasion||dist(ship,home)<25)continue
      const incoming=ship.underAttackUntil>sim.time
      const depleted=ship.shield<=ship.maxShield*.2
      if(ship.hp>ship.maxHp*.65&&!(incoming&&depleted))continue
      const workshop=units.find(unit=>unit.team===1&&unit.code==='B13'&&ready(unit)&&!unit.jammed&&
        players[1].power>=0&&dist(unit,home)<40&&dist(unit,ship)>=18)
      const destination=recallPoint(home,ship,workshop||home)
      if(!destination||warp([ship],destination.x,destination.z,1))continue
      delete ship.reposition
      ship.task=''
      ship.recovery=sim.time+35
      brain.retreats++
    }
  }
  function assaultReady(ship){
    return !ship.recovery&&ship.hp>=ship.maxHp*.9&&ship.shield>=ship.maxShield*.8&&
      !(ship.underAttackUntil>sim.time||ship.engagedUntil>sim.time||ship.reserveWarpUntil>sim.time)
  }
  function favorableLanding(group,slots,seen,army,defendingBase=false){
    const ship=group[0],enemyDome=players[0].citadel
    for(const slot of slots){
      if(!inSight({...slot,r:0},1)||unsafe(slot,ship.r))return false
      if(enemyDome&&dist(enemyDome,slot)<=window.citadelRules.radius+ship.r)return false
    }
    const contacts=new Map()
    for(const sighting of memories[1].values()){
      if(sighting.building||sim.time-sighting.time<8)contacts.set(sighting.id,sighting)
    }
    for(const enemy of seen)contacts.set(enemy.id,enemy)
    const nearby=(unit,radius)=>slots.some(slot=>distanceSquared(slot,unit)<=radius**2)
    const strength=unit=>{
      const def=defs[unit.code]
      const health=(unit.hp??def.hp)+(unit.shield??def.maxShield??0)
      return health+6*def.damage*(def.banks||1)/def.interval
    }
    let enemyPower=0
    for(const enemy of contacts.values()){
      const def=defs[enemy.code]
      if(!def.damage)continue
      const antiAir=compatible(enemy,ship)
      if(antiAir&&(!defendingBase||enemy.building)&&nearby(enemy,def.range*1.15*1.08+ship.r+3))return false
      if(nearby(enemy,38))enemyPower+=strength(enemy)*(antiAir?1.5:1)
    }
    let friendlyPower=group.reduce((total,unit)=>total+strength(unit),0)
    for(const ally of army){
      if(group.includes(ally)||ally.recovery||ally.warp||ally.jammed||!defs[ally.code].damage)continue
      if(nearby(ally,26))friendlyPower+=strength(ally)
    }
    return friendlyPower>=1.35*enemyPower
  }
  function jumpGroup(ships,point,seen,army){
    const group=ships.filter(ship=>dist(ship,point)>=48).slice(0,2)
    if(group.length<2)return false
    if(!favorableLanding(group,warpSlots(group.length,point.x,point.z),seen,army))return false
    if(warp(group,point.x,point.z,1))return false
    for(const ship of group){
      ship.task='relay';ship.duty=sim.time+14
      ship.reserveWarpUntil=ship.warpReadyAt+window.warpRules.cooldown
    }
    return true
  }
  function useAssets(p,home,side,army,seen,incursion){
    if(seen.length&&!p.cooldowns.orbital&&p.power>=0&&owns(1,'B7')){
      const radius=window.orbitalRules.radius
      let best=null,value=0
      for(const point of seen){
        let score=0
        for(const unit of seen)if(distanceSquared(point,unit)<=(radius+unit.r)**2)
          score+=unit.building?3:unit.moving?1:2
        for(const ally of army)if(distanceSquared(point,ally)<=(radius+ally.r)**2)
          score-=ally.code==='11'?6:2
        if(score>value){best=point;value=score}
      }
      if(best)strike(best.x,best.z,1)
    }
    const threatened=unit=>sim.time-(unit.lastHit??-Infinity)<4
    if(!canCitadel(home.x,home.z,1)){
      let shelter=side.find(unit=>unit.building&&threatened(unit))
      if(!shelter&&incursion.length>=2)shelter=home
      if(!shelter&&hard)shelter=army.find(ship=>ship.code==='11'&&!ship.warp&&
        (threatened(ship)||seen.some(enemy=>dist(enemy,ship)<25))&&
        army.some(ally=>ally!==ship&&ally.code==='11'&&!ally.warp&&dist(ally,ship)<window.citadelRules.radius))
      if(!shelter&&!easy){
        const radius=window.citadelRules.radius
        let count=2
        for(const unit of army)if(!unit.warp&&(threatened(unit)||hard&&seen.some(enemy=>distanceSquared(unit,enemy)<radius**2))){
          const nearby=army.filter(ally=>!ally.warp&&distanceSquared(unit,ally)<radius**2).length
          if(nearby>count){shelter=unit;count=nearby}
        }
      }
      if(shelter)citadel(shelter.x,shelter.z,1)
    }
    if(!p.tech.warp)return
    const fleet=warpShips(army,1).filter(assaultReady)
    if(fleet.length>=2&&!incursion.length){
      const meet=brain.rendezvous
      const due=meet&&meet.at-sim.time<=4&&meet.at>=sim.time-3
      const assembling=meet&&meet.at>sim.time||brain.pushes?.some(push=>!push.contactAt&&
        push.wings.some(wing=>army.some(unit=>wing.ids.includes(unit.id)&&dist(unit,push.goal)<85)))
      const reinforced=site=>army.filter(unit=>unit.code!=='11'&&!unit.warp&&!unit.recovery&&
        defs[unit.code].damage&&dist(unit,site)<38).length>=2
      if(due)jumpGroup(fleet,meet.point,seen,army)
      else if(!assembling)for(const site of relays){
        const eligible=site.contested?reinforced(site):site.owner===-1&&!fleet.some(ship=>ship.moving)
        if(eligible&&jumpGroup(fleet,site,seen,army))break
      }
    }
    if(!incursion.length)return
    for(const ship of warpShips(army,1)){
      if(ship.hp<ship.maxHp*.65||ship.recovery||dist(ship,home)<48)continue
      const destination=recallPoint(home,ship,home)
      if(destination&&favorableLanding([ship],[destination],seen,army,true)&&!warp([ship],destination.x,destination.z,1)){
        ship.task='relay';ship.duty=sim.time+9
      }
    }
  }
  function guardTarget(unit,contacts){
    if(!defs[unit.code].damage)return null
    let best=null,value=Infinity
    for(const enemy of contacts)if(compatible(unit,enemy)){
      const gap=dist(unit,enemy)-enemy.r
      const score=priority(unit,enemy,gap)+(unit.target===enemy?-3:0)
      if(score<value){best=enemy;value=score}
    }
    return best
  }
  function hardOrder(group,point,shape,engage=false,target=null){
    for(const unit of group)unit.formation=shape
    order(group,point.x,point.z,target,engage)
  }
  function stageAttack(squad,goal,focus){
    const fighters=squad.filter(u=>!backline(u))
    const lead=fighters.reduce((center,u)=>({x:center.x+u.x/fighters.length,z:center.z+u.z/fighters.length}),{x:0,z:0})
    const length=dist(lead,goal)
    if(fighters.length<4||length<48)return false
    const axis=atan2(lead.z-goal.z,lead.x-goal.x)
    const radius=min(49,length*.56)
    const point=(turn,range=radius)=>({
      x:clamp(goal.x+cos(axis+turn)*range,10-halfX,halfX-10),
      z:clamp(goal.z+sin(axis+turn)*range,10-halfZ,halfZ-10)
    })
    function approach(turn){
      let best=null,cost=Infinity
      for(const offset of [0,.22,-.22,.44,-.44,.66,-.66]){
        const spot=point(turn+offset)
        if(!marchClear(spot,spot,1.65)||unsafe(spot,3))continue
        let score=Math.abs(offset)*12+Math.abs(radius-dist(spot,goal))
        for(const contact of Object.values(brain.intel)){
          const threat=defs[contact.code]
          if(threat?.damage)score+=max(0,threat.range+12-dist(contact,spot))
        }
        if(score<cost){best=spot;cost=score}
      }
      return {spot:best,cost}
    }
    const front=approach(0),left=approach(-1.55),right=approach(1.55)
    if(!front.spot)return false
    const sides=[left,right].filter(side=>side.spot&&dist(side.spot,front.spot)>radius*.78)
    if(!sides.length)return false
    if(waveIndex%2)sides.reverse()
    sides.sort((a,b)=>a.cost-b.cost)
    const wings=[front,...sides.slice(0,fighters.length>=8?2:1)]
    const anchor=fighters.find(u=>u.code==='01')||fighters.find(u=>['02','06'].includes(u.code))
    const runners=fighters.filter(u=>u!==anchor&&u.code!=='11').sort((a,b)=>terrainSpeed(b)-terrainSpeed(a))
    const count=max(1,Math.floor(fighters.length/wings.length))
    const push={goal:{x:goal.x,z:goal.z},focus:focus?.id,wings:[],deadline:sim.time,
      jump:point(sides[0]===left?-2:2,17)}
    const center=new Set(squad)
    for(const side of wings.slice(1)){
      const team=runners.splice(0,min(count,center.size-2))
      if(!team.length)continue
      for(const unit of team)center.delete(unit)
      side.team=team
    }
    front.team=[...center]
    for(const wing of wings){
      if(!wing.team?.length)continue
      const shape=wing===front?'wedge':'column'
      hardOrder(wing.team,wing.spot,shape)
      for(const unit of wing.team)unit.task='stage'
      push.deadline=max(push.deadline,assignmentEnd(wing.team,12,12))
      push.wings.push({spot:wing.spot,ids:wing.team.map(u=>u.id)})
    }
    brain.pushes??=[]
    brain.pushes.push(push)
    return true
  }
  function coordinate(army){
    if(!brain.pushes?.length)return
    brain.pushes=brain.pushes.filter(push=>{
      const groups=push.wings.map(wing=>army.filter(unit=>unit.task==='stage'&&wing.ids.includes(unit.id)))
      const active=groups.flat()
      if(!active.length)return false
      if(active.some(unit=>unit.evasion||unit.warp))return true
      if(!push.contactAt){
        const ready=groups.every((group,index)=>group.length===0||
          group.filter(unit=>dist(unit,push.wings[index].spot)<13).length>=ceil(group.length*.65))
        const pinned=active.some(unit=>dist(unit,push.goal)<65&&sim.time-(unit.lastHit??-10)<3)
        if(!ready&&!pinned&&sim.time<push.deadline)return true
        const travel=groups.map(group=>min(14,max(0,...group.filter(u=>!rearSupport(u)).map(u=>
          (dist(u,push.goal)-window.unitReach(defs[u.code],players[1]))/max(.1,terrainSpeed(u))))))
        push.contactAt=sim.time+max(...travel)
        brain.rendezvous={point:push.jump,at:push.contactAt}
        push.wings.forEach((wing,i)=>{wing.launch=pinned?sim.time:push.contactAt-travel[i]})
      }
      if(unsafe(push.goal,3))return true
      const target=units.find(v=>v.id===push.focus&&visible(v,1))
      groups.forEach((group,index)=>{
        if(!group.length||sim.time<push.wings[index].launch)return
        hardOrder(group,push.goal,index?'screen':'wedge',true,target||null)
        for(const unit of group)unit.task='wave'
      })
      return active.some(unit=>unit.task==='stage')
    })
  }
  function reposition(unit,enemy,range){
    if(unit.task==='stage'||unit.recovery||unit.hunt||unit.response||unit.counterMove||
       unit.holdPosition||unit.stance==='hold'||unit.nextShift>sim.time||bunkerAt(unit))return
    const support=rearSupport(unit),gap=dist(unit,enemy)-enemy.r
    const reach=window.unitReach(defs[enemy.code],players[0])
    if(support?gap>min(12,reach+2):range<14||range<reach+2||gap>range*.72||unit.cooldown<.38)return
    const away=atan2(unit.z-enemy.z,unit.x-enemy.x)
    const length=min(support?5:3.8,terrainSpeed(unit)*(support?1:max(.45,unit.cooldown-.12)))
    let best=null,score=Infinity
    for(const offset of [0,.65,-.65,1.05,-1.05]){
      const point={x:unit.x+length*cos(away+offset),z:unit.z+length*sin(away+offset)}
      if(outside(point.x,point.z,unit.r)||unsafe(point,unit.r+1)||!unit.air&&!marchClear(unit,point,unit.r))continue
      const risk=around(point,16,0).filter(v=>mobile(v)&&defs[v.code].damage&&inSight(v,1)&&
        dist(v,point)<window.unitReach(defs[v.code],players[0])+unit.r).length
      const value=risk*4-dist(point,enemy)-cover(unit,point)*9
      if(value<score){score=value;best=point}
    }
    if(!best)return
    unit.reposition={...saveIntent(unit),until:sim.time+1.45}
    unit.nextShift=sim.time+2.4
    order([unit],best.x,best.z)
  }
  function micromanage(){
    if(sim.time<(brain.microAt||0))return
    brain.microAt=sim.time+.44
    brain.volley={}
    const committed=new Map(),spotted=new Map()
    for(const unit of units){
      if(!unit.team||!mobile(unit)||unit.evasion||unit.warp||unit.stance==='passive')continue
      if(unit.reposition){
        if(unit.path.length&&sim.time<unit.reposition.until)continue
        resumeIntent(unit,unit.reposition)
        delete unit.reposition
      }
      const def=defs[unit.code],range=window.unitReach(def,players[1])
      let closest=null,distance=Infinity,focus=null,priorityScore=Infinity
      for(const enemy of around(unit,range+8,0)){
        const gap=dist(unit,enemy)-enemy.r
        if(enemy.hp<=0||gap>max(12,range))continue
        if(!spotted.has(enemy))spotted.set(enemy,inSight(enemy,1))
        if(!spotted.get(enemy))continue
        if(gap<distance&&defs[enemy.code].damage&&compatible(enemy,unit)){closest=enemy;distance=gap}
        if(!def.damage||unit.cooldown>.48||gap>range||!compatible(unit,enemy))continue
        const reserved=committed.get(enemy)||0
        if(reserved>=enemy.hp+enemy.shield)continue
        const score=priority(unit,enemy,gap)-(reserved?13:0)-(unit.target===enemy?5:0)
        if(score<priorityScore){focus=enemy;priorityScore=score}
      }
      if(focus){
        brain.volley[unit.id]=focus.id
        committed.set(focus,(committed.get(focus)||0)+damageFor(unit,focus)*protection(focus)*(def.banks||1))
      }
      if(closest)reposition(unit,closest,range)
    }
  }
  function ai(){
    if(hard)evacuate()
    recallShips()
    if(hard)micromanage()
    if(sim.time<nextAI)return
    const play=plan(),style=rules.personality
    nextAI=sim.time+(easy?3.8:hard?1.45:2.25)
    const side=units.filter(u=>u.team===1&&u.hp>0),p=players[1],home=side.find(b=>b.code==='B1')
    if(!home)return
    const army=side.filter(u=>mobile(u)&&!u.evasion&&!u.reposition),hq=units.find(v=>!v.team&&v.code==='B1')
    const seen=units.filter(v=>!v.team&&v.hp>0&&inSight(v,1))
    const incursion=seen.filter(u=>mobile(u)&&dist(u,home)<31)
    if(hard)observeStrategy(seen,home)
    useAssets(p,home,side,army,seen,incursion)
    for(const v of seen)brain.intel[v.id]={code:v.code,x:v.x,z:v.z,time:sim.time}
    for(const id in brain.intel)if(sim.time-brain.intel[id].time>(hard?24:12))delete brain.intel[id]
    const observed=Object.values(brain.intel).map(v=>v.code)
    if(!rules.classic){
      if(brain.sampleAt===undefined||sim.time>=brain.sampleAt){
        const losses=sim.statsByTeam[1].lost-(brain.lost||0)
        brain.lost=sim.statsByTeam[1].lost
        brain.rebuild=losses>=4
        brain.sampleAt=sim.time+32
      }
      if(!brain.scouted&&sim.time>=12*pace&&relays.length){
        const scout=army.find(u=>u.code==='07'||u.code==='08'||u.code==='05A')
        if(scout){
          const destination=world?relays.slice().sort((a,b)=>world.siteScore(b,army,p)-world.siteScore(a,army,p))[0]:
            relays[style==='opportunist'?relays.length-1:0]
          order([scout],destination.x,destination.z,null,true)
          scout.task='relay';scout.duty=assignmentEnd([scout],36,10);brain.scouted=true
        }
      }
      if(!incursion.length&&p.doctrines.length<2&&p.credits>=650)
        chooseDoctrine(play.picks[p.doctrines.length],1)
    }
    const [airBias,armorBias,footBias]=brain.study?.bias||[]
    const elapsed=sim.time/pace
    const count=code=>side.filter(unit=>unit.code===code).length
    const sightings=observed.filter(code=>defs[code].producer)
    const air=sightings.filter(code=>defs[code].air).length
    const infantryCount=sightings.filter(code=>code.startsWith('I')).length
    const armor=sightings.length-air-infantryCount
    const scoutDue=hard&&!incursion.length&&elapsed>38&&sim.time>=(brain.nextRecon||0)
    if(scoutDue){
      const drone=army.find(unit=>unit.code==='07'&&!unit.task&&!unit.recovery)
      if(drone){
        const offset=[0,32,-32][(brain.sweeps||0)%3]
        order([drone],-baseX+12,clamp(baseZ+offset,-halfZ+3,halfZ-3))
        drone.task='scout'
        drone.duty=assignmentEnd([drone],18,5)
        brain.sweeps=(brain.sweeps||0)+1
        brain.nextRecon=sim.time+48
      }
    }
    const airThreat=airBias>=35||observed.some(k=>defs[k].air)
    const armorThreat=armorBias>=50||observed.filter(k=>k[0]==='0'&&!defs[k].air).length>=2
    const troops=footBias>=55||observed.filter(k=>k[0]==='I').length>=4
    const has=k=>side.some(b=>b.code===k)
    const building=k=>side.some(b=>b.code===k&&!ready(b))
    const planned=k=>p.tech[k]||side.some(b=>b.queue.some(q=>q.code===k))
    const space=unitLimit-armySize(1)
    const needs=[]
    if(!has('B9'))needs.push('B9')
    if(!has('B10'))needs.push('B10')
    if(hard&&air+armor>=3&&!has('B4'))needs.push('B4')
    if(hard&&infantryCount>=3&&!has('B5'))needs.push('B5')
    const strips=side.filter(b=>b.code==='B8').length
    const wantedStrips=style==='air'&&elapsed>65?2:1
    if(style==='defensive')needs.push('B4','B5','B13')
    if(style==='technologist'){
      needs.push('B2')
      if(owns(1,'B2'))needs.push('heavy','armor','weapons')
      if(p.tech.heavy)needs.push('B11')
    }
    if(style==='air'&&strips<wantedStrips&&!building('B8'))needs.push('B8')
    const depots=hard?defs.B3.limit:style==='industrialist'?4:easy?2:3
    if(elapsed>8&&side.filter(b=>b.code==='B3').length<depots)needs.push('B3')
    if(!mission&&hard&&elapsed>65&&!incursion.length)needs.push('B15')
    const baseline=hard?min(8,1+Math.floor(elapsed/160)):easy?1:min(3,1+Math.floor(elapsed/220))
    const capacity=hard&&!p.tech.warp?3:Infinity
    const rockets=min(defs.B4.limit,capacity,baseline+(hard?min(4,Math.floor((air*2+armor)/5)):0))
    const lasers=min(defs.B5.limit,capacity,baseline+(hard?min(4,Math.floor(infantryCount/3)):0))
    if(airThreat||armor>=3||elapsed>48)needs.push('B4')
    if(troops||brain.study?.rush||elapsed>64)needs.push('B5')
    if(elapsed>31)needs.push('B2')
    if(elapsed>46&&owns(1,'B2')&&!planned('heavy'))needs.push('heavy')
    if(elapsed>73&&p.tech.heavy)needs.push('B11')
    if(!mission&&hard&&elapsed>84&&!incursion.length)needs.push('B14')
    if(elapsed>(hard?108:easy?240:155))needs.push('B7')
    if(hard&&space>0&&p.tech.fabrication&&producer(1,'11')&&!incursion.length)needs.push('11')
    if(elapsed>125&&owns(1,'B2'))needs.push('composite','fabrication','reactors','warp')
    if(space>0&&elapsed>160&&p.tech.heavy&&producer(1,'11')&&!incursion.length)needs.push('11')
    if(elapsed>102&&owns(1,'B2'))needs.push('weapons','armor')
    if(elapsed>127)needs.push('B6','B13','B8')
    if(!mission&&!incursion.length&&elapsed>(style==='industrialist'?95:160))needs.push('B15')
    if(!mission&&!incursion.length&&elapsed>(style==='technologist'?140:210))needs.push('B14')
    if(elapsed>188&&owns(1,'B2'))needs.push('optics','composite','regeneration')
    if(elapsed>248&&owns(1,'B2'))needs.push(...research.slice(6))
    function wanted(code){
      if(code==='B3')return true
      if(code==='B8')return strips<wantedStrips
      if(code==='11')return count(code)<2
      if(code==='B4'||code==='B5')return count(code)<(code==='B4'?rockets:lasers)
      return !has(code)
    }
    let next=needs.find(k=>wanted(k)&&!planned(k)&&(!defs[k].requires||defs[k].requires.every(id=>p.tech[id])))
    if(p.power<0||next&&p.power<defs[next].power)next='B12'
    const shieldReserve=owns(1,'B7')&&p.cooldowns.citadel<10&&
      (hard&&count('11')>=2||army.length>=8&&(incursion.length||side.some(unit=>sim.time-(unit.lastHit??-10)<5)))?window.citadelRules.cost:0
    if(next&&!building(next)&&(next==='B12'||p.credits>=defs[next].cost+shieldReserve)&&!canBuy(next,1)){
      if(defs[next].producer)buy(next,1)
      else placeEnemy(next)
    }
    const reserve=shieldReserve+(!incursion.length&&army.length>=(easy?6:8)&&next?defs[next].cost:0)
    if(space>0&&armySize(1)<unitLimit){
      const rotation=['02','I2','05D','I1','I3','05F','I2','08','I4','05A','06','05B','05C']
      const late=['01','I2','03','05D','04','I3','05F','10','02','I2','05B']
      const roster=owns(1,'B11')?(style==='technologist'?['01','03','04','I2','05F','01','05D']:late):play.roster||rotation
      const pool=[...roster.slice(trained%roster.length),...roster.slice(0,trained%roster.length)]
      if(style==='air'&&!sim.weather.active)pool.unshift(['09','10','08','07'][trained%4])
      const need=(k,n)=>army.filter(v=>v.code===k).length< n&&!side.some(b=>b.queue.some(q=>q.code===k))
      if(observed.includes('I3')&&need('I4',1))pool.unshift('I4')
      if(troops&&need('I3',footBias>=55?3:2))pool.unshift('I3')
      if(armorThreat&&need('I2',armorBias>=50?5:3))pool.unshift('I2')
      if(airThreat&&need('I2',airBias>=35?4:2))pool.unshift('09','I2')
      const foot=army.filter(unit=>infantry(unit)&&!rearSupport(unit)).length
      if(observed.includes('11')&&need('04',2))pool.unshift('04')
      if(brain.rebuild&&need('05D',2))pool.unshift('05D')
      if(hard){
        const counters=[]
        function counter(code,wanted){
          const queued=side.reduce((sum,b)=>sum+b.queue.filter(q=>q.code===code).length,0)
          const gap=wanted-count(code)-queued
          if(gap>0)counters.push({code,gap})
        }
        counter('09',min(8,ceil(air*.65)))
        counter('04',min(5,ceil((air+observed.filter(k=>k==='11').length)/3)))
        counter('I2',min(12,ceil(armor*.8+air*.45)))
        counter('01',min(8,ceil(armor*.55)))
        counter('10',min(5,ceil(armor/4)))
        counter('I4',min(5,observed.filter(k=>k==='I3').length))
        counter('06',min(6,ceil(infantryCount/3)))
        counter('I3',min(6,ceil(infantryCount/3)))
        counter('08',min(4,Math.floor(infantryCount/4)))
        pool.unshift(...counters.sort((a,b)=>b.gap-a.gap).map(item=>item.code))
        if(scoutDue&&!count('07')&&!planned('07'))pool.unshift('07')
      }
      const machines=army.filter(unit=>!infantry(unit)).length
      const repairs=side.some(unit=>!infantry(unit)&&ready(unit)&&unit.hp<unit.maxHp*.85)
      const casualties=army.some(unit=>infantry(unit)&&unit.hp<unit.maxHp*.8)
      const specialists=[]
      function recruit(code,goal){
        if(count(code)<goal&&!planned(code)&&p.credits>=defs[code].cost+reserve)specialists.push(code)
      }
      if(repairs)recruit('I5',1)
      if(casualties)recruit('I6',1)
      if(p.faction==='JP'&&army.length>=5)recruit('I7',1)
      if(observed.includes('I3'))recruit('I4',1)
      if(air||armor)recruit('I2',min(3,ceil((armor+air)/2)))
      if(infantryCount>=2||observed.includes('I2'))recruit('I3',min(3,ceil(infantryCount/3)))
      if(observed.includes('I4'))recruit('I1',2)
      recruit('I5',min(3,1+Math.floor(machines/7)))
      recruit('I6',min(3,Math.floor(foot/3)))
      if(foot>=3)recruit('I3',1)
      pool.unshift(...specialists)
      const budget=hard&&p.credits>=reserve+650?3:1
      let orders=0
      for(const code of new Set(pool)){
        if(producer(1,code)?.queue.length!==0)continue
        if(p.credits<defs[code].cost+reserve){
          if(hard&&owns(1,'B15')&&army.length<18&&sim.time>=(brain.reinforceAt||0)&&p.credits>=shieldReserve+180){
            const relief=pool.find(k=>defs[k].cost<=230&&p.credits>=shieldReserve+defs[k].cost&&producer(1,k)?.queue.length===0)
            if(relief&&!buy(relief,1)){trained++;brain.reinforceAt=sim.time+28}
          }
          break
        }
        if(!buy(code,1)){trained++;orders++}
        if(orders>=budget||orders>=space)break
      }
    }
    const workshop=side.find(b=>b.code==='B13'&&ready(b))
    const engineer=army.find(u=>u.code==='I5')
    if(engineer){
      const damaged=side.filter(v=>v.code[0]!=='I'&&ready(v)&&dist(v,home)<32&&v.hp<v.maxHp-.1)
        .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0]
      if(damaged&&engineer.target!==damaged)order([engineer],damaged.x,damaged.z,damaged)
      else if(!damaged&&engineer.target)stop([engineer])
    }
    const field=army.filter(u=>u!==engineer&&!u.warp)
    for(const unit of field){
      if(unit.recovery){
        if(unit.hp>=unit.maxHp*.8&&(unit.code!=='11'||unit.shield>=unit.maxShield*.65)||sim.time>unit.recovery)unit.recovery=0
        else continue
      }
      if(!easy&&unit.hp<unit.maxHp*(hard?.4:.28)&&!rearSupport(unit)){
        const service=world&&!unit.air&&relays.find(site=>site.kind==='repair'&&site.owner===1&&!site.contested&&dist(unit,site)<dist(unit,home))
        const destination=infantry(unit)?hard&&field.find(ally=>ally.code==='I6'&&!ally.jammed&&dist(ally,unit)<40):
          service||workshop||engineer
        if(destination){
          order([unit],destination.x+3,destination.z)
          unit.recovery=assignmentEnd([unit],18,18);unit.task='';brain.retreats++;continue
        }
      }
      if(unit.task==='guard'&&!incursion.length)unit.task=''
      if(unit.task==='scout'&&sim.time>unit.duty)unit.task=''
      if(unit.task==='relay'&&!unit.moving&&unit.path.length===0&&sim.time>unit.duty)unit.task=''
      if(unit.task==='wave'&&!unit.moving&&!unit.path.length&&!unit.target)unit.task=''
    }
    const available=field.filter(u=>!u.recovery&&!backline(u))
    function attachSupport(squad){
      for(const code of ['I6','I5','I7']){
        const patient=squad.find(code==='I7'?u=>!u.air&&!backline(u):code==='I6'?infantry:groundVehicle)
        if(!patient)continue
        const escort=field.filter(u=>u.code===code&&!u.task&&!u.recovery&&dist(u,patient)<36)
          .sort((a,b)=>dist(a,patient)-dist(b,patient))[0]
        if(escort)squad.push(escort)
      }
    }
    if(incursion.length){
      const closest=incursion.sort((a,b)=>dist(a,home)-dist(b,home))[0]
      for(const u of available)if(dist(u,home)<40){
        const threat=hard?guardTarget(u,incursion):closest
        if(!threat||!compatible(u,threat))continue
        if(u.target!==threat)order([u],threat.x,threat.z,threat,true)
        u.task='guard'
      }
    }else if(hard&&seen.length){
      const exposed=side.filter(unit=>unit.building&&unit.underAttackUntil>sim.time)
      const raiders=seen.filter(enemy=>mobile(enemy)&&exposed.some(building=>
        recentAttack(building.pressure,enemy.id)&&dist(enemy,building)<=defs[enemy.code].range*1.25+building.r+3))
      if(raiders.length){
        for(const threat of raiders.slice(0,3)){
          const nearby=available.filter(unit=>!unit.task&&defs[unit.code].damage&&compatible(unit,threat)&&
            dist(unit,threat)<55&&!unsafe(threat,unit.r))
          nearby.sort((a,b)=>dist(a,threat)-dist(b,threat))
          for(const unit of nearby.slice(0,2)){
            if(unit.target!==threat)order([unit],threat.x,threat.z,threat,true)
            unit.task='guard'
          }
        }
      }
    }
    if(hard)coordinate(side.filter(mobile))
    const interceptThreshold=45
    if(hard&&!incursion.length&&sim.time>=(brain.nextIntercept||0)&&
       brain.study.forecast.some(score=>score>=interceptThreshold)){
      patrol=min(patrol,sim.time)
      brain.nextIntercept=sim.time+12
    }
    if(sim.time>=patrol&&!incursion.length){
      patrol=sim.time+(easy?60:hard?27:41)*pace*play.patrol
      if(hard)for(const site of relays){
        const post=site.bunker
        if(!post||site.owner!==1||site.contested||post.owner===1||post.claimant===1)continue
        const guard=available.find(unit=>infantry(unit)&&!unit.path.length&&
          (!unit.task||unit.task==='relay')&&dist(unit,site)<14)
        if(guard){
          order([guard],post.x,post.z)
          guard.task='relay'
          guard.duty=assignmentEnd([guard],24,12)
        }
      }
      const candidates=relays.filter((s,index)=>s.owner!==1||s.contested||brain.study?.forecast[index]>=interceptThreshold)
      const value=s=>{
        const defended=seen.filter(u=>dist(u,s)<14).length
        const nearby=available.filter(u=>dist(u,s)<14).length
        const center=s===relays[0]?(style==='aggressive'?30:14):0
        const threat=['mobile','opportunist'].includes(style)?13*defended:0
        const terrain=world?world.siteScore(s,available,p):-dist(home,s)*.25/scale
        const forecast=brain.study?.forecast[relays.indexOf(s)]||0
        return (s.contested&&s.owner===1?60:s.owner===0?22:0)+center+terrain+forecast-threat-10*nearby
      }
      const site=candidates.sort((a,b)=>value(b)-value(a))[0]
      if(site){
        const free=available.filter(u=>!u.task).sort((a,b)=>dist(a,site)-dist(b,site))
        const intercept=hard&&brain.study.forecast[relays.indexOf(site)]>=interceptThreshold
        const reserve=hard&&!waveIndex&&!intercept&&!site.contested&&style!=='expansionist'?6:0
        const squad=free.slice(0,min(easy?2:hard?4:3,max(0,free.length-reserve)))
        if(squad.length){
          attachSupport(squad)
          order(squad,site.x,site.z,null,true)
          const duty=assignmentEnd(squad,28,10)
          for(const unit of squad){unit.task='relay';unit.duty=duty}
        }
      }
    }
    if(sim.time>=wave&&hq){
      const size=min(hard?24:11,(easy?3:hard?7:4)+(hard?3:2)*waveIndex)
      const reserveCount=style==='defensive'||brain.rebuild||brain.study?.rush?4:0
      const free=available.filter(v=>!v.task||v.task==='relay'&&sim.time>v.duty)
      const fleet=hard&&p.tech.warp?warpShips(free,1).filter(assaultReady):[]
      const combined=fleet.length>=2&&free.length-fleet.length>=4+reserveCount
      const marching=combined?free.filter(unit=>!fleet.includes(unit)):free
      const squad=marching.sort((a,b)=>(style==='air'?-1:1)*(Number(a.air)-Number(b.air)))
        .slice(0,min(size,max(0,(hard?marching:available).length-reserveCount)))
      if(squad.length>=2){
        attachSupport(squad)
        const asset=defending?seen.find(v=>operation.targets.includes(v.id)):null
        const strategic=(waveIndex%2||style==='opportunist')&&seen.find(v=>v.code==='B12'||v.code==='B3')
        const last=style==='opportunist'&&Object.values(brain.intel).find(v=>['B3','B12'].includes(v.code)&&Number.isFinite(v.x))
        const territory=(rules.victory==='control'||style==='expansionist'||brain.rebuild)&&
          (world?relays.filter(s=>s.owner===0).sort((a,b)=>world.siteScore(b,squad,p)-world.siteScore(a,squad,p))[0]:relays.find(s=>s.owner===0))
        const focus=asset||strategic
        const goal=focus||territory||last||{x:-baseX,z:baseZ}
        const target=focus||(!territory&&!last&&seen.includes(hq)?hq:null)
        if(!hard||!stageAttack(squad,goal,target)){
          order(squad,goal.x,goal.z,target,true)
          for(const unit of squad)unit.task='wave'
        }
        waveIndex++
        wave=sim.time+(defending?35:easy?76:hard?44:68)*pace*play.wave
        notify(hq,'Enemy wave approaching')
      }else wave=sim.time+6
    }
  }
  function tick(dt){
    sim.time+=dt
    for(const unit of units)if(unit.warp)advanceWarp(unit,dt)
    world?.events()
    if(world||rules.weather)forecast()
    indexUnits(dt)
    castEnsnare()
    world?.service(dt,groundVehicle,scan,notify)
    const impact=players.some(player=>player.descent&&player.descent.arrives<=sim.time+1e-8)
    for(const p of players){
      economy(p,dt)
      p.credits+=p.income*dt
      p.earned+=p.income*dt
      if(owns(p.team,'B7')&&p.power>=0)p.cooldowns.orbital=p.cooldowns.orbital>dt+1e-8?p.cooldowns.orbital-dt:0
      advanceCitadel(p,dt)
      arrival(p)
    }
    if(impact)resumeScattered()
    for(const player of players)if(player.buildQueue.length)processConstruction(player)
    if(!pvp)ai()
    operations?.tick(dt)
    prepareHalts()
    for(const u of units)if(u.hp>0)act(u,dt)
    if(engaged.size){
      for(const u of moves)if(u.march&&!u.counterMove&&engaged.has(u.march.id)){
        u.moving=false
        idleDrive(u)
      }
      engaged.clear()
    }
    if(projected.size)refreshFields()
    resolveAttacks()
    if(fallen){
      sim.winner=fallen===3?-1:fallen===1?1:0
      if(sim.winner===-1)sim.reason='Both command centers fell simultaneously.'
      fallen=0
    }
    moveTroops(dt)
    for(let i=units.length-1;i>=0;i--)if(units[i].hp<=0)units.splice(i,1)
    separate(dt)
    indexUnits()
    updateIntel()
    capture(dt)
    if(!mission&&rules.victory==='control'&&sim.winner===null){
      for(const p of players){
        const owned=relays.filter(site=>site.owner===p.team&&!site.contested).length
        p.control=owned>relays.length/2?min(90,p.control+dt):0
        if(p.control+1e-7>=90){sim.winner=p.team;sim.reason='Held a majority of relays for 90 seconds.'}
      }
    }
    if(mission)missionTick(dt)
    history?.tick(dt)
  }
  function step(dt){
    if(!Number.isFinite(dt))return
    while(dt>1e-8&&sim.winner===null){
      const slice=min(.08,dt)
      tick(slice);dt-=slice
    }
  }
  function snapshot(){
    const troops=units.map(u=>{
      const saved={...u,target:u.target?.id}
      if(u.fieldReserve)saved.fieldReserve={...u.fieldReserve}
      return saved
    })
    const sites=relays.map(({owner,capture,contested,claimant,reserve,rate,baseRate,bunker})=>({
      owner,capture,contested,claimant,...(world?{reserve,rate,baseRate}:{}),bunker:bunker&&{...bunker}
    }))
    return {version:3,rules,memories:memories.map(memory=>Array.from(memory.values())),nextIntel,
      troops,players,operations:operations?.snapshot(),history:history?.snapshot(),sites,time:sim.time,stats:sim.stats,
      environment:world?structuredClone(sim.environment):undefined,
      missionId:mission?.id,operation,brain,statsByTeam:sim.statsByTeam,winner:sim.winner,reason:sim.reason,objective:sim.objective,
      timers:[nextAI,wave,patrol,trained,waveIndex,serial,revision]}
  }
  function restore(data){
    if(data.version>3||!Array.isArray(data.troops)||!Array.isArray(data.players)||data.players.length!==2||
      !Array.isArray(data.timers)||data.timers.length!==7||!data.timers.every(Number.isFinite)||
      !Array.isArray(data.sites)||data.sites.length!==relays.length||!Number.isFinite(data.time))throw Error('Unsupported match data')
    data=structuredClone(data)
    data.sites.forEach((site,index)=>{
      const post=site.bunker
      if(post==null)return
      if(![-1,0,1].includes(post.owner)||![-1,0,1].includes(post.claimant)||typeof post.contested!=='boolean'||
        !Number.isFinite(post.capture)||Math.abs(post.capture)>1||!validPoint(post.x,post.z)||
        distanceSquared(post,relays[index])>101)throw Error('Invalid bunker')
    })
    const troopById=new Map()
    for(const u of data.troops){
      if(!Number.isInteger(u.id)||u.id<=0||troopById.has(u.id)||!Object.hasOwn(defs,u.code)||!defs[u.code].r||
        ![0,1].includes(u.team)||u.maxHp<=0||![u.x,u.z,u.hp,u.maxHp,u.r,u.progress].every(Number.isFinite)||
        !Array.isArray(u.queue)||!Array.isArray(u.path)||u.path.some(point=>!Number.isFinite(point.x+point.z))||
        u.queue.some(item=>!Object.hasOwn(defs,item.code)||defs[item.code].producer!==u.code||!Number.isFinite(item.progress)))throw Error('Invalid unit or queue')
      if(u.direct){
        const tap=u.direct.tap
        if(tap&&(!Number.isInteger(tap.target)||tap.fire!==true||!Number.isFinite(tap.heading)))throw Error('Invalid pilot trigger')
        if(!directInput(u.direct)||!Number.isFinite(u.direct.until)||u.direct.until>data.time+.45001||
          u.building||u.warp||hypot(u.direct.x,u.direct.z)>1.00001)throw Error('Invalid pilot controls')
      }
      if(u.counterMove&&(!Number.isInteger(u.counterMove.source)||!Number.isFinite(u.counterMove.until)||
        !u.goal||!validPoint(u.goal.x,u.goal.z)||u.building))throw Error('Invalid counter move')
      if(u.scatter&&(!Number.isInteger(u.scatter.id)||u.scatter.id<1||!validPoint(u.scatter.x,u.scatter.z)||
         typeof u.scatter.engage!=='boolean'||!Number.isFinite(u.scatter.until)||u.building||
         !data.players.some(player=>player.descent?.arrives===u.scatter.until)))throw Error('Invalid scatter order')
      for(const until of [u.underAttackUntil,u.engagedUntil]){
        if(until!=null&&(!Number.isFinite(until)||until>data.time+4+1e-8))throw Error('Invalid engagement timer')
      }
      if(u.warpReadyAt!=null&&(!Number.isFinite(u.warpReadyAt)||u.warpReadyAt>data.time+window.warpRules.cooldown+1e-8))throw Error('Invalid warp cooldown')
      if(u.ensnareCooldown!=null&&(u.code!=='I7'||!Number.isFinite(u.ensnareCooldown)||u.ensnareCooldown<0||
        u.ensnareCooldown>charm.cooldown))throw Error('Invalid Ensnare cooldown')
      if(u.ensnared!=null&&(!Number.isFinite(u.ensnared)||u.ensnared<0||u.ensnared>charm.duration)||
        (u.ensnared?u.originalTeam!==1-u.team||u.building||!defs[u.code].damage:u.originalTeam!=null))
        throw Error('Invalid Ensnare effect')
      if(u.scanIn!=null&&(u.code!=='B14'||!Number.isFinite(u.scanIn)||u.scanIn<0||u.scanIn>defs.B14.scanInterval))throw Error('Invalid scan timer')
      if(u.warp!=null){
        const {x,z,arrives,ends}=u.warp
        if(u.code!=='11'||!validPoint(x,z)||!Number.isFinite(arrives)||!Number.isFinite(ends)||
          !Number.isFinite(u.warpReadyAt)||arrives>data.time+window.warpRules.charge+1e-8||
          Math.abs(ends-arrives-window.warpRules.recovery)>1e-8||ends<=data.time)throw Error('Invalid warp')
      }
      troopById.set(u.id,u)
    }
    data.players.forEach((p,team)=>{
      if(p.team!==team||!Number.isFinite(p.credits)||!p.tech||!p.cooldowns||p.doctrines&&(!Array.isArray(p.doctrines)||
        p.doctrines.some((id,index)=>!strategy?.doctrines.some(choice=>choice.id===id&&choice.stage===index+1))))throw Error('Invalid player data')
      p.buildQueue??=[]
      p.buildSerial??=0
      if(!Array.isArray(p.buildQueue)||!Number.isSafeInteger(p.buildSerial)||p.buildSerial<0||
         p.buildQueue.some((site,index)=>!Number.isSafeInteger(site?.id)||site.id<=(p.buildQueue[index-1]?.id||0)||
           site.id>p.buildSerial||typeof site.code!=='string'||site.code[0]!=='B'||site.code==='B1'||
           !Object.hasOwn(defs,site.code)||![0,1].includes(site.commander)||!validPoint(site.x,site.z)))throw Error('Invalid construction queue')
      for(const code of research)p.tech[code]??=false
      delete p.orbitalState
      p.cooldowns.citadel??=0
      if(p.sweep&&(!validPoint(p.sweep.x,p.sweep.z)||!Number.isFinite(p.sweep.until)||
         p.sweep.until>data.time+defs.B14.scanDuration+1e-8))throw Error('Invalid spy scan')
      p.citadel??=null
      const rule=window.citadelRules
      if(!Number.isFinite(p.cooldowns.citadel)||p.cooldowns.citadel<0||p.cooldowns.citadel>rule.cooldown)throw Error('Invalid Citadel cooldown')
      if(p.citadel!==null){
        const {x,z,hp,maxHp,arrives,expires}=p.citadel
        if(!validPoint(x,z)||!Number.isFinite(hp)||hp<=0||hp>maxHp||![rule.hp,rule.hp*1.5].includes(maxHp)||
          !Number.isFinite(arrives)||!Number.isFinite(expires)||arrives>data.time+rule.descent+1e-8||
          Math.abs(expires-arrives-rule.duration)>1e-8||expires<=data.time)throw Error('Invalid Citadel')
      }
      delete p.airCap
      p.airUsed=data.troops.filter(u=>defs[u.code].air&&u.team===team&&u.hp>0).length
    })
    const byId=id=>troopById.get(id)||(Number.isInteger(id)&&id>0?{id,hp:0}:null)
    for(const u of data.troops){
      if(u.code==='05D'){
        u.fieldTime??=0
        if(!Number.isFinite(u.fieldTime)||u.fieldTime<0||u.fieldTime>protectionRules.duration||
          u.fieldTime&&(!u.fieldReserve||typeof u.fieldReserve!=='object'||Array.isArray(u.fieldReserve)||
          Object.values(u.fieldReserve).some(value=>!Number.isFinite(value)||value<0||value>protectionRules.shieldHP)))throw Error('Invalid shield field')
      }
      if(u.barrierSource&&!troopById.get(u.barrierSource)?.fieldTime)u.barrierSource=0
      u.air=defs[u.code].air
      if(!u.building){
        u.xp=Number.isFinite(u.xp)?clamp(u.xp,0,maxXP):0
        u.rank=rankOf(u.xp)
      }
      if(u.air){
        u.alt=altitude(u.code)
        if(u.parked||u.returning||u.resume){
          const saved=u.resume
          const point=saved?.p
          u.target=saved?.target
          u.engage=!!saved?.engage
          u.goal=point&&Number.isFinite(point.x+point.z)?{x:point.x,z:point.z}:null
          u.path=u.goal?[u.goal]:[]
          u.holdPosition=!u.goal
          u.moving=!!u.goal
          u.march=null
        }
      }
      for(const key of ['ammo','maxAmmo','parked','returning','pad','reload','resume','travel'])delete u[key]
      u.target=byId(u.target)
    }
    if(world)world.restore(data)
    else if(data.environment)throw Error('Missing battlefield recipe')
    units.splice(0,units.length,...data.troops)
    players.splice(0,players.length,...data.players)
    data.sites.forEach((site,index)=>{
      if(world){
        const {owner,capture,contested,reserve,rate,baseRate}=site
        Object.assign(relays[index],{owner,capture,contested,reserve,rate,baseRate})
      }else Object.assign(relays[index],site)
      relays[index].bunker=site.bunker||{...bunkerSites[index],owner:-1,capture:0,claimant:-1,contested:false}
      relays[index].claimant=site.claimant??-1
    })
    sim.time=data.time
    configure(data.rules||{classic:true,factions:rules.factions,theme:rules.theme})
    if((data.version??1)<3)for(const unit of units){
      const fraction=clamp(unit.hp/unit.maxHp,0,1)
      unit.maxHp=maxHealth(unit)
      unit.hp=fraction*unit.maxHp
    }
    nextIntel=data.nextIntel||0
    memories.forEach((memory,team)=>{
      memory.clear()
      for(const item of data.memories?.[team]||[]){
        if(!defs[item.code]?.r||item.code==='B1')continue
        const contact={id:item.id,x:item.x,z:item.z,code:item.code,time:item.time}
        if(item.code.startsWith('B'))Object.assign(contact,{building:true,progress:item.progress??1})
        memory.set(item.id,contact)
      }
    })
    sim.statsByTeam=data.statsByTeam||[data.stats,sim.statsByTeam[1]]
    for(const stats of sim.statsByTeam)stats.byCode??={}
    sim.stats=sim.statsByTeam[0]
    sim.winner=data.winner??null
    sim.reason=data.reason||''
    sim.objective=data.objective||''
    Object.assign(operation,data.operation)
    Object.assign(brain,data.brain)
    ;[nextAI,wave,patrol,trained,waveIndex,serial,revision]=data.timers
    wallRevision=-1
    indexUnits()
    operations?.restore(data.operations)
    history?.restore(data.history)
  }
  indexUnits()
  Object.assign(sim,{step,order,stop,build,checkBuild:check,buildWait,cancelBuild,buy,cancel,canBuy,purchaseIssue,resourceIssue,strike,canCitadel,citadel,canWarp,warpPoints,warp,
    snapshot,restore,lessons,chooseDoctrine,canDoctrine,visible,sight,cover,contacts,exitPoint,unitInfo,
    canDirect,direct,directInput,directTarget})
  const operations=window.createOperations?.(sim)
  const history=window.createHistory?.(sim)
  return sim
}
