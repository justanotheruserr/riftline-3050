"""Two-player command relay for trusted friends. Python 3.9+."""
import argparse
import json
import mimetypes
import os
import re
import secrets
import shutil
import signal
import socket
import tempfile
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(os.environ.get('RIFTLINE_ROOT') or Path(__file__).resolve().parent).resolve()
FILES = {'Play.html', 'index.html', 'viewer.js', 'roster.js', 'vendor/three-r180.js', 'vendor/LICENSE.txt'}
for folder, extensions in [('RTS', {'.js', '.css'}), ('RTS/regions', {'.jpg'}), ('GLB', {'.glb'}), ('Views', {'.png'}), ('Blender', {'.blend'}), ('Studio', {'.png'})]:
    for asset in (ROOT / folder).glob('*'):
        if asset.suffix in extensions and asset.is_file() and asset.resolve().parent == ROOT / folder:
            FILES.add(asset.relative_to(ROOT).as_posix())

ROOMS = {}
LOCK = threading.Lock()
ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
SIDES = {'US','RU','CN','JP','AX'}
PROTOCOL = 16
RELEASE = '1.0.12'
TICK_RATE = 20
MAX_BODY = 24576
MAX_PENDING = 524288
GRACE = 24
LOADING_GRACE = 120
LOBBY_GRACE = 15
FORMATIONS = ('grid','line','column','wedge','screen')
STANCES = ('auto','hold','passive','aggressive','returnFire')
REGIONS = {
    'heartland':'grass', 'divide':'snow', 'delta':'grass', 'isles':'grass',
    'city':'grass', 'works':'desert', 'frost':'snow', 'caldera':'desert',
    'oasis':'desert', 'canopy':'grass', 'coast':'grass', 'continent':'grass'
}


def within(value, low, high):
    return type(value) in (int, float) and low <= value <= high


def competitive_map(spec, theme):
    if spec is None:
        return None
    if (type(spec) is not dict or 'custom' in spec or spec.get('sandbox') is not False
            or spec.get('edits') != [] or spec.get('triggers') != []):
        raise ValueError('Map edits, events, custom economies and sandbox maps are for solo play.')
    layout = spec.get('layout')
    season = spec.get('season')
    if (type(spec.get('version')) is not int or spec['version'] != 1
            or not isinstance(layout, str) or REGIONS.get(layout) != theme
            or type(spec.get('seed')) is not int or not 1 <= spec['seed'] <= 2147483647
            or type(spec.get('scale')) is not int or spec['scale'] not in (4, 7, 10)
            or type(spec.get('sites')) is not int or spec['sites'] not in (3, 5)
            or not all(within(spec.get(key), .5, 1.5) for key in ('roughness','density','water','resources'))
            or spec.get('day') not in ('day','dusk','cycle')
            or season not in ('native','winter','wet')
            or season != 'native' and layout not in ('heartland','delta','canopy')
            or type(spec.get('intensity')) not in (int,float) or spec['intensity'] not in (.5,1,1.5)
            or spec.get('volatility') not in ('fixed','seeded')):
        raise ValueError('Map settings are invalid. Choose another region in Map Studio.')
    return {key:spec[key] for key in (
        'version','layout','seed','scale','sites','roughness','density','water','resources',
        'day','season','intensity','volatility','sandbox','edits','triggers')}


def validate_ids(ids):
    if (not isinstance(ids, list) or not 1 <= len(ids) <= 128
            or not all(type(i) is int and 0 < i <= 2147483647 for i in ids)
            or len(set(ids)) != len(ids)):
        raise ValueError('Invalid group')


def validate_point(point, scale=7):
    if (type(point) is not dict or not within(point.get('x'), -80*scale, 80*scale)
            or not within(point.get('z'), -54*scale, 54*scale)
            or type(point.get('advance', False)) is not bool
            or type(point.get('target', 0)) is not int or not 0 <= point.get('target', 0) <= 2147483647):
        raise ValueError('Invalid waypoint')


def validate_style(group):
    if (group.get('formation', 'grid') not in FORMATIONS or group.get('stance', 'auto') not in STANCES):
        raise ValueError('Invalid formation or stance')


