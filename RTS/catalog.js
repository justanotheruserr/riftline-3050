const teams=['US','RU','CN','JP','AX']
const infantry=['Rifleman','Rocketeer','Sniper','Assassin','Engineer','Medic']
const structures=['Command center','Research lab','Supply depot','Rocket defense','Laser defense','Radar','Orbital uplink','Airstrip','Barracks','Factory','Advanced factory','Power reactor','Service bay','Spy Agency','Black Market']
for(const prefix of teams){
 const faction=ROSTER.find(u=>u.id.startsWith(prefix)).faction
 infantry.forEach((name,i)=>ROSTER.push({id:prefix+'-I'+(i+1),name,role:'Infantry',faction}))
 if(prefix==='JP')ROSTER.push({id:'JP-I7',name:'Lunara',role:'Infantry',faction})
}
structures.forEach((name,i)=>ROSTER.push({id:'B'+(i+1),name,role:'Structure',faction:'Shared'}))
