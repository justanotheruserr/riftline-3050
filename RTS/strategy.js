;(() => {
  const factions={
    US:{name:'Expeditionary Fleet',desc:'Aircraft production and sight increase by 15%. Heavy vehicles take 12% longer to build.'},
    RU:{name:'Frontier Guard',desc:'Ground vehicles gain 12% hull strength but move 6% slower. Flight production runs 10% slower.'},
    CN:{name:'Atlas Network',desc:'Depots earn one extra credit per second. Ground factories work 12% faster. Research runs 15% slower.'},
    JP:{name:'Skybridge',desc:'Research runs 25% faster. Jeeps and drones move 14% faster. Structures lose 8% hull strength.'},
    AX:{name:'Fifth Voice',desc:'Mobile units recover 2 HP per second outside combat. Each secured relay pays 1 extra credit. Depots earn 1 less.'}
  }
  const personalities={
    balanced:{name:'Balanced strategist',desc:'Combines industry, patrols and mixed columns.'},
    aggressive:{name:'Aggressive expansionist',desc:'Rushes the center, then sends frequent assault waves.'},
    defensive:{name:'Fortress builder',desc:'Prioritizes defenses and keeps a reserve near home.'},
    industrialist:{name:'Industrialist',desc:'Funds larger formations with extra supply depots.'},
    mobile:{name:'Mobile specialist',desc:'Uses fast vehicles to retake lightly held relays.'},
    technologist:{name:'Technologist',desc:'Researches early and invests in advanced armor.'},
    opportunist:{name:'Opportunist',desc:'Scouts soft targets and contests exposed territory.'},
    air:{name:'Air marshal',desc:'Builds extra airstrips and fields mixed aircraft.'},
    expansionist:{name:'Territory specialist',desc:'Prioritizes patrols and defending controlled relays.'}
  }
  const doctrines=[
    {id:'industry',stage:1,name:'Automation',cost:380,desc:'Each supply depot earns 1 additional credit per second.'},
    {id:'vanguard',stage:1,name:'Vanguard',cost:380,desc:'Capture relays 35% faster. Infantry trains 20% faster.'},
    {id:'signals',stage:1,name:'Survey corps',cost:380,desc:'Extend sight 25% and accelerate research by 15%.'},
    {id:'exchange',stage:2,name:'Relay exchange',cost:680,desc:'Each secured relay generates 2 more credits per second.'},
    {id:'reserves',stage:2,name:'Reserves',cost:680,desc:'Train mobile units 20% faster.'},
    {id:'fortify',stage:2,name:'Fortification',cost:680,desc:'Buildings take 20% less damage and engineers restore 30% more HP.'}
  ]
  const weather={
    desert:{name:'Dust front',desc:'Sight falls 38%. Ground speed falls 12%.'},
    snow:{name:'Whiteout',desc:'Sight falls 26%. Ground speed falls 20%.'},
    grass:{name:'Thunderstorm',desc:'Sight falls 22%. Flight speed falls 25%.'}
  }
  window.STRATEGY=Object.freeze({factions,personalities,doctrines,weather})
})()