def validate_operation(cmd, scale, sites):
    action = cmd.get('action')
    if action in ('cancel', 'launch') or (action == 'plan' and cmd.get('id') is not None):
        if type(cmd.get('id')) is not int or not 0 < cmd['id'] <= 2147483647:
            raise ValueError('Invalid plan number')
    if action in ('cancel', 'launch'):
        return
    if action in ('set', 'append'):
        validate_ids(cmd.get('ids'))
        if action == 'set':
            validate_style(cmd)
        else:
            validate_point(cmd.get('point'), scale)
    elif action == 'plan':
        groups = cmd.get('groups')
        relay = cmd.get('relay')
        if (not isinstance(groups,list) or not 1 <= len(groups) <= 4
                or not within(cmd.get('delay',0), 0, 300)
                or relay is not None and (type(relay) is not int or not -1 <= relay < sites)):
            raise ValueError('Invalid plan')
        count = 0
        for group in groups:
            if not isinstance(group,dict) or not isinstance(group.get('points'),list) or not 1 <= len(group['points']) <= 16:
                raise ValueError('Invalid route')
            validate_ids(group.get('ids'))
            validate_style(group)
            count += len(group['ids'])
            for point in group['points']:
                validate_point(point, scale)
        if count > 128:
            raise ValueError('Group too large')
    elif action == 'layout':
        validate_point(cmd, scale)
        if not isinstance(cmd.get('items'),list) or not 1 <= len(cmd['items']) <= 12:
            raise ValueError('Invalid layout')
        for item in cmd['items']:
            if (not isinstance(item,dict) or item.get('code') not in ['B'+str(i) for i in range(2,16)]
                    or not within(item.get('x'),-160*scale,160*scale) or not within(item.get('z'),-108*scale,108*scale)):
                raise ValueError('Invalid structure')
    else:
        raise ValueError('Unknown operation')


def validate(cmd, scale=7, sites=5):
    if type(cmd) is not dict or cmd.get('op') not in ['buy','cancel','build','order','rally','stop','strike','citadel','warp','direct','orders','doctrine']:
        raise ValueError('Unknown order')
    if cmd['op'] == 'orders':
        return validate_operation(cmd, scale, sites)
    if cmd['op'] == 'direct':
        validate_ids(cmd.get('ids'))
        if set(cmd) != {'op','ids','input'} or len(cmd['ids']) != 1:
            raise ValueError('Invalid pilot')
        controls = cmd['input']
        if controls is None:
            return
        if (type(controls) is not dict or set(controls) != {'x','z','heading','pitch','target','fire'}
                or not within(controls['x'],-1,1) or not within(controls['z'],-1,1)
                or not within(controls['heading'],-3.142,3.142) or not within(controls['pitch'],-1.571,1.571)
                or type(controls['fire']) is not bool or (controls['target'] is not None
                and (type(controls['target']) is not int or not 1 <= controls['target'] <= 2147483647))):
            raise ValueError('Invalid pilot input')
        return
    if 'commander' in cmd and (cmd['op'] not in ('buy','cancel') or type(cmd['commander']) is not int or cmd['commander'] not in (0,1)):
        raise ValueError('Invalid commander')
    if cmd['op'] in ['buy','cancel','build','doctrine']:
        code = cmd.get('code')
        if not isinstance(code, str) or not code.replace('-', '').replace('_', '').isalnum() or len(code)>32:
            raise ValueError('Unknown unit')
        if cmd['op'] == 'cancel' and code.startswith('B'):
            if type(cmd.get('site')) is not int or not 1 <= cmd['site'] <= 2147483647:
                raise ValueError('Invalid queued site')
    if cmd['op'] in ['build','order','rally','strike','citadel','warp']:
        validate_point(cmd, scale)
    if cmd['op'] in ['order','rally','stop','warp']:
        validate_ids(cmd.get('ids'))


