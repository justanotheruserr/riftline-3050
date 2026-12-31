"""Geometry for the 3050 collection. Nose -X, port -Y, up Z. Angles in radians."""
from math import *
from mathutils import Vector, Euler
from collections import defaultdict
import bpy, bmesh

paints = {
 'US': 'c3ad8a e5d4ac 877664 2c60b8 68dcff 183b5c',
 'RU': '576171 89919d 373c47 f27426 ffa435 714223',
 'CN': '335a51 618273 223a36 e63c34 ffe8ad 172327',
 'JP': 'eae8e3 fffdf7 a0a3ab d92b39 42f7fa 153143',
 'AX': '514e62 9a9da6 313443 6c5d89 98dcaf 1c4048'}
alien_signal={
 '01':'C69B50','02':'48A7A4','03':'C96D3A','04':'B34561',
 '05A':'C58943','05B':'8DA855','05C':'AF588E','05D':'457DA9','05F':'409977','06':'B5ADA0',
 '07':'91A95E','08':'BB813C','09':'4E97B3','10':'BC584A','11':'B6A580',
 'I1':'C69B50','I2':'C96D3A','I3':'4E97B3','I4':'AF588E','I5':'409977','I6':'42DDC2'}
alien=False
def reset(faction):
    global buckets, pivots, markers, palette, alien
    alien=faction=='AX'
    buckets=defaultdict(list)
    pivots={'Body':(0,0,0)}
    markers={}
    palette=dict(zip(('body','light','shade','accent','glow','glass'),paints[faction].split()))
    palette.update(dark='252935', black='10141c', rubber='1a1d23', metal='697783', silver='bfccd1', white='f9f9f6',red='ff362c',mint='53ffc2', gold='ffad31', shield='22b6f1')
    if alien:palette.update(dark='24262f',black='12151b',metal='777982',rubber='27282e',silver='bac1c5')
    group('Body')

def group(name='Body',pivot=(0,0,0)):
    global current
    current=name
    pivots.setdefault(name,pivot)
def marker(name,xyz):
    markers[name]=(current,xyz)
