// Each arc takes place along the same failing orbital relay network.
window.CAMPAIGN=[
  {
    id:'US-1',faction:'US',enemy:'AX',theme:'grass',arc:'The Long Return',chapter:1,
    name:'Open Channel',type:'hold',count:1,seconds:30,limit:150,
    briefing:'The last hospital shuttle is circling Verdant Reach. A lost guidance signal is keeping it in orbit. Send a ground squad to any relay to guide it home.',
    objective:'Control one uncontested relay for 30 consecutive seconds within 2:30.',
    victory:'The shuttle touches down. Its flight log pinpoints the station that cut the signal.',
    dispatch:[25,'The shuttle has fuel for one more pass.','05D','I1']
  },
  {
    id:'US-2',faction:'US',enemy:'RU',theme:'desert',arc:'The Long Return',chapter:2,
    name:'Dust Run',type:'escort',count:1,seconds:12,limit:240,
    briefing:'The flight recorder is on board an armored courier. Build an APC in the factory, then escort it and an engineer to the central relay. You can train replacements.',
    objective:'Hold the center with an APC and engineer together for 12 seconds before 4:00.',
    victory:'The engineer decodes a polar transmission. Someone is using the network to strand entire fleets.',
    dispatch:[55,'The second courier crew has arrived.','06','I5']
  },
  {
    id:'US-3',faction:'US',enemy:'AX',theme:'snow',arc:'The Long Return',chapter:3,
    name:'White Horizon',type:'assault',limit:480,
    briefing:'The polar command station is sending false landing signals. A heavy column will join you once it clears the pass. Cut the transmission before the next descent.',
    objective:'Destroy the enemy command center within 8:00.',
    victory:'Every ship in the fleet receives a clear approach path. The runways come alive again.',
    dispatch:[83,'Heavy column through the pass.','01','05F','I2']
  },
  {
    id:'RU-1',faction:'RU',enemy:'JP',theme:'snow',arc:'Winter Line',chapter:1,
    name:'Cold Storage',type:'defend',asset:'B3',assetName:'original depot',seconds:145,
    briefing:'A failed power grid has left the valley dependent on one insulated storehouse. Keep your original supply depot and command center intact until relief arrives.',
    objective:'Protect the starting supply depot for 2:25. Replacing it will not count.',
    victory:'The lights return in the valley. The relief train brings news of an open southern route.',
    dispatch:[52,'The relief train sent a repair crew.','I5','05F']
  },
  {
    id:'RU-2',faction:'RU',enemy:'CN',theme:'grass',arc:'Winter Line',chapter:2,
    name:'Rolling Stock',type:'industry',count:3,seconds:22,limit:260,
    briefing:'The southern route needs a manufacturing base. Build a research lab, unlock Heavy engineering and build an advanced factory. Keep three depots operating with it.',
    objective:'Run three depots and an advanced factory on a powered grid for 22 seconds before 4:20.',
    victory:'New carriers roll off the line with enough batteries to cross the basin.',
    dispatch:[43,'The first train is here with escorts.','02','I2','I1']
  },
  {
    id:'RU-3',faction:'RU',enemy:'AX',theme:'desert',arc:'Winter Line',chapter:3,
    name:'Twin Beacons',type:'hold',count:2,seconds:68,limit:390,
    briefing:'The convoy must cross terrain where only two synchronized beacons can plot a safe course. Divide your forces. An enemy inside either ring will interrupt its signal.',
    objective:'Control two uncontested relays for 68 consecutive seconds within 6:30.',
    victory:'The convoy clears the basin at dawn. A chain of warm shelters now connects the valley to the coast.',
    dispatch:[78,'Carrier escorts have joined your force.','05D','01','I2']
  },
  {
    id:'CN-1',faction:'CN',enemy:'US',theme:'desert',arc:'Atlas Protocol',chapter:1,
    name:'Redundant Grid',type:'grid',count:32,seconds:25,limit:175,
    briefing:'The Atlas archive survived the blackout on reserve power. Restore its cooling network with depots and captured relays. The grid must stay powered during transfer.',
    objective:'Sustain at least 32 credits/s and nonnegative power for 25 seconds before 2:55.',
    victory:'The archive opens. Its oldest records describe a chain of buried transmitters.',
    dispatch:[34,'Survey team reporting for duty.','05A','I2']
  },
  {
    id:'CN-2',faction:'CN',enemy:'AX',theme:'snow',arc:'Atlas Protocol',chapter:2,
    name:'Deep Listen',type:'scan',seconds:35,limit:265,
    briefing:'The first transmitter is under the ice. Build radar, then take the central relay. Keep radar powered and the ring clear while the array samples the signal.',
    objective:'Keep radar online and hold the uncontested center for 35 seconds before 4:25.',
    victory:'A response comes back from the valley. The archive has been answering a distress call.',
    dispatch:[51,'An interceptor escort is available.','05B','02','I5']
  },
  {
    id:'CN-3',faction:'CN',enemy:'JP',theme:'grass',arc:'Atlas Protocol',chapter:3,
    name:'The Last Copy',type:'upload',seconds:60,limit:420,
    briefing:'An evacuation order is about to erase the only remaining copy of Atlas. Build an orbital uplink and keep two relays clear to transmit the archive. Your progress is stored if the connection drops.',
    objective:'Accumulate 60 seconds of powered uplink time with two uncontested relays before 7:00.',
    victory:'A copy of Atlas reaches every station. Among the records is a message addressed to all five commands.',
    dispatch:[70,'The archive guard joins you.','01','03','05F']
  },
  {
    id:'JP-1',faction:'JP',enemy:'RU',theme:'grass',arc:'Skybridge',chapter:1,
    name:'Last Departure',type:'defend',asset:'B8',assetName:'original airstrip',seconds:160,
    briefing:'The last evacuation flights need one open runway. Keep the original airstrip standing. Use engineers for repairs and protect the command center too.',
    objective:'Keep the original airstrip intact for 2:40.',
    victory:'The final shuttle leaves with the crew who built the navigation array.',
    dispatch:[60,'Runway maintenance crew inbound.','I5','05D','I2']
  },
  {
    id:'JP-2',faction:'JP',enemy:'AX',theme:'desert',arc:'Skybridge',chapter:2,
    name:'High Survey',type:'survey',count:2,seconds:22,limit:255,
    briefing:'A pocket of clear air has opened over the central relay. Build a second aircraft and send the pair over the center. Keep both inside the ring to record survey data and capture the relay.',
    objective:'Log 22 seconds with two airborne units over the center before 4:15.',
    victory:'The survey reveals the approach route to the polar guidance tower.',
    dispatch:[54,'Ground observers arriving.','I2','I2','05C']
  },
  {
    id:'JP-3',faction:'JP',enemy:'CN',theme:'snow',arc:'Skybridge',chapter:3,
    name:'Silent Approach',type:'raid',limit:400,
    briefing:'Two installations are locking civilian planes out of the corridor. Disable the original airstrip and factory at the opposing base. Their command center can remain intact.',
    objective:'Destroy the original enemy factory and airstrip within 6:40.',
    victory:'Air traffic resumes. The landing crews find an unfamiliar vessel waiting in the queue.',
    dispatch:[73,'A forward engineering column has landed.','04','05B','02']
  },
  {
    id:'AX-1',faction:'AX',enemy:'CN',theme:'snow',arc:'The Fifth Voice',chapter:1,
    name:'First Syntax',type:'research',count:3,seconds:16,limit:225,
    briefing:'Earth hears only noise when we speak. Build a research lab to translate our greeting. Complete any three upgrades, then keep the lab powered while it compiles the message.',
    objective:'Complete three upgrades and run a powered lab for 16 more seconds before 3:45.',
    victory:'The first reply is a single word. Listen.',
    dispatch:[45,'An observer group has arrived.','05C','I2','I3']
  },
  {
    id:'AX-2',faction:'AX',enemy:'US',theme:'grass',arc:'The Fifth Voice',chapter:2,
    name:'Echo Path',type:'visit',count:3,scanTime:25,limit:320,
    briefing:'The reply is fragmented across three surface nodes. Each relay translates independently while held uncontested. Progress stays with us if control changes later.',
    objective:'Record 25 seconds at each of the three relays in any order within 5:20.',
    victory:'Together the fragments form a map. There is a place for us beyond the dunes.',
    dispatch:[50,'Two pathfinders have come through.','05A','05D']
  },
  {
    id:'AX-3',faction:'AX',enemy:'RU',theme:'desert',arc:'The Fifth Voice',chapter:3,
    name:'Common Ground',type:'accord',seconds:55,limit:440,
    briefing:'Two signals must meet at the center. Complete Advanced optics and Self repair, then keep the central relay uncontested. If the link breaks, the transmission must start again.',
    objective:'Hold the center for 55 seconds with Advanced optics and Self repair before 7:20.',
    victory:'All five commands hear the same message. For the first time since the rift opened, the channel stays quiet.',
    dispatch:[92,'The delegation has sent its escort.','01','05F','I2']
  }
]