def compare_states(room, slot, samples, after):
    if not isinstance(samples, list) or len(samples) > 16:
        raise ValueError('Invalid snapshots')
    for pair in samples:
        if not isinstance(pair, list) or len(pair) != 2:
            raise ValueError('Invalid snapshot')
        tick, value = pair
        if (type(tick) is not int or tick < 0 or tick > after
                or (tick != 1 and tick % 100 != 0)
                or type(value) is not int or not 0 <= value <= 4294967295):
            raise ValueError('Invalid snapshot')
        if tick <= room['verified']:
            continue
        pending = room['samples'].setdefault(tick, [None, None])
        pending[slot] = value
        if None not in pending:
            if pending[0] != pending[1]:
                room['mismatch'] = tick
                return
            room['verified'] = tick
            del room['samples'][tick]
    if len(room['samples']) > 16:
        raise ValueError('Synchronization stalled')


def room_stats():
    rooms = []
    with LOCK:
        now = time.perf_counter()
        for room in ROOMS.values():
            started = room['start'] is not None
            grace = GRACE if started else LOADING_GRACE if len(room['sides']) == 2 and not room['lobby'] else LOBBY_GRACE
            if (room['left'] is not None or now - min(room['seen'][:len(room['sides'])]) > grace
                    or now - room['created'] > 14400):
                continue
            players = []
            for seat, faction in enumerate(room['sides']):
                idle = now - room['seen'][seat]
                players.append(dict(seat=seat, faction=faction, connected=idle < 5, idleSeconds=int(idle)))
            rooms.append(dict(id=room['id'], mode=room['rules']['mode'], theme=room['theme'],
                              difficulty=room['rules']['difficulty'], started=started,
                              seconds=int(now - room['created']), players=players))
    return dict(release=RELEASE, protocol=PROTOCOL, rooms=rooms)


def write_stats(path):
    snapshot = room_stats()
    output = tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False)
    try:
        with output as file:
            json.dump(snapshot, file, separators=(',', ':'))
            if os.name == 'posix':
                os.fchmod(file.fileno(), 0o640)
        os.replace(output.name, path)
    except OSError:
        Path(output.name).unlink(missing_ok=True)
        raise


def stats_feed(path, stop):
    warned = False
    while not stop.is_set():
        try:
            write_stats(path)
            warned = False
        except OSError as error:
            if not warned:
                print('Could not write match statistics:', error, flush=True)
            warned = True
        stop.wait(5)


def release_guest(room):
    room['sides'].pop()
    room['tokens'].pop()
    room['guestReady'] = False


