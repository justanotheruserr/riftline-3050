"""Package Three.js r180 and inline GLB data so the viewer also opens directly from disk."""
from pathlib import Path
import base64, json, sys
root=Path(__file__).resolve().parent.parent
vendor=root/'vendor'
if len(sys.argv)>1:
    three=Path(sys.argv[1])
    files=['build/three.core.js','build/three.module.js','examples/jsm/utils/BufferGeometryUtils.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/controls/OrbitControls.js','examples/jsm/environments/RoomEnvironment.js']
    data={Path(fn).stem:(three/fn).read_text(encoding='utf8') for fn in files}
    (vendor/'three-r180.js').write_text('window.libraries='+json.dumps(data)+';',encoding='utf8')
    (vendor/'LICENSE.txt').write_bytes((three/'LICENSE').read_bytes())
with (vendor/'offline.js').open('w',encoding='ascii') as handle:
    handle.write('window.cacheGLB={};\n')
    for path in sorted((root/'GLB').glob('*.glb')):
        handle.write("cacheGLB['"+path.stem+"']='"+base64.b64encode(path.read_bytes()).decode()+"';\n")

