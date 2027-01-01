"""Exercise the hosted path over a loopback TLS terminator's upstream HTTP connection."""
import json
import sys
import threading
from http.client import HTTPConnection
from pathlib import Path

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import LAN

origin=LAN.public_origin('https://play.example.test/')
for address in ['http://play.example.test','https://user@play.example.test','https://play.example.test/sub','']:
    try:
        LAN.public_origin(address)
    except ValueError:
        continue
    raise AssertionError('Invalid origin accepted')

with LAN.GameServer(('127.0.0.1',0),origin) as server:
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        def request(path='/',status=200,data=None,source=origin,method='GET'):
            conn=HTTPConnection('127.0.0.1',server.server_port,timeout=4)
            try:
                if data is None:
                    conn.request(method,path)
                else:
                    conn.request('POST',path,json.dumps({'protocol':LAN.PROTOCOL,**data}),
                                 {'Origin':source,'Content-Type':'application/json'})
                response=conn.getresponse()
                assert response.status==status,(path,response.status)
                result=response.read()
                if response.getheader('Content-Type')=='application/json' and result:
                    return json.loads(result)
                return result
            finally:
                conn.close()

        assert request('/healthz')==dict(status='ok',protocol=LAN.PROTOCOL,release=LAN.RELEASE)
        assert b'Play' in request()
        for route in ('/RTS/regions/grass.jpg','/RTS/regions/desert.jpg','/RTS/regions/snow.jpg',
                      '/RTS/interface.css','/RTS/unit-batch.js','/RTS/running-gear.js','/GLB/US-02.glb','/vendor/three-r180.js'):
            request(route,method='HEAD')
        request('/LAN.py',404)
        request('/vendor/offline.js',404)
        lobby=dict(action='create',side='CN',theme='grass',rules=dict(mode='coop',enemy='AX',difficulty='easy'))
        assert 'Game version changed' in request('/lan',data={**lobby,'protocol':LAN.PROTOCOL-1})['error']
        request('/lan',403,lobby,source='https://other.example.test')
        request('/lan',403,lobby,source='http://127.0.0.1:'+str(server.server_port))
        assert 'error' in request('/lan',data={**lobby,'rules':dict(mode='bad')})
        assert 'error' in request('/lan',data={**lobby,'rules':dict(difficulty='bad')})
        assert 'error' in request('/lan',data={**lobby,'rules':dict(enemy='bad')})
        host=request('/lan',data=lobby)
        guest=request('/lan',data=dict(action='join',side='JP',code=host['code']))
        for seat in [host,guest]:
            sync=request('/lan',data=dict(action='sync',code=host['code'],token=seat['token'],after=0,seq=1,commands=[],ready=True))
            assert sync['rules']['mode']=='coop' and sync['sides']==['CN','JP']
        print('Passed hosted origin handling, loopback proxy, release health, game files and co-op sync')
    finally:
        server.shutdown()
        thread.join()
