"""Inset armor panels and bake contact shading to a portable vertex color layer."""
import bmesh,bpy,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def panels(bm,used,uid):
    bm.normal_update()
    if uid.startswith('AX'):
        for face in bm.faces:
            if len(face.verts)>=9:
                face.smooth=False
                for edge in face.edges:edge.smooth=False
        for edge in bm.edges:
            if edge.is_manifold and edge.calc_face_angle(0.)>1.15:
                edge.smooth=False
        return
    sz=.06 if '-I' in uid else .29
    selected=[]
    for face in bm.faces:
        if used[face.material_index] not in ('body','shade','light','accent','metal'):continue
        if len(face.verts)>8 or face.smooth or face.calc_area()<sz or face.normal.z<-.5:continue
        if not all(v.is_convex for v in face.loops):continue
        if min(edge.calc_length() for edge in face.edges)<.09:continue
        if max(abs((v.co-face.verts[0].co).dot(face.normal)) for v in face.verts)>.008:continue
        selected.append(face)
    if selected:
        thick=.009 if sz<.1 else .023
        panels=bm.faces.layers.int.get('finish_bevel')
        for factor,depth in ((1,-.45),(.65,.72)):
            rim=bmesh.ops.inset_individual(bm,faces=selected,thickness=thick*factor,depth=thick*depth,use_even_offset=True)
            for face in rim['faces']:face[panels]=-1
    bm.normal_update()

def chamfers(bm,layer):
    """Keep the large flat faces clean. Only actual chamfers receive exposed edges."""
    ridge=bm.verts.layers.float.new('finish_ridge')
    for edge in bm.edges:
        if not edge.is_manifold or not all(face.smooth for face in edge.link_faces):continue
        curve=min(.82,max(0.,edge.calc_face_angle_signed(0.)-.28)*.79)
        if curve:
            for vertex in edge.verts:vertex[ridge]=max(vertex[ridge],curve)
    for face in bm.faces:
        if face[layer]!=1:continue
        angles=[edge.calc_face_angle_signed(0.) for edge in face.edges]
        convex=max(angles)
        face[layer]=max(1,min(101,1+round(122*convex)))
        face.smooth=True

def shade_chamfers(mesh,mask):
    dominant=[None]*len(mesh.vertices)
    areas=[0.]*len(mesh.vertices)
    for face in mesh.polygons:
        if mask[face.index]>0:continue
        area=face.area
        for index in face.vertices:
            if areas[index]<area:
                areas[index]=area
                dominant[index]=face.normal.copy()
    normals=[(0.,0.,0.)]*len(mesh.loops)
    for face in mesh.polygons:
        if mask[face.index]<=0:continue
        normal=face.normal
        for loop in face.loop_indices:
            index=mesh.loops[loop].vertex_index
            adjacent=dominant[index]
            if adjacent is None:adjacent=mesh.vertices[index].normal
            if normal.dot(adjacent)>.12:
                normals[loop]=normal.lerp(adjacent,.77).normalized()
            else:normals[loop]=normal.copy()
    mesh.normals_split_custom_set(normals)

def bake(groups,uid):
    alien=uid.startswith('AX-')
    vertices=[];polys=[]
    for obj in groups.values():
        offset=len(vertices)
        vertices.extend([v.co+obj.location for v in obj.data.vertices])
        polys.extend([tuple(offset+i for i in f.vertices) for f in obj.data.polygons])
    bvh=BVHTree.FromPolygons(vertices,polys)
    reach=.24 if '-I' in uid else .84 if uid[0]=='B' else .48
    bias=reach*.013
    dirs=[Vector((math.cos(i*2.4)*math.sqrt(1-z*z),math.sin(i*2.4)*math.sqrt(1-z*z),z)) for i in range(24) for z in [(i+.5)/12-1]]
    for obj in groups.values():
        mesh=obj.data
        tag=mesh.attributes['finish_bevel']
        mask=[value.value for value in tag.data]
        mesh.attributes.remove(tag)
        tag=mesh.attributes['finish_ridge']
        curves=[value.value for value in tag.data]
        mesh.attributes.remove(tag)
        shade_chamfers(mesh,mask)
        uv=mesh.uv_layers.new(name='Weathering')
        col=mesh.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='CORNER')
        mesh.color_attributes.active_color=col
        occlusion=[]
        finish=[]
        for v in mesh.vertices:
            n=v.normal
            pt=obj.location+v.co+n*bias
            if alien:
                x,y,z=pt
                scale=2.3 if '-I' in uid else 1.
                oxide=math.sin(2.87*scale*x+math.sin(scale*(y*7.4+z*11.3)))
                grain=math.sin(scale*(x*9.4-y*17.2+z*36.6))
                dingy=min(1.,max(0.,1.-z*scale/.81))
                finish.append((.919+.043*oxide+.02*grain,.14*dingy*dingy))
            total=0.
            weights=0.
            for d in dirs:
                weight=n.dot(d)
                if weight<.04:continue
                weights+=weight
                hit=bvh.ray_cast(pt,d,reach)[3]
                if hit is not None:total+=weight*(1-hit/reach)**1.35
            occlusion.append(min(1.,1.18*total/max(.01,weights)))
        colors=[]
        weather=[]
        for face in mesh.polygons:
            mat=mesh.materials[face.material_index].name
            gloss=mat in ('glass','glow','shield','mint','red','gold')
            bevel=mask[face.index]
            ridge=max(0,bevel-1)*.01
            seam=bevel<0
            tone=.87 if face.use_smooth else .87+.022*math.sin(face.index*1.75)
            for i in face.vertices:
                cavity=occlusion[i]
                if seam:cavity=.54+.46*cavity
                edge=max(ridge,curves[i])*(1-cavity)
                # Blender's glTF exporter flips V.
                weather.extend((edge,1.-cavity))
                value=min(1.,tone+.17*edge)*(1.-.76*cavity)
                if gloss:colors.extend((1.,1.,1.,1.))
                elif alien:
                    temper,dust=finish[i]
                    value=min(1.,temper+.2*edge)*(1.-.88*cavity)
                    colors.extend((value*(1.-.13*cavity),value*(1.-.08*cavity-.29*dust),
                                   value*(1.-dust),1.))
                else:colors.extend((value*(1.-.055*cavity),value*(1.-.024*cavity),value,1.))
        uv.uv.foreach_set('vector',weather)
        col.data.foreach_set('color',colors)
        mesh.update()

