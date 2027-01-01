"""Run the two-player relay against a controlled match clock."""
import json
import os
import sys
import tempfile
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


with patch.object(LAN.time, 'perf_counter', return_value=100) as clock:
    for mode in ('coop','versus'):
        host=call('create',theme='grass',side='US',rules=dict(mode=mode),hostStarts=True)
        assert sync(host)['sides']==['US']
        guest=call('join',side='JP',code=host['code'])
        def start(seat,guest_id):
            return call('sync',code=host['code'],token=seat['token'],startGuest=guest_id,after=0,seq=1)
        assert sync(host)['guestId'] is None
        joined=sync(guest)
        assert joined['waiting'] and joined['sides']==['US','JP']
        first=joined['guestId']
        assert start(guest,first)['waiting']
        call('leave',code=host['code'],token=guest['token'])
        assert start(host,first)['sides']==['US']
        guest=call('join',side='JP',code=host['code'])
        assert sync(guest)['guestId']!=first
        assert start(host,first)['waiting']
        for _ in range(4):
            clock.return_value+=5
            waiting=sync(host)
        assert waiting['sides']==['US'] and not waiting['guestId']
        guest=call('join',side='CN',code=host['code'])
        new=sync(guest)['guestId']
        assert sync(host)['guestId']==new
        assert start(host,new)['loading']
        assert sync(guest)['loading']
        assert sync(host)['tick']==0
        clock.return_value+=1
        assert sync(guest)['tick']==10
        LAN.ROOMS.clear()
    for cancel in (True,False):
        host=call('create',theme='grass',side='US',hostStarts=True)
        guest=call('join',side='JP',code=host['code'])
        if cancel:
            call('leave',code=host['code'],token=host['token'])
        else:
            clock.return_value+=LAN.LOBBY_GRACE+1
        try:
            sync(guest)
        except ValueError as error:
            assert 'Room unavailable' in str(error)
        else:
            raise AssertionError('Closed room still accepted a guest')
    print('Passed: host-only start, guest replacement, heartbeat loss, host cancellation and synchronized loading in both modes')
    for profile in ([10]*6, [101]*7, [True]*7, [-1]*7, 'unexpected'):
        try:
            call('create',theme='snow',side='AX',rules=dict(mode='coop',difficulty='hard',profile=profile))
        except ValueError:
            continue
        raise AssertionError('Relay accepted an invalid Hard AI profile')
    host=call('create',theme='snow',side='AX',rules={'weather':True,'victory':'control'})
    assert sync(host,ready=False)['waiting']
    guest=call('join',side='JP',code=host['code'])
    assert sync(host)['loading']
    clock.return_value+=52
    assert sync(host)['tick']==0
    assert sync(guest)['tick']==0
    clock.return_value+=1
    first=sync(guest,commands=[dict(op='orders',action='set',ids=[18],stance='returnFire')])
    assert first['tick']==10 and first['sides']==['AX','JP']
    assert first['rules']==dict(weather=True,logistics=False,victory='control',mode='versus',difficulty='normal',enemy='AX')
    clock.return_value+=4.5
    retry=sync(guest,commands=[dict(op='orders',action='set',ids=[18],stance='returnFire')])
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
    LAN.validate(dict(op='warp',x=560,z=-378,ids=[3,5,9]))
    LAN.validate(dict(op='cancel',code='B3',site=12))
    for site in [None,False,0,-1,1.25,'12']:
        try:
            LAN.validate(dict(op='cancel',code='B3',site=site))
        except ValueError:
            continue
        raise AssertionError('Invalid construction cancellation accepted')
    LAN.validate(dict(op='orders',action='layout',x=0,z=0,items=[dict(code='B14',x=0,z=0),dict(code='B15',x=1,z=1)]))
    for invalid in [dict(x=561,z=0),dict(x=0,z=-379),dict(x=0),dict(x=False,z=0),dict(x=0,z=0,commander=0)]:
        try:
            LAN.validate(dict(op='citadel',**invalid))
        except ValueError:
            continue
        raise AssertionError('Invalid citadel command accepted')
    for invalid in [dict(ids=[]),dict(ids=[1,1]),dict(ids=[3],x=561),dict(ids=[1],commander=0),dict()]:
        try:
            LAN.validate(dict({'op':'warp','x':0,'z':0},**invalid))
        except ValueError:
            continue
        raise AssertionError('Invalid warp command accepted')
    guest_order=dict(op='citadel',x=-560,z=378)
    host_order=dict(op='citadel',x=35,z=-50)
    controls=dict(x=.9,z=0,heading=3.1,pitch=-.05,target=3,fire=True)
    pilot=dict(op='direct',ids=[19],input=controls)
    release=dict(op='direct',ids=[19],input=None)
    LAN.validate(release)
    for bad in [dict(controls,x=1.2),dict(controls,z=True),dict(controls,target=0),dict(controls,target=False),
                dict(controls,heading=5),dict(controls,pitch=2),dict(controls,fire=1),dict(controls,until=99)]:
        try:
            LAN.validate(dict(pilot,input=bad))
        except ValueError:
            continue
        raise AssertionError('Invalid direct input accepted')
    for bad in [dict(pilot,ids=[]),dict(pilot,ids=[1,2]),dict(pilot,team=1),dict(pilot,commander=0)]:
        try:
            LAN.validate(bad)
        except ValueError:
            continue
        raise AssertionError('Invalid pilot accepted')
    assert sync(guest,20,commands=[guest_order,pilot],seq=2)['commands']==[]
    assert sync(guest,20,commands=[guest_order,pilot],seq=2)['commands']==[]
    call('leave',code=host['code'],token=guest['token'])
    final=sync(host,20,commands=[host_order],seq=2)
    assert final['left']==1 and final['tick']==21
    assert final['commands']==[[21,1,guest_order],[21,1,pilot],[21,0,host_order]]
    assert sync(host,20,commands=[host_order],seq=2)==final
    print('Passed: co-op factions, seat order, pilot controls, retries, acknowledgements, final co-op orders')

    LAN.ROOMS.clear()
    host=call('create',theme='grass',side='US',rules={'mode':'coop','difficulty':'hard'})
    lobby=LAN.room_stats()['rooms'][0]
    assert not lobby['started'] and len(lobby['players'])==1 and lobby['id']!=host['code']
    guest=call('join',side='JP',code=host['code'])
    sync(host)
    sync(guest)
    clock.return_value+=1.02
    packet=dict(action='sync',protocol=LAN.PROTOCOL,live=True,code=host['code'],token=host['token'],
                after=10,seq=1,commands=[host_order],samples=[[1,71]])

    def during_tick(delay):
        assert not LAN.LOCK.locked()
        assert sync(guest,10,commands=[guest_order],samples=[[1,71]])['commands']==[]
        clock.return_value+=delay

    with patch.object(LAN.time,'sleep',side_effect=during_tick):
        result=LAN.exchange(packet)
    assert result['verified']==1 and result['tick']==11 and 29 <= result['waitMs'] <= 31
    assert 'rules' not in result and 'sides' not in result and 'theme' not in result
    assert result['commands']==sync(guest,10)['commands']==[[11,0,host_order],[11,1,guest_order]]
    assert LAN.handle(packet)['commands']==result['commands']
    print('Live orders reached both peers on tick 11 in one request, relay wait',result['waitMs'],'ms')

    with tempfile.TemporaryDirectory() as directory:
        path=Path(directory)/'stats.json'
        LAN.write_stats(path)
        snapshot=json.loads(path.read_text())
        assert snapshot==dict(release=LAN.RELEASE,protocol=LAN.PROTOCOL,rooms=[dict(
            id=lobby['id'],mode='coop',theme='grass',difficulty='hard',started=True,seconds=1,players=[
                dict(seat=0,faction='US',connected=True,idleSeconds=0),
                dict(seat=1,faction='JP',connected=True,idleSeconds=0)])])
        if os.name=='posix':
            assert path.stat().st_mode & 0o777 == 0o640
        clock.return_value+=6
        sync(host,11)
        LAN.write_stats(path)
        assert json.loads(path.read_text())['rooms'][0]['players'][1]['connected'] is False
        assert list(Path(directory).iterdir())==[path]
        clock.return_value+=LAN.GRACE
        assert not LAN.room_stats()['rooms']
        host=call('create',theme='desert',side='CN')
        guest=call('join',side='AX',code=host['code'])
        call('leave',code=host['code'],token=guest['token'])
        assert not LAN.room_stats()['rooms']
    print('Passed: private room statistics, atomic replacement, stale and closed room filtering')
