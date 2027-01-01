"""Derive independently cacheable script fragments from the two large asset tables."""
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile


def pack(root):
    output = root/'delivery'
    if output.exists():
        return
    with tempfile.TemporaryDirectory(dir=root) as directory:
        target = Path(directory)
        index = {}
        for name, variable in [('RTS/scans.js','fieldScans'), ('RTS/foley.js','RIFT_FOLEY')]:
            source = (root/name).read_text(encoding='utf8')
            head = re.match(r'window\.'+variable+r'\s*=\s*', source)
            if not head:
                raise ValueError('Expected the asset table '+name)
            data, end = json.JSONDecoder().raw_decode(source[head.end():])
            tail = source[head.end()+end:].strip()
            if tail.startswith(';'):
                tail = tail[1:].strip()
            if tail:
                extra = re.fullmatch(r'Object\.assign\(window\.'+variable+r',\s*(\{.*\})\s*\);?',tail,re.S)
                if not extra:
                    raise ValueError('Unexpected code following '+name)
                data.update(json.loads(extra[1]))
            script = 'window.'+variable+'={};\n'
            index[name] = {}

            def emit(text):
                binary = text.encode()
                digest = hashlib.sha256(binary).hexdigest()
                asset = variable+'-'+str(len(index[name]))+'.js'
                (target/asset).write_bytes(binary)
                (target/(asset+'.gz')).write_bytes(gzip.compress(binary, compresslevel=4, mtime=0))
                index[name]['delivery/'+asset] = digest

            for key, value in data.items():
                field = 'window.'+variable+'['+json.dumps(key)+']'
                if isinstance(value, list):
                    script += field+'=[];\n'
                    entries = [(field+'['+str(item)+']', part) for item,part in enumerate(value)]
                else:
                    entries = [(field,value)]
                for address, content in entries:
                    line = address+'='+json.dumps(content)+';\n'
                    if len(script)+len(line)>2100000 and len(script)>500000:
                        emit(script)
                        script = ''
                    script += line
            if script:
                emit(script)
        (target/'index.json').write_text(json.dumps(index))
        target.chmod(0o755)
        target.rename(output)


if __name__ == '__main__':
    pack(Path(sys.argv[1]))
