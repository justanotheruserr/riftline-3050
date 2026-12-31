"""Run in Blender background mode. Optional arguments after -- are unit IDs."""
import bpy,bmesh,sys,json,time
from pathlib import Path
from mathutils import Vector
source=Path(__file__).resolve().parent
out=source.parent
sys.path.insert(0,str(source))
import forms as f
import finish

def assemble(unit):
    prefix=unit['id']
    if prefix.startswith('AX-'):
        f.palette['signal']=f.alien_signal.get(prefix[3:],f.palette['light'])
    scene=bpy.context.scene
    scene.name=prefix+' '+unit['name']
    root=bpy.data.objects.new(prefix,None)
    root.empty_display_size=.25
    scene.collection.objects.link(root)
    mats={}
    groups={}
    for name,parts in f.buckets.items():
        bm=bmesh.new()
        used=[]
        bevel_layer=bm.faces.layers.int.new('finish_bevel')
        for label,vs,fs,key,bevel,smooth in parts:
            if key not in mats:mats[key]=f.material(key)
            if key not in used:used.append(key)
            idx=used.index(key)
            vertices=[bm.verts.new(Vector(p)-Vector(f.pivots[name])) for p in vs]
            faces=[bm.faces.new([vertices[i] for i in face]) for face in fs]
            for face in faces:
                face.material_index=idx
                face.smooth=smooth
            if bevel>0:
                edges=list({edge for face in faces for edge in face.edges})
                bmesh.ops.recalc_face_normals(bm,faces=faces)
                bm.normal_update()
                result=bmesh.ops.bevel(bm,geom=vertices+edges,offset=bevel,segments=1,affect='EDGES',clamp_overlap=True,material=idx)
                for face in result['faces']:
                    face[bevel_layer]=1
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        finish.panels(bm,used,prefix)
        finish.chamfers(bm,bevel_layer)
        data=bpy.data.meshes.new(name)
        for key in used:data.materials.append(mats[key])
        bm.to_mesh(data)
        bm.free()
        data.validate()
        data.update()
        obj=bpy.data.objects.new(name,data)
        scene.collection.objects.link(obj)
        obj.location=f.pivots[name]
        obj.parent=root
        groups[name]=obj
    for label,(name,xyz) in f.markers.items():
        anchor=bpy.data.objects.new(label,None)
        scene.collection.objects.link(anchor)
        anchor.parent=groups[name]
        anchor.empty_display_type='SPHERE'
        anchor.empty_display_size=.05
        anchor.location=Vector(xyz)-Vector(f.pivots[name])
    bpy.context.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_overlays=False
                space.shading.type='MATERIAL'
                space.shading.use_scene_world=False
                space.shading.use_scene_lights=False
                space.region_3d.view_location=(0,0,1)
                space.region_3d.view_distance=10
                space.region_3d.view_rotation=Vector((7,8,-5)).to_track_quat('-Z','Y')
                space.region_3d.view_perspective='ORTHO'
    finish.bake(groups,prefix)
    return groups

units=json.loads((out/'roster.js').read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for unit in units:
    uid=unit['id']
    faction,number=uid.split('-')
    if number=='11':continue
    kind='jeeps' if number.startswith('05') else ('air' if int(number)>6 else 'ground')
    if args and uid not in args and kind not in args:continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    f.reset(faction)
    __import__(kind).build(faction,number)
    groups=assemble(unit)
    if kind=='air':assert any(label.startswith('Fire_') for label in f.markers),uid
    print('UNIT',uid,sum(len(o.data.polygons) for o in groups.values()),list(groups),flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Blender'/(uid+'.blend')),compress=True,copy=True)
    bpy.ops.export_scene.gltf(filepath=str(out/'GLB'/(uid+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)