def handle(data):
    # On older Python builds on Windows, monotonic() advances in 15.6 ms jumps.
    now = time.perf_counter()
    for code, room in list(ROOMS.items()):
        if (now-max(room['seen'])>LOADING_GRACE or now-room['created']>14400
                or room['lobby'] and now-room['seen'][0]>LOBBY_GRACE):
            del ROOMS[code]
        elif room['lobby'] and len(room['sides'])==2 and now-room['seen'][1]>LOBBY_GRACE:
            release_guest(room)
    if data.get('protocol') != PROTOCOL:
        raise ValueError('Game version changed. Refresh both windows.')
    action = data.get('action')
    if action in ('create','join') and data.get('side') not in SIDES:
        raise ValueError('Choose a faction')
    if action == 'create':
        if len(ROOMS)>=32:
            raise ValueError('No free rooms')
        if data.get('theme') not in ['grass','snow','desert']:
            raise ValueError('Choose a map')
        rules = data.get('rules', {})
        if (not isinstance(rules, dict) or rules.get('victory','hq') not in ('hq','control')
                or any(type(rules.get(key,True)) is not bool for key in ('weather','logistics'))):
            raise ValueError('Invalid match rules')
        atlas = competitive_map(rules.get('atlas'), data['theme'])
        mode = rules.get('mode','versus')
        difficulty = rules.get('difficulty','normal')
        enemy = rules.get('enemy','AX')
        if (mode not in ('coop','versus') or difficulty not in ('easy','normal','hard')
                or not isinstance(enemy,str) or enemy not in SIDES):
            raise ValueError('Invalid match rules')
        profile = rules.get('profile') if mode == 'coop' and difficulty == 'hard' else None
        rules = dict(victory=rules.get('victory','hq'), weather=rules.get('weather',False),
                     logistics=rules.get('logistics',False), mode=mode, difficulty=difficulty, enemy=enemy)
        if profile is not None:
            if (not isinstance(profile, list) or len(profile) != 7
                    or any(type(value) is not int or not 0 <= value <= 100 for value in profile)):
                raise ValueError('Invalid difficulty profile')
            rules['profile'] = profile
        while True:
            code = ''.join(secrets.choice(ALPHABET) for _ in range(6))
            if code not in ROOMS:
                break
        ROOMS[code]=room=dict(id=secrets.token_hex(12), created=now, seen=[now,now], start=None, left=None, sides=[data['side']], theme=data['theme'],
                              rules=rules, atlas=atlas, signatures=[None, None], ready=[False, False],
                              lobby=data.get('hostStarts') is True, guestId=0, guestReady=False,
                              verified=-1, samples={}, mismatch=None,
                              tokens=[secrets.token_urlsafe(24)], commands=[], pending=[], seq=[0,0], cursor=[0,0])
        return dict(code=code, token=room['tokens'][0])
    room=ROOMS.get(data.get('code'))
    if not room:
        raise ValueError('Room unavailable')
    if action == 'join':
        if len(room['sides']) != 1 or room['left'] is not None or now-room['seen'][0]>LOBBY_GRACE:
            raise ValueError('Room is full or closed')
        room['tokens'].append(secrets.token_urlsafe(24))
        room['sides'].append(data['side'])
        room['guestId']+=1
        room['seen'][1]=now
        return dict(token=room['tokens'][1])
    if data.get('token') not in room['tokens']:
        raise ValueError('Seat unavailable')
    slot=room['tokens'].index(data['token'])
    if action=='leave':
        if room['lobby']:
            if slot==0:
                del ROOMS[data['code']]
            else:
                release_guest(room)
            return {}
        if room['left'] is None:
            room['left']=slot
        if len(room['tokens'])==1:
            del ROOMS[data['code']]
        return {}
    if action!='sync':
        raise ValueError('Invalid request')
    if room['lobby']:
        room['seen'][slot]=now
        if slot==1:
            room['guestReady']=True
        launch=data.get('startGuest')
        if (slot==0 and room['guestReady'] and type(launch) is int and launch==room['guestId']):
            room['lobby']=False
        else:
            return dict(waiting=True,sides=list(room['sides']),rules=room['rules'],theme=room['theme'],
                        region=room['atlas']['layout'] if room['atlas'] else None,
                        guestId=room['guestId'] if room['guestReady'] else None)
    if len(room['sides']) < 2:
        room['seen'][slot]=now
        return dict(waiting=True)
    grace = LOADING_GRACE if room['start'] is None else GRACE
    if room['left'] is None and now-min(room['seen'])>grace:
        room['left']=room['seen'].index(min(room['seen']))
    room['seen'][slot]=now
    atlas=room['atlas']
    setup = dict(sides=room['sides'],theme=room['theme'],rules=room['rules'],left=room['left'])
    if atlas and not room['ready'][slot]:
        setup['rules']=dict(room['rules'],atlas=atlas)
    if data.get('ready') is True:
        if atlas and not room['ready'][slot]:
            signature=data.get('signature')
            if not isinstance(signature,str) or not re.fullmatch(r'A1-[a-f0-9]{8}',signature):
                raise ValueError('Map verification failed. Refresh both windows.')
            room['signatures'][slot]=signature
        room['ready'][slot]=True
    if room['start'] is None:
        if atlas and all(room['ready']) and room['signatures'][0] != room['signatures'][1]:
            return dict(error='Map signatures differ. Refresh both windows and create a new room.')
        if not all(room['ready']) or room['left'] is not None:
            return dict(**setup,loading=True,tick=0,commands=[],verified=-1)
        room['start']=now+0.5
    tick=max(0,int((now-room['start'])*TICK_RATE))
    after=data.get('after')
    if type(after) is not int or not room['cursor'][slot]<=after<=tick:
        raise ValueError('Sync failed')
    compare_states(room,slot,data.get('samples',[]),after)
    if room['mismatch'] is not None:
        return dict(error='Match stopped. Simulations diverged at tick '+str(room['mismatch'])+'.')
    commands=data.get('commands',[])
    if not isinstance(commands,list) or len(commands)>16 or type(data['seq']) is not int:
        raise ValueError('Invalid orders')
    if commands and data['seq']>room['seq'][slot]:
        if data['seq'] != room['seq'][slot]+1:
            raise ValueError('Order sequence interrupted')
        scale, sites = (atlas['scale'], atlas['sites']) if atlas else (7, 5)
        for cmd in commands:
            validate(cmd, scale, sites)
        size=len(json.dumps(commands, separators=(',',':'), allow_nan=False))
        if size+sum(length for _,length in room['pending']) > MAX_PENDING:
            raise ValueError('Synchronization stalled')
        room['pending'].append((tick+1,size))
        room['seq'][slot]=data['seq']
        room['commands'].extend([tick+1,slot,cmd] for cmd in commands)
    room['cursor'][slot]=after
    floor=min(room['cursor'])
    room['commands']=[entry for entry in room['commands'] if entry[0]>floor]
    room['pending']=[entry for entry in room['pending'] if entry[0]>floor]
    # The remaining co-op player switches to solo after this response.
    # Include both commanders' queued orders for the next simulation step.
    if room['left']==1-slot and room['rules']['mode']=='coop':
        tick+=1
    if data.get('live') is True:
        setup = dict(left=room['left'], nextMs=max(.1, round(((tick+1)/TICK_RATE-(now-room['start']))*1000, 1)))
    return dict(**setup,tick=tick,verified=room['verified'],
                commands=[entry for entry in room['commands'] if after<entry[0]<=tick])


