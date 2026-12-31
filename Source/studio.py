"""Open an exported Blender unit and create a Cycles studio scene and photograph."""
import bpy, sys, math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent.parent
dest = root/'Studio'
dest.mkdir(exist_ok=True)

def patina(mat):
    if not mat.use_nodes or mat.name in ('glass','glow','gold','mint','red','shield'):
        return
    graph = mat.node_tree
    shader = graph.nodes.get('Principled BSDF')
    color = shader.inputs['Base Color']
    if not color.is_linked:
        return
    paint = color.links[0].from_socket
    shader.location = (1000,300)
    graph.nodes.get('Material Output').location = (1350,300)
    def node(kind,x,y):
        item = graph.nodes.new('ShaderNode'+kind)
        item.location = (x,y)
        return item
    def feed(target,value):
        if isinstance(value,bpy.types.NodeSocket):
            graph.links.new(value,target)
        else:
            target.default_value=value
    pos=node('TexCoord',-1420,-210)
    def noise(y,scale):
        tex=node('TexNoise',-1080,y)
        feed(tex.inputs[0],pos.outputs['Object'])
        tex.inputs['Scale'].default_value=scale
        tex.inputs['Detail'].default_value=4
        tex.inputs['Roughness'].default_value=.72
        return tex.outputs[0]
    def ramp(x,y,value,a,b,lo,hi):
        item=node('MapRange',x,y)
        for socket,source in zip(item.inputs,[value,a,b,lo,hi]):
            feed(socket,source)
        return item.outputs[0]
    def blend(x,y,mode,factor,left,right):
        item=node('MixRGB',x,y)
        item.blend_type=mode
        for socket,value in zip(item.inputs,[factor,left,right]):
            feed(socket,value)
        return item.outputs[0]
    mottling=noise(-190,6)
    grit=noise(-580,164)
    uv=node('SeparateXYZ',-770,-965)
    feed(uv.inputs[0],pos.outputs['UV'])
    stain=ramp(-780,-180,mottling,.2,.8,.52,1.27)
    patinated=blend(-140,270,'MULTIPLY',1,paint,stain)
    mask=blend(-441,-535,'ADD',.53,grit,uv.outputs[0])
    edge=ramp(-141,-406,mask,.77,.96,0,.043 if mat.name in ('black','rubber','fabric','dark') else .91)
    worn=blend(109,302,'MIX',edge,patinated,(.385,.33,.265,1))
    feed(color,worn)
    rough=shader.inputs['Roughness'].default_value
    roughness=ramp(-145,-757,grit,.24,.75,min(rough+.19,1),max(rough-.15,.15))
    feed(shader.inputs['Roughness'],blend(430,-111,'MIX',edge,roughness,(.29,.29,.29,1)))
    metal=shader.inputs['Metallic'].default_value
    feed(shader.inputs['Metallic'],blend(430,120,'MIX',edge,(metal,metal,metal,1),(.85,.85,.85,1)))
    bump=node('Bump',605,-446)
    feed(bump.inputs['Height'],grit)
    bump.inputs['Strength'].default_value=.32
    bump.inputs['Distance'].default_value=.0028
    feed(shader.inputs['Normal'],bump.outputs[0])

def shoot(uid):
    bpy.ops.wm.open_mainfile(filepath=str(root/'Blender'/(uid+'.blend')))
    scene=bpy.context.scene
    for mat in list(bpy.data.materials):
        patina(mat)
    points=[obj.matrix_world @ v.co for obj in scene.objects if obj.type=='MESH' for v in obj.data.vertices]
    low,high=[Vector([func(pt[i] for pt in points) for i in range(3)]) for func in (min,max)]
    span=max(high-low)
    target=(high+low)*.5
    bpy.ops.mesh.primitive_plane_add(size=span*500,location=(0,0,low.z-.001))
    floor=bpy.context.object
    ceramic=bpy.data.materials.new('Seamless grey paper')
    ceramic.use_nodes=True
    floor_shader=ceramic.node_tree.nodes.get('Principled BSDF')
    floor_shader.inputs['Base Color'].default_value=(.41,.396,.375,1)
    floor_shader.inputs['Roughness'].default_value=.75
    floor.data.materials.append(ceramic)
    scene.world=bpy.data.worlds.new('Light tent')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.32,.37,.45,1)
    def softbox(name,direction,width,height,power,tint):
        lamp=bpy.data.lights.new(name,'AREA')
        lamp.shape='RECTANGLE'
        lamp.size=span*width
        lamp.size_y=span*height
        lamp.energy=power*span**2
        lamp.color=tint
        obj=bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(obj)
        obj.location=target+span*Vector(direction)
        obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
    softbox('Soft key',(-.68,-.31,1.14),.85,.68,31,(1,.87,.74))
    softbox('Edge strip',(.56,.72,.71),1.2,.23,23,(.78,.88,1))
    softbox('Front card',(-1.18,.41,.28),.46,.8,7,(1,.96,.91))
    softbox('Cool fill',(.3,-1.19,.48),.84,.73,10,(.79,.89,1))
    camera=bpy.data.cameras.new('Product')
    view=bpy.data.objects.new('Camera',camera)
    scene.collection.objects.link(view)
    scene.camera=view
    camera.lens=70
    direction=Vector((-.83,-1,.39 if uid[-2:] not in ('07','08','09','10','11') else .64)).normalized()
    if '-I' in uid:
        direction=Vector((-1,.52,.17)).normalized()
    view.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    inverse=view.rotation_euler.to_matrix().transposed()
    projection=[inverse @ (pt-target) for pt in points]
    distance=max(max(abs(pt.x),abs(pt.y)*1.6)*camera.lens/18*1.15+pt.z for pt in projection)
    view.location=target+distance*direction
    for step in range(2):
        projected=[inverse @ (pt-view.location) for pt in points]
        for axis in range(2):
            values=[-pt[axis]/pt.z for pt in projected]
            view.location+=inverse.transposed().col[axis]*((min(values)+max(values))*distance*.5)
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=5
    prefs=bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX','CUDA','HIP','METAL'):
        try:
            prefs.compute_device_type=backend
            prefs.refresh_devices()
            if any(dev.type==backend for dev in prefs.devices):
                for dev in prefs.devices:dev.use=dev.type==backend
                scene.cycles.device='GPU'
                break
        except (TypeError,RuntimeError):
            continue
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.render.resolution_x=1760
    scene.render.resolution_y=1100
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath='//'+uid+'.png'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/(uid+'.blend')),compress=True,relative_remap=False)
    bpy.ops.render.render(write_still=True)

for model_id in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['US-01']):
    shoot(model_id)

