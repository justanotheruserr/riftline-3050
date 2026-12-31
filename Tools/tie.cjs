const {fresh,seed} = require('./fixtures.cjs')
function simultaneous(reverse) {
 const match = fresh()
 const [west,east,first,second] = seed(match,[
  ['B1',0,-8,0],['B1',1,8,0],['01',0,1,0],['01',1,-1,0]
 ],true)
 west.hp = east.hp = 1
 first.target = east
 second.target = west
 first.cooldown = second.cooldown = 0
 if (reverse) match.units.reverse()
 match.step(.05)
 if(west.hp || east.hp) throw Error('Simultaneous elimination fixture failed')
 return match.winner
}
const wins = [simultaneous(false),simultaneous(true)]
console.log('Concurrent HQ loss, normal and reversed unit order',wins)
require('node:assert/strict').deepEqual(wins,[-1,-1])