def exchange(data):
    with LOCK:
        reply = handle(data)
    # A new order belongs to the next tick. Return that closed tick on this
    # trip, also covering polls arriving just before their next boundary.
    delay = reply.get('nextMs', 0)
    if (0 < delay <= 1000 / TICK_RATE and reply['left'] is None
            and (data.get('commands') or data['after'] == reply['tick'])):
        start = time.perf_counter()
        time.sleep((delay + .1) / 1000)
        with LOCK:
            reply = handle(dict(data, commands=[], samples=[]))
        reply['waitMs'] = round((time.perf_counter() - start) * 1000, 1)
    return reply


def public_origin(value):
    parsed = urlsplit(value)
    if (parsed.scheme != 'https' or not parsed.hostname or parsed.username is not None
            or parsed.path not in ('','/') or parsed.query or parsed.fragment
            or parsed.port == 0 or not re.fullmatch(r'[A-Za-z0-9.:-]+|\[[A-Fa-f0-9:]+\](?::\d+)?', parsed.netloc)):
        raise ValueError('Set RIFTLINE_ORIGIN to the public HTTPS origin of the game.')
    host = parsed.hostname.lower()
    if ':' in host:
        host = '[' + host + ']'
    return 'https://' + host + (':' + str(parsed.port) if parsed.port and parsed.port != 443 else '')


class GameServer(ThreadingHTTPServer):
    request_queue_size = 96

    def __init__(self, address, origin=None):
        self.origin = origin
        self.slots = threading.BoundedSemaphore(128)
        super().__init__(address, Relay)

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            self.slots.release()