def color(code):
    code=code.lstrip('#')
    return [((int(code[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1]
def material(key):
    mat=bpy.data.materials.new(key)
    rgba=color(palette.get(key,key))
    mat.diffuse_color=rgba
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=rgba
    patina=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    patina.layer_name='Patina'
    patina.location=(-690,280)
    paint=mat.node_tree.nodes.new('ShaderNodeMix')
    paint.location=(-440,280)
    paint.label='Pigment and surface wear'
    paint.data_type='RGBA'
    paint.blend_type='MULTIPLY'
    paint.inputs[0].default_value=1.
    paint.inputs[6].default_value=rgba
    mat.node_tree.links.new(patina.outputs['Color'],paint.inputs[7])
    mat.node_tree.links.new(paint.outputs[2],shader.inputs['Base Color'])
    roughness,metallic={
        'glass':(.14,.19),'shield':(.16,.03),'silver':(.28,.91),
        'metal':(.41,.78),'dark':(.53,.47),'black':(.62,.16),
        'rubber':(.84,0.),'fabric':(.91,0.),'body':(.54,.19),'shade':(.59,.29),
        'light':(.47,.21),'accent':(.49,.18),'white':(.48,.11),
        'safety':(.53,.11),'glow':(.21,.03),'signal':(.36,.16)
    }.get(key,(.61,.09))
    if alien:
        roughness,metallic={
            'body':(.405,.63),'light':(.355,.75),'shade':(.52,.49),'accent':(.385,.57),
            'metal':(.31,.85),'dark':(.495,.6),'black':(.67,.25),'signal':(.455,.46),
            'glow':(.17,.17),'glass':(.12,.37),'rubber':(.76,.04)
        }.get(key,(roughness,metallic))
    mat.roughness=shader.inputs['Roughness'].default_value=roughness
    mat.metallic=shader.inputs['Metallic'].default_value=metallic
    if key in ('glow','mint','red','shield','gold','glass','signal'):
        shader.inputs['Emission Color'].default_value=rgba
        shader.inputs['Emission Strength'].default_value={'glass':.055,'shield':.47,'glow':1.55,'signal':.25}.get(key,1.1)
        if alien:shader.inputs['Emission Strength'].default_value={'glass':.013,'signal':0.,'glow':.65}.get(key,.48)
    if key=='shield':
        shader.inputs['Alpha'].default_value=.39
        mat.diffuse_color=rgba[:3]+[.39]
        mat.surface_render_method='BLENDED'
    return mat

def mesh(name,verts,faces,mat='body',bevel=0,smooth=False):
    buckets[current].append((name,list(verts),list(faces),mat,bevel,smooth))

def transform(verts,pos,rot):
    rotation=Euler(rot).to_matrix() if isinstance(rot,(list,tuple)) else rot
    return [rotation@Vector(p)+Vector(pos) for p in verts]

def loft(name,sections,mat='body',bevel=0,smooth=False):
    """List of matching polygon loops in 3D, with caps."""
    n=len(sections[0])
    if alien and n>=10 and bevel>0 and not smooth:
        # Roll just the ends on curved shells. Beveling every longitudinal
        # edge breaks the normal field into flat strips along the whole hull.
        def rolled_lip(end,neighbor):
            center=sum((Vector(p) for p in end),Vector())/n
            radius=min((Vector(p)-center).length for p in end)
            shrink=min(.21,bevel/max(.0001,radius))
            inset=[Vector(p).lerp(center,shrink) for p in end]
            lip=[Vector(a).lerp(Vector(b),min(.2,bevel/max(.0001,(Vector(b)-Vector(a)).length)))
                 for a,b in zip(end,neighbor)]
            return [inset,lip]
        sections=(rolled_lip(sections[0],sections[1])+sections[1:-1]+
                  rolled_lip(sections[-1],sections[-2])[::-1])
        bevel=0
        smooth=True
    faces=[tuple(reversed(range(n))),tuple(range(n*(len(sections)-1),n*len(sections)))]
    for j in range(len(sections)-1):
        for i in range(n):
            a=j*n+i
            b=j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    mesh(name,[pt for sec in sections for pt in sec],faces,mat,bevel,smooth)

def box(name,pos,size,mat='body',bevel=.02,rot=(0,0,0)):
    a,b,c=[v*.5 for v in size]
    loft(name,[transform([(-a,-b,z),(a,-b,z),(a,b,z),(-a,b,z)],pos,rot) for z in (-c,c)],mat,min(bevel,.64*min(a,b,c)))
def hull(name,sections,mat='body',bevel=.02,cut=.22):
    """Longitudinal octagons, each (x, half-width, bottom Z, top Z[, center Y])."""
    rings=[]
    for x,w,b,t,*yc in sections:
        y=yc[0] if yc else 0
        r=w*cut
        h=(t-b)*cut
        rings.append([(x,y+v,z) for v,z in ((-w+r,b),(w-r,b),(w,b+h),(w,t-h),(w-r,t),(-w+r,t),(-w,t-h),(-w,b+h))])
    loft(name,rings,mat,bevel)
def plan(name,xy,z0,z1,mat='body',bevel=.015):
    loft(name,[[(x,y,z) for x,y in xy] for z in (z0,z1)],mat,bevel)
def side(name,xz,y0,y1,mat='body',bevel=.015):
    loft(name,[[(x,y,z) for x,z in xz] for y in (y0,y1)],mat,bevel)
def beam(name,a,b,width,height,mat='dark',bevel=.01):
    d=Vector(b)-Vector(a)
    box(name,(Vector(a)+Vector(b))/2,(d.length,width,height),mat,bevel,d.to_track_quat('X','Z').to_matrix())
def rod(name,a,b,r,mat='metal',n=12,r2=None,bevel=0):
    matrix=(Vector(b)-Vector(a)).to_track_quat('Z','Y').to_matrix()
    loft(name,[transform([(cos(i*tau/n)*rad,sin(i*tau/n)*rad,0) for i in range(n)],pos,matrix) for pos,rad in [(a,r),(b,r if r2 is None else r2)]],mat,bevel)
def cyl(name,pos,r,length,mat='metal',axis='Z',n=16,bevel=.01):
    delta=Vector({'X':(1,0,0),'Y':(0,1,0),'Z':(0,0,1)}[axis])*length/2
    rod(name,Vector(pos)-delta,Vector(pos)+delta,r,mat,n,None,min(bevel,r*.25,length*.25))
def ball(name,pos,radii,mat='body',rot=(0,0,0),n=16,rings=8):
    a,b,c=radii
    vs=[(0,0,-c)]
    fs=[]
    for j in range(1,rings):
        phi=pi*(j/rings-.5)
        for i in range(n):
            u=tau*i/n
            vs.append((a*cos(u)*cos(phi),b*sin(u)*cos(phi),c*sin(phi)))
            v=1+(j-1)*n+i
            w=1+(j-1)*n+(i+1)%n
            fs.append((0,w,v) if j==1 else (v-n,w-n,w,v))
            if j==rings-1:fs.append((v,w,1+n*(rings-1)))
    vs.append((0,0,c))
    mesh(name,transform(vs,pos,rot),fs,mat,0,True)
def ring(name,pos,r,tube,mat='metal',axis='Z',n=24,m=8):
    verts=[]
    faces=[]
    for i in range(n):
        u=tau*i/n
        for j in range(m):
            v=tau*j/m
            a=r+tube*cos(v)
            verts.append((a*cos(u),a*sin(u),tube*sin(v)))
            k=(i+1)%n
            l=(j+1)%m
            faces.append((i*m+j,k*m+j,k*m+l,i*m+l))
    mesh(name,transform(verts,pos,{'X':(0,pi/2,0),'Y':(pi/2,0,0),'Z':(0,0,0)}[axis]),faces,mat,0,True)

