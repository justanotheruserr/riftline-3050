"""Open an exported Blender unit and create a Cycles studio scene and photograph."""
import bpy, sys, math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent.parent
dest = root/'Studio'
dest.mkdir(exist_ok=True)

def patina(mat,alien=False,scale=1.):
    lens=alien and mat.name in ('glass','glow')
    if not mat.use_nodes or not lens and mat.name in ('glass','glow','gold','mint','red','shield'):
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
    def noise(y,scale,vector=None,detail=4):
        tex=node('TexNoise',-1080,y)
        feed(tex.inputs[0],pos.outputs['Object'] if vector is None else vector)
        tex.inputs['Scale'].default_value=scale
        tex.inputs['Detail'].default_value=detail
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
    if alien:
        def math_node(x,y,mode,left,right):
            item=node('Math',x,y)
            item.operation=mode
            feed(item.inputs[0],left)
            feed(item.inputs[1],right)
            return item.outputs[0]
        def stretch(y,factors):
            item=node('VectorMath',-1270,y)
            item.operation='MULTIPLY'
            feed(item.inputs[0],pos.outputs['Object'])
            feed(item.inputs[1],factors)
            return item.outputs[0]
        if lens:
            optics=node('TexVoronoi',-1059,-68)
            optics.inputs['Scale'].default_value=49*scale
            optics.inputs['Randomness'].default_value=.037
            feed(optics.inputs[0],pos.outputs['Object'])
            iris=ramp(-792,-120,optics.outputs[0],.27,.596,1.,.094)
            angle=node('Fresnel',-831,-471)
            angle.inputs['IOR'].default_value=1.49
            facing=ramp(-528,-397,angle.outputs[0],.042,.334,1.,.087)
            cores=math_node(-232,-168,'MULTIPLY',iris,facing)
            glass=blend(-52,163,'MULTIPLY',1,paint,(.12,.22,.252,1))
            feed(color,blend(194,144,'MIX',cores,(.008,.019,.028,1),glass))
            power=1.25 if mat.name=='glow' else .035
            feed(shader.inputs['Emission Strength'],math_node(179,-175,'MULTIPLY',cores,power))
            shader.inputs['Coat Weight'].default_value=.61
            shader.inputs['Coat Roughness'].default_value=.13
            return
        soft=mat.name in ('black','rubber','fabric','dark')
        uv=node('SeparateXYZ',-1080,198)
        feed(uv.inputs[0],pos.outputs['UV'])
        tarnish=noise(-136,3.83*scale,detail=5)
        stroke=noise(-510,83*scale,stretch(-463,(.086,1.22,1.7)),2)
        grain=noise(-966,143*scale,detail=2)
        chips=noise(-1343,36*scale,detail=3)
        variance=ramp(-795,312,tarnish,.257,.742,.42,1.27)
        pits=ramp(-793,-690,grain,.612,.722,0,1)
        brushed=ramp(-789,-342,stroke,.32,.684,.72,1.15)
        marks=ramp(-795,-1112,chips,.316,.735,.18,.881)
        lifted=math_node(-543,-891,'MULTIPLY',uv.outputs[0],.48)
        wear=math_node(-357,-985,'ADD',marks,lifted)
        scoring=math_node(-408,-516,'MULTIPLY',pits,.19)
        eroded=math_node(-173,-620,'ADD',wear,scoring)
        mask=ramp(33,-588,eroded,.848,1.051,0,.067 if soft else .965)
        cavity=ramp(-548,431,uv.outputs[1],.31,.91,.44,1.)
        base=blend(-440,210,'MULTIPLY',1,paint,variance)
        finish=blend(-228,215,'MULTIPLY',1,base,brushed)
        shade=blend(-16,324,'MULTIPLY',1,finish,cavity)
        pit_tone=blend(187,404,'MULTIPLY',pits,shade,(.35,.355,.361,1))
        worn=blend(420,413,'MIX',mask,pit_tone,(.385,.373,.337,1))
        incision=None
        if mat.name in ('body','light','signal','shade') and scale==1.:
            coords=node('SeparateXYZ',-1156,768)
            feed(coords.inputs[0],pos.outputs['Object'])
            lateral=math_node(-929,949,'ABSOLUTE',coords.outputs[1],0)
            curve=math_node(-729,919,'MULTIPLY',lateral,.31)
            rake=math_node(-935,692,'MULTIPLY',coords.outputs[2],.185)
            folded=math_node(-494,872,'ADD',curve,rake)
            span=math_node(-254,923,'ADD',coords.outputs[0],folded)
            phase=math_node(-5,883,'MULTIPLY',span,1.193 if mat.name=='signal' else .802)
            channels=math_node(171,864,'PINGPONG',phase,.5)
            groove=ramp(358,903,channels,.0013,.0085,.839,0.)
            rim=ramp(369,699,channels,.016,.029,1.,0.)
            paint=blend(606,804,'MULTIPLY',groove,worn,(.13,.104,.09,1))
            feed(color,paint)
            depth=math_node(605,1017,'MULTIPLY',rim,.132)
            incision=math_node(841,1017,'ADD',depth,groove)
        else:feed(color,worn)
        rough=shader.inputs['Roughness'].default_value
        micro=ramp(-137,-981,stroke,.23,.745,.097,-.072)
        macro=ramp(-92,-1202,tarnish,.244,.759,min(rough+.28,.96),max(.19,rough-.161))
        roughness=math_node(162,-947,'ADD',macro,micro)
        feed(shader.inputs['Roughness'],blend(538,-154,'MIX',mask,roughness,(.279,.279,.279,1)))
        metal=shader.inputs['Metallic'].default_value
        oxidation=ramp(185,-1151,tarnish,.334,.682,metal*.62,metal)
        feed(shader.inputs['Metallic'],blend(540,95,'MIX',mask,oxidation,(.91,.91,.91,1)))
        cut=math_node(155,-1429,'MULTIPLY',mask,.41)
        scoured=math_node(362,-1386,'SUBTRACT',chips,cut)
        coarse=node('Bump',553,-882)
        feed(coarse.inputs['Height'],scoured)
        coarse.inputs['Strength'].default_value=.48
        coarse.inputs['Distance'].default_value=.008/scale
        etch=math_node(117,-332,'SUBTRACT',stroke,scoring)
        fine=node('Bump',758,-424)
        feed(fine.inputs['Height'],etch)
        feed(fine.inputs['Normal'],coarse.outputs['Normal'])
        fine.inputs['Strength'].default_value=.44
        fine.inputs['Distance'].default_value=.0029/scale
        if incision is not None:
            seam=node('Bump',973,-839)
            seam.invert=True
            feed(seam.inputs['Height'],incision)
            feed(seam.inputs['Normal'],fine.outputs['Normal'])
            seam.inputs['Strength'].default_value=.55
            seam.inputs['Distance'].default_value=.0061
            feed(shader.inputs['Normal'],seam.outputs[0])
        else:feed(shader.inputs['Normal'],fine.outputs[0])
        if not soft:
            shader.inputs['Coat Weight'].default_value=.086 if mat.name=='body' else .04
            shader.inputs['Coat Roughness'].default_value=.264
        return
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
    alien=uid.startswith('AX-')
    for mat in list(bpy.data.materials):
        patina(mat,alien,2.5 if '-I' in uid else 1.)
    points=[obj.matrix_world @ v.co for obj in scene.objects if obj.type=='MESH' for v in obj.data.vertices]
    low,high=[Vector([func(pt[i] for pt in points) for i in range(3)]) for func in (min,max)]
    span=max(high-low)
    target=(high+low)*.5
    bpy.ops.mesh.primitive_plane_add(size=span*500,location=(0,0,low.z-.001))
    floor=bpy.context.object
    ceramic=bpy.data.materials.new('Basalt' if alien else 'Seamless grey paper')
    ceramic.use_nodes=True
    floor_shader=ceramic.node_tree.nodes.get('Principled BSDF')
    floor_shader.inputs['Base Color'].default_value=(.41,.396,.375,1)
    floor_shader.inputs['Roughness'].default_value=.75
    if alien:
        nodes=ceramic.node_tree.nodes
        link=ceramic.node_tree.links.new
        coord=nodes.new('ShaderNodeTexCoord')
        rock=nodes.new('ShaderNodeTexNoise')
        rock.inputs['Scale'].default_value=91/span
        rock.inputs['Detail'].default_value=7
        link(coord.outputs['Object'],rock.inputs['Vector'])
        grit=nodes.new('ShaderNodeTexNoise')
        grit.inputs['Scale'].default_value=338/span
        grit.inputs['Detail'].default_value=4
        link(coord.outputs['Object'],grit.inputs['Vector'])
        stain=nodes.new('ShaderNodeValToRGB')
        stain.color_ramp.elements[0].color=(.022,.025,.028,1.)
        stain.color_ramp.elements[1].color=(.125,.134,.147,1.)
        link(rock.outputs['Fac'],stain.inputs[0])
        link(stain.outputs[0],floor_shader.inputs['Base Color'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.55
        bump.inputs['Distance'].default_value=.0016*span
        link(grit.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs[0],floor_shader.inputs['Normal'])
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
    if alien:
        scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.31
        softbox('Raking key',(-1.19,-.24,.837),.46,.29,24,(1,.862,.705))
        softbox('Strip',(.36,.92,.663),1.21,.135,22,(.759,.846,1.))
        softbox('Reflection card',(.912,-.577,.89),.759,.426,8,(.92,.953,1.))
        softbox('Bounce',(-.36,-1.03,.383),.79,.656,4.8,(.821,.871,.975))
    else:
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

