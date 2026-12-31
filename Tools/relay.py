"""Run the two-player relay against a controlled match clock."""
import sys
from pathlib import Path
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import LAN


def call(action,**payload):
    return LAN.handle(dict(action=action, protocol=LAN.PROTOCOL, **payload))


def sync(seat, tick=0, ready=True, samples=None, commands=None, seq=1):
    return call('sync', code=host['code'], token=seat['token'], ready=ready,
                after=tick, seq=seq, commands=commands or [], samples=samples or [])


with patch.object(LAN.time, 'monotonic', return_value=100) as clock:
    host=call('create',theme='snow',side='AX',rules={'weather':True,'victory':'control'})
    assert sync(host,ready=False)['waiting']
    guest=call('join',side='JP',code=host['code'])
    assert sync(host)['loading']
    clock.return_value+=52
    assert sync(host)['tick']==0
    assert sync(guest)['tick']==0
    clock.return_value+=1
    first=sync(guest,commands=[dict(op='orders',action='set',ids=[18],stance='passive')])
    assert first['tick']==10 and first['sides']==['AX','JP']
    assert first['rules']==dict(weather=True,logistics=False,victory='control',mode='versus',difficulty='normal',enemy='AX')
    clock.return_value+=4.5
    retry=sync(guest,commands=[dict(op='orders',action='set',ids=[18],stance='passive')])
    assert retry['tick']==100 and len(retry['commands'])==1
    assert sync(host)['commands']==retry['commands']
    assert sync(host,100,samples=[[1,71],[100,81]])['verified']==-1
    assert sync(guest,100,samples=[[1,71],[100,81]])['verified']==100
    clock.return_value+=5
    assert sync(host,200,samples=[[200,91]])['verified']==100
    assert 'tick 200' in sync(guest,200,samples=[[200,92]])['error']
    assert 'tick 200' in sync(host,200)['error']
    print('Passed: 52-second load, host rules, retry deduplication, shared verification, divergence notice on both peers')

    host=call('create',theme='grass',side='US',rules={'mode':'coop','difficulty':'hard','enemy':'RU'})
    guest=call('join',side='JP',code=host['code'])
    assert sync(host)['loading']
    response=sync(guest)
    assert response['rules']['mode']=='coop' and response['rules']['enemy']=='RU'
    assert response['rules']['difficulty']=='hard' and response['sides']==['US','JP']
    clock.return_value+=1
    sync(host,commands=[dict(op='buy',code='02')])
    sync(guest,commands=[dict(op='buy',code='I1')])
    clock.return_value+=.5
    result=sync(host,commands=[dict(op='buy',code='02')])
    assert result['commands']==sync(guest)['commands']==[[11,0,dict(op='buy',code='02')],[11,1,dict(op='buy',code='I1')]]
    assert sync(host,20,samples=[[1,65]])['verified']==-1
    assert sync(guest,20,samples=[[1,65]])['verified']==1
    assert not LAN.ROOMS[host['code']]['pending']
    guest_order=dict(op='buy',code='02')
    host_order=dict(op='buy',code='I1')
    assert sync(guest,20,commands=[guest_order],seq=2)['commands']==[]
    call('leave',code=host['code'],token=guest['token'])
    final=sync(host,20,commands=[host_order],seq=2)
    assert final['left']==1 and final['tick']==21
    assert final['commands']==[[21,1,guest_order],[21,0,host_order]]
    assert sync(host,20,commands=[host_order],seq=2)==final
    print('Passed: independent co-op factions, AI rules, seat order, retries, acknowledgements, final co-op orders')