class Relay(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    disable_nagle_algorithm=True
    timeout=12

    def log_message(self,*args):
        pass

    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
        super().end_headers()

    def reply(self,result):
        payload=json.dumps(result,separators=(',',':'),allow_nan=False).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(payload)))
        self.end_headers()
        if self.command!='HEAD':
            self.wfile.write(payload)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        route=self.path.partition('?')[0].strip('/') or 'Play.html'
        if route=='healthz':
            self.reply(dict(status='ok',protocol=PROTOCOL,release=RELEASE))
            return
        if route=='favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        if route not in FILES or not (ROOT / route).is_file():
            self.send_error(404)
            return
        asset=ROOT / route
        self.send_response(200)
        mime={'.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary'}
        self.send_header('Content-Type',mime.get(asset.suffix) or mimetypes.guess_type(route)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(asset.stat().st_size))
        self.send_header('Cache-Control','no-store' if route.endswith(('.html','.css')) or route.startswith('RTS/') else 'private, max-age=120')
        self.end_headers()
        if self.command!='HEAD':
            with asset.open('rb') as source:
                shutil.copyfileobj(source,self.wfile,262144)

    def do_POST(self):
        expected=getattr(self.server,'origin',None) or 'http://'+self.headers.get('Host','')
        if (self.path!='/lan' or self.headers.get_all('Origin')!=[expected]
                or self.headers.get_content_type()!='application/json'
                or self.headers.get('Transfer-Encoding') is not None
                or len(self.headers.get_all('Content-Length',[]))!=1):
            self.send_error(403)
            return
        try:
            raw_size=self.headers['Content-Length']
            size=int(raw_size) if re.fullmatch(r'[0-9]{1,6}',raw_size) else 0
            if not 0<size<=MAX_BODY:
                self.close_connection=True
                raise ValueError('Invalid order size')
            data=json.loads(self.rfile.read(size))
            result=exchange(data)
        except (AttributeError,TypeError,KeyError,json.JSONDecodeError,UnicodeError,RecursionError):
            result=dict(error='Invalid request')
        except ValueError as error:
            result=dict(error=str(error))
        self.reply(result)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--lan',action='store_true')
    mode.add_argument('--local',action='store_true')
    parser.add_argument('--hosted',action='store_true',help='Require the HTTPS origin configured in RIFTLINE_ORIGIN behind a TLS proxy')
    parser.add_argument('--port',type=int)
    options=parser.parse_args()
    origin=None
    if options.hosted or (options.local and os.getenv('RIFTLINE_ORIGIN')):
        try:
            origin=public_origin(os.getenv('RIFTLINE_ORIGIN') or os.getenv('RENDER_EXTERNAL_URL',''))
        except ValueError as exc:
            parser.error(str(exc))
    if options.port is None:
        try:
            options.port=int(os.getenv('PORT','3050')) if options.hosted else 3050
        except ValueError:
            parser.error('PORT must be a number.')
    if not 0 <= options.port <= 65535:
        parser.error('Choose a port from 0 to 65535.')
    if not all((ROOT / path).is_file() for path in ('Play.html','RTS/game.js','vendor/three-r180.js','GLB/US-01.glb')):
        parser.error('Game files are missing. Check RIFTLINE_ROOT.')
    prompt=not (options.lan or options.local or options.hosted)
    lan=options.lan
    if prompt:
        print('RIFTLINE 3050  /  Multiplayer\n')
        print('LAN shares the game and model gallery with devices on your local network.')
        lan=input('Type LAN to host on a trusted network, or press Enter for this computer only. ').strip().upper()=='LAN'
    address='0.0.0.0' if lan or options.hosted and not options.local else '127.0.0.1'
    try:
        server=GameServer((address,options.port),origin)
    except OSError as exc:
        print('Unable to open the game server.',exc)
        if prompt:
            input('Press Enter to close.')
        raise SystemExit(1)
    with server:
        port=server.server_port
        url=f'http://127.0.0.1:{port}/'
        if origin:
            print('Serving',origin,'behind a TLS proxy on port',port)
        else:
            print('Open on this computer:',url)
        if lan and not origin:
            for ip in sorted(set(socket.gethostbyname_ex(socket.gethostname())[2])):
                if not ip.startswith('127.'):
                    print('Open on the second computer:',f'http://{ip}:{port}/')
        print('Choose Multiplayer in the browser. Keep this window open. Ctrl+C stops the server.',flush=True)
        if prompt:
            webbrowser.open(url)
        feed = None
        if os.getenv('RIFTLINE_STATS'):
            path = Path(os.environ['RIFTLINE_STATS'])
            stop = threading.Event()
            feed = threading.Thread(target=stats_feed, args=(path, stop), daemon=True)
            feed.start()
            if os.name == 'posix':
                signal.signal(signal.SIGTERM, signal.default_int_handler)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if feed:
                stop.set()
                feed.join(timeout=1)

if __name__=='__main__':
    main()

