"""Aircraft of the 3050 collection. All coordinates in local game space."""
from forms import *
import forms as forms

both=(-1,1)

def skin(label,sections,mat='body',edge=.018,cut=.3):
    profile=[(-.57,0),(.57,0),(.82,.072),(.965,.225),(1,.49),(.972,.727),(.805,.908),(.5,.982),(0,1.012),(-.5,.982),(-.805,.908),(-.972,.727),(-1,.49),(-.965,.225),(-.82,.072)]
    rings=[]
    for x,w,b,t,*offset in curve(sections,3):
        y=offset[0] if offset else 0
        rings.append([(x,y+w*dy,b+(t-b)*dz) for dy,dz in profile])
    loft(label,rings,mat,0,True)
    if label in ('Keel','Monocoque','Nacelle','Pod','Turbine','Sponson','Shell','Frame','Hull','Spine'):
        indices=range(2,len(rings)-1,3)
        for i in indices:
            if min(sections[0][1],sections[-1][1])<.08 and i==2:continue
            anchor=rings[i]
            x,w,b,t,*offset=curve(sections,3)[i]
            y=offset[0] if offset else 0
            r=.0068 if label in ('Shell','Frame','Hull') else .0105
            scale=1+r/max(.075,w)*.36
            mid=(b+t)*.5
            loops=[]
            for dx,scl in [(-r,scale),(r,scale),(r,.98),(-r,.98)]:
                loops.append([(xx+dx,y+(yy-y)*scl,mid+(zz-mid)*scl) for xx,yy,zz in anchor])
            count=len(anchor)
            faces=[]
            for j in range(4):
                for k in range(count):
                    a=j*count
                    c=((j+1)%4)*count
                    l=(k+1)%count
                    faces.append((a+k,a+l,c+l,c+k))
            mesh('Expansion joint',[pt for loop in loops for pt in loop],faces,'343941',0,False)
            if label not in ('Shell','Frame','Hull'):
                for k in (4,6,8,10,12):
                    xx,yy,zz=anchor[k]
                    normal=Vector((0,yy-y,zz-mid)).normalized()
                    center=Vector((xx+.042,yy,zz))
                    rod('Flush stud',center-normal*.027,center+normal*.014,.0125,'metal',6)

def glazing(cab,helicopter=False):
    profile=[(-1,0),(1,0),(.994,.34),(.901,.645),(.701,.839),(.462,.953),(0,1),(-.462,.953),(-.701,.839),(-.901,.645),(-.994,.34)]
    def pane(row,offset,dy,dz):
        x,w,b,t=row
        return x,w*dy+offset*dy,b+(t-b)*dz+offset*dz
    rows=curve(cab,4)
    loft('Glazing',[[pane(row,0,dy,dz) for dy,dz in profile] for row in rows],'glass',0,True)
    for sign in both:
        for dy,dz,r,mat in [(.997,.284,.029,'dark'),(.994,.359,.009,'metal'),(.701,.839,.007,'456070')]:
            spline([(*pane(row,.008,dy*sign,dz),r,r) for row in cab],mat,6,4)
    for i,row in enumerate(cab[1:-1]):
        if not helicopter and i!=1:continue
        points=[pane(row,.011,dy,dz) for dy,dz in profile[1:]+profile[:1]]
        for a,b in zip(points,points[1:]):
            beam('Canopy rib',a,b,.042,.036,'dark',.005)
    if helicopter:
        spline([(*pane(row,.011,0,1),.024,.019) for row in cab],'metal',7,4)

def side_cowl(x,y,z,len_x,h,sign):
    p=lambda u,v:(x+u*len_x,y,z+v*h)
    outline=[(-.43,-.47),(-.53,.17),(-.28,.5),(.31,.5),(.49,.26),(.42,-.35),(.27,-.47)]
    for a,b in zip(outline,outline[1:]+outline[:1]):
        beam('Fairing joint',p(*a),p(*b),.021,.019,'shade',.002)
    for i in range(5):
        u=.085+i*.06
        beam('Slotted vent',p(u,.244),p(u-.104,-.226),.025,.028,'dark',.004)
    for i in range(2):
        box('Legend',(x-len_x*.226,y+.005*sign,z-h*(.105+i*.109)),(.19*len_x,.013,.017),'silver',.002)

def build(code,number):
    global faction
    faction=code
    if code!='AX':
        forms.palette['glass']={'US':'162734','RU':'182633','CN':'101d21','JP':'132837'}[code]
    if number=='07':drone()
    elif number=='08':heli()
    elif faction=='AX':alienjet(number=='10')
    else:jet(number=='10')
    if code=='AX':bio_finish(number)
    elif number=='07':drone_finish()

def hatch(x,y,z,w,d,key='shade',angle=0):
    rot=(0,angle,0)
    box('Panel frame',(x,y,z),(w,d,.038),key,.012,rot)
    box('Panel inset',(x,y,z+.018),(w*.876,d*.801,.033),'body',.006,rot)
    box('Release',(x+w*.228,y,z+.041-sin(angle)*w*.228),(w*.169,d*.167,.019),'dark',.003,rot)

def gills(x,y,z,w,d,n,theta=0):
    box('Grille',(x,y,z),(w,d,.044),'dark',.009,(0,theta,0))
    for i in range(n):
        dx=w*(i+.5-n*.5)/n
        box('Gills',(x+dx,y,z+.024-sin(theta)*dx),(w*.454/n,d*.893,.025),'metal',.004,(0,theta-.218,0))

def wing_finish(stations,s,strike):
    def sample(q,u,raise_z=.012):
        i=min(3,int(q))
        t=q-i
        y,a,b,z,h=[v+(w-v)*t for v,w in zip(stations[i],stations[i+1])]
        rise=min(6.7*u,.67+(u-.1)*.33/.19,1-(u-.29)*.23/.39,.77-(u-.68)*.65/.32)
        return (a+u*(b-a),s*y,z+h*rise+raise_z)
    for i in [1,2,3]:
        for u,key in [(.102,'shade'),(.71,'metal'),(.825,'shade')]:
            beam('Panel joint',sample(i,u),sample(i+1,u),.021,.018,key,.004)
        if i!=3:beam('Seam',sample(i+.875,.697),sample(i+.875,.918),.023,.018,'dark',.003)
    for j in range(3):
        q=2.139+.127*j
        beam('Stencils',sample(q,.572,.024),sample(q+.041,.647,.024),.042,.019,'white' if faction!='JP' else 'shade',.003)
    if faction=='US':
        for i in [1,2,3]:
            u=.194+(i-1)*.044
            beam('Pinstripe',sample(i,u-.022,.018),sample(i+1,u+.022,.018),.055,.021,'light',.004)
        center=sample(2.27,.333,.039)
        star(*center,.185)
    if faction=='JP':
        beam('Flap',sample(1.3,.784),sample(2.2,.784),.115,.02,'dark',.006)
    if faction=='CN':
        beam('Wing band',sample(1.43,.611),sample(2.437,.611),.12,.027,'accent',.006)
    if faction=='RU':
        beam('Shoulder trim',sample(2.02,.104),sample(3.9,.104),.055,.028,'accent',.004)

def jet_details(strike,width,v,tail):
    angle=atan(.08*v/1.93)
    z=1+.598*v
    hatch(-.077,0,z+.011,.799,.51,'shade',angle)
    for s in both:
        beam('Keel ridge',(-1.096,s*width*.619,1+.65*v),(.836,s*width*.619,1+.57*v),.052,.046,'light',.008)
        beam('Fascia',(-3.791,s*width*.458,1.011),(-2.415,s*width*.855,1.141),.076,.08,'accent',.008)
        beam('Position light',(-3.46,s*width*.607,1.053),(-3.166,s*width*.693,1.083),.037,.036,'glow',.005)
    if tail>2:
        slope=atan(.19*v/(tail-.87))
        gills(1.593,0,1+.509*v,.638,.529,6,slope)
        hatch(2.539,0,1+.454*v,.66,.459,'accent',slope)
    else:
        gills(1.088,0,1+.528*v,.341,.396,3,.235)

def drone_finish():
    for sign in both:
        if faction in ('US','RU'):
            offset=.335 if faction=='US' else .242
            top=1.324 if faction=='US' else 1.514
            rudder(sign,.498,1.274,offset,top-.174,.438,.179,.336)
            skin('Thruster fairing',[(.613,.059,.841,1.098,sign*offset),(1.096,.132,.862,1.127,sign*offset),(1.43,.107,.905,1.08,sign*offset)],'shade')
            cyl('Aft glow',(1.437,sign*offset,.996),.061,.033,'glow','X',12)
        if faction=='CN':
            foil(sign,[(.88,.538,1.273,.98,.082),(1.342,1.06,1.397,.96,.047),(1.457,1.281,1.431,1.234,.017)],'body')
            cyl('Tip light',(1.348,sign*1.459,1.221),.027,.123,'glow','X',8)
            ring('Flight ring',(.356,sign*.666,1.017),.223,.033,'metal','Z',20,6)
            cyl('Recess',(.356,sign*.666,1.017),.214,.045,'dark','Z',20)
            ring('Emitter',(.356,sign*.666,1.043),.123,.017,'glow','Z',16,5)
        if faction=='JP':
            rudder(sign,.836,1.166,.381,1.049,.307,.077,.214)
            beam('Stabilizer',(.786,sign*.257,1.073),(1.02,sign*.45,1.106),.14,.109,'shade')
            for i in range(3):
                beam('Hatch',(.159+i*.123,.32*sign,1.034),(.417+i*.112,.523*sign,1.057),.029,.041,'metal',.003)
    if faction=='US':
        for sign in both:
            side_cowl(-.179,sign*.704,1.082,.705,.298,sign)
            beam('Runner',(-.512,sign*.531,.56),(.428,sign*.531,.56),.068,.052,'metal')
            for k in both:beam('Runner mount',(.337*k,sign*.531,.56),(.314*k,sign*.388,.88),.067,.04,'shade')
    if faction=='US':
        hatch(.316,0,1.462,.372,.29,'dark',.119)
        for s in both:
            gills(.641,s*.287,1.393,.321,.184,4,.172)
            beam('Pinstripe',(-1.08,s*.185,1.351),(-.22,s*.185,1.515),.036,.031,'light',.003)
            beam('Shoulder',(-.86,s*.437,1.361),(-.202,s*.523,1.501),.052,.035,'shade',.005)
            star(-.33,s*.345,1.504,.109)
    if faction=='RU':
        for s in both:
            for j in range(2):
                beam('Diagonal marker',(-.779+j*.183,s*.175,1.658),(-.598+j*.183,s*.35,1.648),.069,.024,'silver',.004)
            box('Heat shield',(.526,s*.468,1.061),(.622,.068,.411),'shade',.015,(0,0,-s*.212))
            for j in range(5):box('Gills',(.34+.089*j,s*(.54-.021*j),1.097),(.045,.051,.223),'dark',.007,(0,-.29,0))
        hatch(.078,0,1.648,.326,.221,'dark')
        box('Aft block',(1.457,0,1.074),(.071,.335,.248),'shade')
        for j in range(3):box('Aft vent',(1.501,0,1.004+.069*j),(.027,.248,.026),'black',.005)
    if faction=='JP':
        gills(.088,0,1.321,.448,.19,4)
        for s in both:
            beam('Chevron',(-.596,s*.217,1.179),(.186,s*.527,1.136),.028,.022,'shade',.003)
            beam('Rib',(.204,s*.99,1.107),(.647,s*1.31,1.144),.032,.029,'metal',.004)
            box('Aft light',(1.37,s*.108,1.026),(.041,.084,.036),'glow',.005)
    if faction=='CN':
        hatch(-.694,0,1.45,.337,.371,'shade',.017)
        for s in both:
            beam('Trim',(-.337,s*.276,1.443),(.217,s*.316,1.318),.047,.036,'metal',.008)
            box('Band',(-.176,s*.933,1.045),(.08,.256,.248),'shade',.029)

def iris_mount(x,y,z,r):
    for offset,width,depth,key in [(-.21,1.07,.52,'dark'),(.052,.945,.10,'metal'),
                                   (.104,.833,.065,'black'),(.146,.698,.035,'glass')]:
        cyl('Lens seat',(x,y,z+offset*r),width*r,depth*r,key,'Z',20,.023*r)
    ring('Aperture bezel',(x,y,z+.193*r),r*.612,r*.063,'light','Z',20,6)
    ball('Receiver',(x,y,z+.19*r),(.52*r,.52*r,.212*r),'glow',n=20,rings=8)
    for j in range(6):
        a=tau*j/6
        cyl('Dog',(x+r*.88*cos(a),y+r*.88*sin(a),z+.108*r),.048*r,.054*r,'black','Z',6,0)

def conduit(a,b,r):
    start,end=Vector(a),Vector(b)
    rod('Coupling',start,end,r*.72,'metal',8)
    for lo,hi,rad,key in [(0,.243,1.23,'dark'),(.243,.315,1.08,'light'),
                          (.699,.78,1.12,'black'),(.78,1,1.29,'shade')]:
        rod('Seal',start.lerp(end,lo),start.lerp(end,hi),r*rad,key,10)

def bio_finish(number):
    if number=='07':
        # A dorsal eye and open loop read as one circular scout at field scale.
        ring('Orbital rim',(.286,0,1.06),1.018,.171,'body','Z',48,10)
        ring('Inlaid rim',(.286,0,1.188),1.05,.074,'signal','Z',48,8)
        ball('Crown socket',(-.419,0,1.735),(.521,.469,.204),'dark',n=24,rings=10)
        cyl('Dorsal rim',(-.419,0,1.83),.399,.102,'signal','Z',24)
        ring('Washer',(-.419,0,1.875),.344,.018,'light','Z',24,6)
        iris_mount(-.419,0,1.91,.265)
        ring('Fore seal',(-1.137,0,1),.357,.062,'black','X',24,6)
        ring('Fore retainer',(-1.158,0,1),.351,.037,'metal','X',24,6)
        ring('Fore iris',(-1.212,0,1),.223,.021,'dark','X',24,6)
        ring('Rim joint',(.286,0,1.154),1.155,.016,'black','Z',48,5)
        ring('Conductive edge',(.286,0,.949),.889,.024,'light','Z',48,5)
        for sign in both:
            conduit((.049,sign*.667,.92),(.277,sign*.199,.998),.064)
            for angle in (.31,.977,1.676):
                center=(.286+1.024*cos(angle),sign*1.024*sin(angle),1.063)
                for offset,tube,key in [(0,.038,'black'),(.039,.018,'metal')]:
                    loops=[]
                    for step in (-tube,tube):
                        rim=[(.18*cos(i*tau/16),offset+step,.164*sin(i*tau/16)) for i in range(16)]
                        loops.append(transform(rim,center,(0,0,sign*angle)))
                    loft('Shell clasp',loops,key,0,True)
            for k in range(3):
                a=.572+k*.107
                center=(.286+1.026*cos(a),sign*1.026*sin(a),1.255)
                box('Charge pad',center,(.118,.055,.026),'shade',.005,(0,0,sign*a))
            spline([(-.786,.528*sign,1.15,.14,.147),(-.427,.815*sign,1.135,.215,.212),
                    (.01,1.043*sign,1.056,.224,.193),(.627,1.063*sign,1.017,.11,.122),
                    (1.015,.838*sign,1.117,.014,.021)],'metal',12,4)
        return
    if number=='08':
        # A split, upturned tail leaves the tail rotor visible from above.
        for x,height,radius in [(2.053,1.496,.166),(2.798,1.519,.142),
                                (3.676,1.491,.172),(4.206,1.484,.195)]:
            ring('Boom seal',(x,0,height),radius,.038,'black','X',12,5)
            ring('Boom lock',(x+.056,0,height),radius,.024,'metal','X',12,5)
        cyl('Bearing',(0,0,2.485),.283,.178,'dark','Z',16)
        ring('Swash ring',(0,0,2.524),.31,.034,'metal','Z',16,6)
        for sign in both:
            for m in both:
                conduit((m*.458,sign*.326,2.044),(m*.187,sign*.169,2.517),.046)
                conduit((m*.48,sign*.876,1.139),(m*.54,sign*1.016,.37),.062)
            spline([(-1.154,sign*1.031,.523,.016,.014),(-.736,sign*1.023,.363,.099,.072),
                    (.551,sign*1.013,.345,.086,.061),(.847,sign*1.009,.44,.014,.011)],'metal',8,3)
            for j in range(3):
                x=-1.471+j*.715
                box('Gill bed',(x,sign*.964,2.113),(.399,.442,.132),'black',.034,(-sign*.33,0,0))
                for k in range(4):
                    box('Cooler vane',(x-.146+k*.095,sign*.964,2.172),(.036,.383,.054),'metal',.005,(-sign*.33,.38,0))
            spline([(1.928,0,1.469,.169,.132),(2.514,.464*sign,1.482,.24,.133),
                    (3.382,.974*sign,1.677,.296,.146),(4.624,1.117*sign,1.973,.017,.043)],'body',12,5)
            spline([(2.269,.24*sign,1.561,.036,.047),(2.694,.552*sign,1.601,.169,.072),
                    (3.407,.968*sign,1.789,.196,.081),(4.32,1.143*sign,1.934,.018,.023)],'signal',10,4)
        return
    strike=number=='10'
    for sign in both:
        offset=1.036 if strike else .589
        raked=1.58 if strike else 1.07
        spline([(1.094,offset*sign,1.648,.129,.183),(1.996,offset*sign,1.96,.219,.341),
                (2.879,raked*sign,2.298,.206,.332),(3.981,(raked+.216)*sign,2.774,.013,.023)],'body',12,5)
        spline([(1.787,offset*sign,2.178,.037,.045),(2.236,(offset+.152)*sign,2.358,.139,.121),
                (2.937,raked*sign,2.566,.162,.091),(3.961,(raked+.216)*sign,2.783,.008,.009)],'light',10,4)


def emitter(x,y,z,r):
    for s in both if y else [0]:
        c=s*y
        if faction=='AX':
            ball('Bud',(x+1.86*r,c,z),(1.42*r,r,r),'shade')
            ball('Pulse',(x+.6*r,c,z),(.6*r,.78*r,.78*r),'glow')
            ring('Iris',(x+.62*r,c,z),.76*r,.16*r,'light','X',16,5)
        else:
            hull('Pulse fairing',[(x+.26*r,.8*r,z-.65*r,z+.65*r,c),(x+2*r,1.1*r,z-r,z+r,c),(x+4*r,.76*r,z-.57*r,z+.46*r,c)],'dark',.07*r)
            for direction in both:
                beam('Emitter casing',(x+.5*r,c+direction*.77*r,z),(x+3*r,c+direction*.97*r,z),.35*r,.95*r,'body',.06*r)
            cyl('Lens mount',(x+.34*r,c,z),.85*r,.55*r,'metal','X',10)
            cyl('Pulse',(x+.07*r,c,z),.61*r,.14*r,'glow','X',10)
            box('Charge',(x+1.7*r,c,z+.89*r),(1.25*r,.28*r,.12*r),'glow',.02*r)
        marker('Fire_'+{-1:'L',1:'R',0:'C'}[s],(x-.01,c,z))

def foil(s,stations,mat='body',b=.015):
    loops=[]
    for y,a,e,z,h in stations:
        loops.append([(a+(e-a)*t,s*y,z+h*k) for t,k in [(0,0),(.10,.67),(.29,1),(.68,.77),(1,.12),(1,-.24),(.57,-.74),(.20,-.71)]])
    loft('Aerofoil',loops,mat,b)

def rudder(s,a,b,y,z,height,lean,sweep):
    def layer(u,v,mat):
        loops=[]
        for t in (u,v):
            w=.115*(1-.68*t)
            x=a+t*sweep
            d=(b-a)*(1-.62*t)
            loops.append([(x+p*d,s*(y+lean*t+k*w),z+t*height) for p,k in [(0,0),(.25,-1),(1,-.38),(1,.38),(.25,1)]])
        loft('Rudder',loops,mat,.008)
    layer(0,.67,'body' if faction!='JP' else 'dark')
    layer(.67,.9,'accent' if faction!='JP' else 'black')
    layer(.9,1,'dark')
    x=a+sweep+.14*(b-a)
    box('Fin beacon',(x,s*(y+lean),z+height),(.22,.062,.038),'glow',.008)

def optic(x,y,z,r):
    ball('Eye housing',(x+.7*r,y,z),(1.08*r,r,r),'dark')
    for dx,radius,key in [(-.18,1,'metal'),(-.34,.84,'black'),(-.41,.62,'glass'),(-.46,.38,'glow')]:
        cyl('Optic',(x+dx*r,y,z),radius*r,.16*r,key,'X',16,.015)

def star(x,y,z,r,axis='Z'):
    if faction=='JP':
        cyl('Roundel',(x,y,z),r,.018,'accent',axis,24,.002)
    elif faction=='US':
        pts=[(x+cos(i*pi/5+pi/2)*r*(.42 if i%2 else 1),sin(i*pi/5+pi/2)*r*(.42 if i%2 else 1)) for i in range(10)]
        if axis=='Z': plan('Star',[(a,y+b) for a,b in pts],z,z+.009,'white',0)
        else: side('Star',[(a,z+b) for a,b in pts],y-.005,y+.005,'white',0)

def fan(center,r,idx,vertical=False,tail=False,blades=7):
    x,y,z=center
    axis='Y' if tail else ('X' if vertical else 'Z')
    ring('Shroud',center,r,.145*r,'dark' if not vertical else 'body',axis,32,8)
    for s in both:
        shift=r*.084*s
        pos=(x+shift,y,z) if vertical else (x,y+shift,z) if tail else (x,y,z+shift)
        ring('Trim',pos,r*.89,r*.031,'glow' if faction in ('JP','US') else 'metal',axis,32,5)
    if vertical:
        for i in range(4):
            a=pi/4+i*pi/2
            box('Band',(x,y+r*cos(a),z+r*sin(a)),(.31*r,.31*r,.47*r),'accent',.035,(a,0,0))
    if tail:group('TailRotor',center)
    elif vertical:group('ForwardRotor' if idx<0 else 'ForwardRotor_2',center)
    elif not vertical:group('Rotor'+('_'+str(idx) if idx>1 else ''),center)
    cyl('Spindle',center,.25*r,.32*r,'shade',axis)
    cyl('Hub',center,.16*r,.37*r,'light',axis)
    for i in range(blades):
        a=i*tau/blades
        loops=[]
        for u,v,w in [(.17,0,.08),(.64,.11,.16),(.86,.16,.13)]:
            row=[]
            for f,d in [(-1,.07),(1,-.03),(1,-.07),(-1,.03)]:
                p,q=r*(u*cos(a)-(v+w*f)*sin(a)),r*(u*sin(a)+(v+w*f)*cos(a))
                row.append((x+p,y+q,z+d*r) if axis=='Z' else (x+p,y+d*r,z+q) if tail else (x+d*r,y+p,z+q))
            loops.append(row)
        loft('Vane',loops,'metal' if i%2 else 'shade')
    group()

def turbine(y,z,r,x,style=0):
    # An inset light well gives each engine a luminous center within a dark perimeter.
    if style:
        ratio=1.57 if style==2 else 1.14
        for k,offset,key in [(1.07,-.14,'shade'),(.87,0,'metal'),(.78,.115,'black'),(.53,.14,'glass'),(.39,.16,'glow')]:
            a=x+offset*r
            hull('Ion well',[(a-.43*r,r*k*ratio,z-k*r,z+k*r,y),(a,r*k*ratio*.9,z-.89*k*r,z+.89*k*r,y)],key,.018,.28)
        for i in [-1,1]:
            box('Divider',(x+.19*r,y,z+.139*i*r),(.027,.78*r*ratio,.046*r),'shade',.004)
    else:
        for offset,radius,depth,key in [(-.46,1.06,.54,'dark'),(-.27,.95,.49,'metal'),(-.19,.86,.54,'black'),(.045,.63,.096,'glass'),(.11,.46,.05,'glow')]:
            cyl('Exhaust',(x+r*offset,y,z),r*radius,r*depth,key,'X',20,.014)
        ring('Corona',(x+.103*r,y,z),.666*r,.044*r,'glow','X',24,5)
        for i in range(14):
            a=tau*i/14
            box('Flute',(x-.22*r,y+.928*r*cos(a),z+.928*r*sin(a)),(.59*r,.102*r,.216*r),'shade',.009,(a,0,0))

def jet(strike):
    us,ru,cn,jp=[faction==f for f in ['US','RU','CN','JP']]
    n=-4.66
    width=(1.11 if ru else .91 if us else .75) if strike else (.77 if ru else .64 if cn else .57)
    v=1.19 if strike else .85
    tail=1.75 if strike and us else 3.76
    nose=(.31 if us else .166) if strike else .024
    skin('Keel',[(n,nose,1.01-.36*nose,1.04+.44*nose),(-3.59,width*.56,1-.26*v,1+.38*v),(-2.36,width*.86,1-.43*v,1+.56*v),(-1.06,width,1-.57*v,1+.64*v),(.87,width,1-.6*v,1+.56*v),(tail,width*.68,1-.32*v,1+.37*v)],'body',.022,.31)
    skin('Underbelly',[(-3.52,.27*width,1-.32*v,1),(-1.43,width*.78,1-.69*v,1),(.48,.84*width,1-.72*v,1),(tail,width*.54,1-.43*v,1.23)],'shade',.015,.35)
    cab=[(-3.87,.061,1.14,1+.34*v),(-3.18,.63*width,1.17,1+.78*v),(-2.34,.73*width,1.24,1+.971*v),(-1.69,.58*width,1.32,1+.891*v),(-1.06,.097,1.35,1+.61*v)]
    if strike: cab=[(x-.31,w*.78,b,t) for x,w,b,t in cab]
    skin('Canopy frame',[(x,w*1.12,b-.098,t-.132) for x,w,b,t in cab],'dark')
    glazing(cab)
    jet_details(strike,width,v,tail)
    if us:
        hull('Dorsal ribbon',[(-1.39,.21,1.39,1+.651*v),(.852,.21,1.29,1+.573*v),(tail,.193,1.24,1+.39*v)],'accent',.009,.04)
    shapes={
      'US':[(.23,-1.19,1.51,1.13,.238),(1.24,-.98,1.49,1.14,.21),(2.07,-.61,1.46,1.126,.17),(2.57,-.39,1.43,1.12,.151),(3.43,.01,1.35,1.1,.079)] if strike else [(.28,-2.19,3.44,1,.24),(1.39,-1.09,3.19,1.02,.187),(2.38,.409,2.56,.953,.119),(2.74,1.12,2.34,.94,.103),(2.86,1.42,2.16,.929,.075)],
      'RU':[(.37,-2.34,2.19,1,.34),(1.94,-1.24,2.17,1,.23),(2.43,-1.06,2.27,.95,.2),(3.18,-.46,2.38,.87,.162),(3.41,-.26,2.08,.84,.11)] if strike else [(.29,-2.04,3.53,1,.21),(1.31,-1.73,3.27,1,.19),(2.49,-.13,3.09,.97,.143),(2.91,.54,3.29,.953,.1),(3.06,.93,3.37,.94,.068)],
      'CN':[(.18,-3.82,4.04,1,.55),(1.64,-2.44,3.17,1,.437),(2.21,-1.58,2.44,.99,.32),(2.98,-.33,2.88,.95,.22),(3.58,.72,2.51,.93,.118)] if strike else [(.29,-2.45,3.29,1,.31),(1.02,-1.52,2.56,1,.18),(2.21,.14,2.84,1,.12),(2.78,.92,2.97,1,.09),(2.91,1.05,2.91,1,.076)],
      'JP':[(.28,-2.28,3.61,1,.26),(1.65,-1.58,2.38,1.089,.19),(2.13,-.91,2.45,1.16,.153),(2.81,-.14,2.78,1.21,.11),(3.27,.43,2.69,1.24,.073)] if strike else [(.23,-3.44,3.49,.99,.197),(1.02,-1.46,2.17,.986,.12),(1.77,.06,2.58,.98,.086),(2.73,1.91,3.11,.976,.063),(3.02,2.57,3.36,.976,.046)]
    }
    stations=shapes[faction]
    for s in both:
        foil(s,stations)
        wing_finish(stations,s,strike)
        for i in range(4):
            segments=stations[i:i+2]
            y,a,e,z,h=segments[0]
            if i>0 and not jp:
                advance=.08 if cn else .19+(i-1)*.044
                ribbon=[(k,l+(r-l)*advance,l+(r-l)*(advance+.27),q+d*.72,d*.31+.01) for k,l,r,q,d in segments]
                foil(s,ribbon,'accent',.004)
            foil(s,[(k,l+(r-l)*.814,r+.035,q,d*.47) for k,l,r,q,d in segments],'shade' if i>1 else 'dark',.005)
            beam('Leading edge',*((l,k*s,q) for k,l,r,q,d in segments),h*.47,h*.46,'light' if jp or cn else 'shade',.006)
        y,a,e,z,h=stations[-1]
        beam('Beacon',(a,s*y,z),(min(e,a+.35),s*y,z),.079,.082,'red' if jp else 'glow')
        tip=.23 if strike else .34
        q=min(.82,e-a)
        foil(s,[(y-.07,a+.023,e,z,.067),(y+.065,a+.19*q,e+.045,z+tip*.53,.039),(y+.113,a+q*.59,e+.117,z+tip,.026)],'shade' if not jp else 'accent',.006)
        for j in range(3):
            yy,left,right,zz,thick=stations[j+1]
            ex=right-.35
            skin('Hinge fairing',[(ex-.56,.036,zz-.058,zz,yy*s),(ex-.149,.087,zz-.163,zz+.017,yy*s),(ex+.216,.073,zz-.112,zz+.018,yy*s),(ex+.446,.012,zz-.027,zz,yy*s)],'shade')
        if not jp:
            ycan=1.68 if strike else 1.252
            foil(s,[(width*.48,-2.592,-1.573,1.126,.111),(ycan*.742,-2.157,-1.44,1.198,.074),(ycan,-1.57,-1.367,1.27,.033)],'body')
            beam('Shoulder stripe',(-2.157,s*ycan*.742,1.209),(-1.57,s*ycan,1.285),.05,.046,'accent',.007)
        beam('Cockpit step',(-3.15,s*width*.652,.96),(-1.754,s*width*.978,.916),.051,.056,'shade',.006)
        for i in range(4):
            xx=-2.786+i*.137
            beam('Side gill',(xx,s*width*(.779+.035*i),1.041),(xx+.071,s*width*(.798+.035*i),1.147),.038,.026,'metal',.003)
        if jp:
            star(.997 if strike else 1.35,s*2.19,1.321 if strike else 1.073,.207)
            foil(s,[(.52,-2.78,-2.18,1.212,.04),(1.39,-.61,-.31,1.156,.03)],'accent')
        if ru:
            for i in range(2):
                foil(s,[(1.8,-.32+i*.299,-.15+i*.299,1.177,.056),(2.45,.57+i*.299,.74+i*.299,1.095,.066)],'silver',.006)
        if us and strike:
            skin('Boom',[(.18,.16,.996,1.32,1.56*s),(3.99,.133,1.22,1.51,1.56*s)],'body')
            rudder(s,3.19,4.22,1.56,1.24,1.13,.112,.57)
            foil(s,[(0,3.62,4.27,2.16,.076),(1.69,3.65,4.25,2.16,.072)])
            skin('Pulse pod',[(-1.21,.31,.43,.94,s*2.19),(-.86,.45,.33,1.07,s*2.19),(.619,.42,.34,.96,s*2.19),(.916,.24,.53,.84,s*2.19)],'shade')
        elif ru and strike:
            foil(s,[(0,3.18,4.37,2.6,.112),(1.48,3.85,4.61,2.56,.061)],'shade')
        elif not (cn and strike):
            rudder(s,1.55 if jp else 1.75,3.51,1.08 if jp else .998,1.073,1.05 if ru else 1.42,.55 if not ru else .236,1.71 if jp else 1.46)
            if not strike and not cn:
                foil(s,[(.86,2.11,3.57,1.077,.113),(1.89,3.28,4.18,1.094,.069)],'shade')
        if strike and cn:
            for i in range(2):
                y=(.589+.881*i)*s
                x=3.97-.779*i
                skin('Baffles',[(-1.54,.247,.82,1.44,y),(-.97,.50,.67,1.58,y),(x-.22,.475,.72,1.35,y)],'body')
                turbine(y,1.04,.314,x,2)
                box('Louver',(-.88,y,1.56),(.92,.52,.05),'dark')
                for j in range(5):box('Slat',(-1.25+.19*j,y,1.596),(.063,.47,.045),'metal',.007)
        else:
            y=(1.56 if ru and strike else .782 if strike and us else .953 if strike else .846)*s
            r=.762 if ru and strike else .652 if jp and strike else .522 if strike else .453
            z=1.38 if strike and us else .97
            a=-1.405 if not (strike and us) else -.54
            x=2.04 if strike and us else 2.161 if strike and ru else 3.73
            skin('Nacelle',[(a,r,z-r*.87,z+r*.87,y),(a+.47,1.173*r,z-r,z+r,y),(.49*(a+x),1.13*r,z-r*.968,z+r*.974,y),(x-.69,1.042*r,z-r*.939,z+r*.939,y),(x-.24,.92*r,z-.783*r,z+.79*r,y)],'body',.025,.297)
            for i in range(3):
                xx=a+.541+i*.271
                beam('Intake crease',(xx,y+s*1.156*r,z),(xx+.13,y+s*1.089*r,z+.388*r),.057,.041,'shade',.007)
            if strike and ru:
                cyl('Collar',(a,y,z),r*1.139,.391,'accent','X',20,.03)
                cyl('Cowl',(a-.32,y,z),r*1.1,.328,'metal','X',20,.024)
                cyl('Recess',(a-.514,y,z),r*.958,.127,'black','X',20,.02)
                ball('Cone',(a-.54,y,z),(.162,.281,.281),'shade')
                for i in range(12):
                    u=i*tau/12
                    box('Turbine vane',(a-.591,y+.478*cos(u),z+.478*sin(u)),(.058,.373,.071),'metal',.011,(u+.328,0,0))
            else:
                for m,k,key in [(0,.863,'shade'),(.041,.751,'black'),(.059,.32,'glass')]:
                    box('Aperture',(a-m,y,z),(.112,r*2.18*k,r*1.79*k),key,.037)
                for k in both:
                    box('Intake trim',(a-.051,y,z+k*r*.742),(.114,1.497*r,.066),'metal',.015)
                    box('Intake bar',(a-.102,y+.517*r*k,z),(.067,.044,.939*r),'shade',.008)
                box('Intake light',(a-.122,y,z-.296*r),(.019,.952*r,.043),'glow',.004)
            if not (strike and ru):
                box('Service cap',(a+.611,y,z+r*.991),(.222,r*1.302,.047),'accent',.008)
                box('Trim',(a+.766,y,z+r*.995),(.05,r*1.312,.04),'light',.006)
            if x>3:
                hatch(1.542,y,z+r*.976,.677,.904*r,'shade',.006)
                gills(2.389,y,z+r*.961,.572,.81*r,5)
            if strike or not (jp or cn):
                turbine(y,z,.883*r,x,1 if us or jp else 0)
            box('Heat shield',(.45,y,z+.944*r),(.991,1.08*r,.12),'shade',.029)
            for j in range(6):
                box('Heat sink',(.09+j*.146,y,z+r*.944+.066),(.075,.93*r,.039),'dark',.01)
            if ru or cn:
                box('Stripe',(x-.933,y,z+r*.871),(.51,.97*r,.083),'accent')
    if ru and strike:rudder(1,2.23,3.89,0,1.09,1.623,0,1.02)
    if not strike and (cn or jp):turbine(0,1,.676 if cn else .474,4.083,2 if jp else 0)
    if strike:
        emitter(-1.77 if us else -1.395 if ru else -2.05 if cn else -1.824,2.19 if us else 2.593 if ru else 1.83 if cn else 1.61,.67 if us else .75 if ru else .691 if cn else .821,.209 if us else .197)
    else:
        emitter(-1.84 if ru else -1.736,1.175,.862,.149)


def curve(seq,detail):
    rows=[list(v) for v in seq]
    vals=[rows[0]]+rows+[rows[-1]]
    out=[]
    for i in range(1,len(vals)-2):
        for k in range(detail):
            t=k/detail
            out.append([b+.5*t*((c-a)+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))) for a,b,c,d in zip(*vals[i-1:i+3])])
    return out+[rows[-1]]

def spline(seq,key='body',n=9,detail=3):
    rows=curve(seq,detail)
    loops=[]
    up=Vector((0,0,1))
    for i,(x,y,z,a,b) in enumerate(rows):
        axis=(Vector(rows[min(i+1,len(rows)-1)][:3])-Vector(rows[max(0,i-1)][:3])).normalized()
        side=up.cross(axis)
        if side.length<.01: side=Vector((1,0,0))
        side.normalize()
        up=axis.cross(side).normalized()
        loops.append([Vector((x,y,z))+side*(max(.004,a)*sin(j*tau/n))+up*(max(.004,b)*cos(j*tau/n)) for j in range(n)])
    loft('Filament',loops,key,0,True)
    return loops

def spine(a,b,z,w,h):
    d=b-a
    spline([(a,0,z,.018,.023),(a+.22*d,0,z,.59*w,.58*h),(a+.48*d,0,z,w,h),(a+.74*d,0,z,.78*w,.82*h),(b,0,z,.14*w,.35*h)],'shade',14,5)
    for k in both:
        for i in range(7):
            t=.206+i*.083
            u=a+t*d
            radius=sin(t*pi)
            v=h*radius*k
            spline([(u-.93,0,z+v*.54,.014,.03),(u-.35,0,z+v*.93,.25*w,.13*h),(u+.06,0,z+v*1.09,.34*w,.163*h),(u+.47,0,z+v*1.27,.008,.01)],'body' if i%2 else 'metal',8,2)
    spline([(a+.1,0,z+.035,.013,.015),(a+.214*d,0,z+.66*h,.043,.042),(a+.49*d,0,z+h*1.19,.073,.066),(a+.79*d,0,z+.91*h,.03,.03)],'glow',7,4)

def iris():
    ball('Eye',(-.529,0,1),(.646,.648,.579),'dark',n=28,rings=14)
    ball('Iris',(-1.023,0,1),(.229,.392,.398),'glow',n=28,rings=14)
    ball('Pupil',(-1.224,0,1),(.041,.067,.274),'black',n=20,rings=12)
    for i in range(8):
        a=i*pi/4
        c,s=cos(a),sin(a)
        scale=1 if i%2==0 else .69
        seq=[(-1.084,.36,.031,.018),(-.83,.545,.32,.155),(-.46,.68,.34,.203),(-.15,.73,.226,.135),(.293,.801,.01,.008)]
        loops=[]
        for x,r,w,h in curve(seq,4):
            loops.append([(x,(r+h*cos(t*tau/10))*c*scale-w*sin(t*tau/10)*s,(r+h*cos(t*tau/10))*s*scale+w*sin(t*tau/10)*c+1) for t in range(10)])
        loft('Carapace',loops,'body' if i%2==0 else 'shade',0,True)
        spline([(x,(r+h)*c*scale,1+(r+h)*s*scale,.017,.018) for x,r,w,h in seq],'light',6)
        spline([(-.48,.46*c,1+.46*s,.104,.113),(.02,.343*c,1+.343*s,.067,.085),(.503,.118*c,1+.118*s,.03,.028),(.669,0,1,.021,.021)],'metal',7)
    spline([(1.089,0,1.062,.056,.087),(1.314,0,1.074,.219,.167),(1.581,0,1.085,.136,.109),
            (1.73,0,1.079,.023,.031)],'light',10,4)
    emitter(-1.038,.44,.802,.096)

def whorl():
    spine(-3.87,2.35,1.48,1.028,.792)
    for s in both:
        ball('Facet',(-2.11,s*.452,1.71),(.982,.394,.562),'glass',(0,-.355,.19*s),20,10)
        ball('Lumen',(-2.282,s*.513,1.76),(.749,.346,.48),'glass',(0,-.355,.17*s),20,10)
        for pos in (-.388,.218):
            rim=[]
            for index in range(17):
                angle=index*pi/8
                rim.append((pos,.409*cos(angle),.571*sin(angle)))
            points=transform([(u,v*sqrt(1.-u*u),w*sqrt(1.-u*u)) for u,v,w in rim],
                             (-2.11,s*.452,1.71),(0,-.355,.19*s))
            spline([(*point,.032,.029) for point in points],'metal',6,1)
        spline([(-2.975,s*.659,1.621,.016,.013),(-2.632,s*.83,1.767,.039,.063),
                (-2.243,s*.913,1.789,.038,.046),(-1.756,s*.912,1.883,.014,.013)],'light',7,3)
        spline([(-3.58,0,1.29,.02,.021),(-2.725,s*.251,2.154,.083,.089),(-1.59,s*.439,2.288,.185,.116),(-.541,s*.402,2.27,.14,.178),(.364,s*.735,2.348,.004,.004)],'metal')
        for j in range(4):
            x=-1.74+j*.715
            spline([(x,0,1.648,.17,.37),(x+.25,s*.879,1.86,.467,.341),(x+.1,s*1.343,1.562,.309,.27),(x-.616,s*1.626,1.043,.013,.015)],'body' if j%2==0 else 'metal')
            spline([(x,s*.67,1.37,.14,.171),(x-.39,s*1.187,1.114,.106,.136),(x-.66,s*1.046,.305,.01,.015)],'shade')
        spline([(-.41,s*.362,1.04,.13,.239),(-1.26,s*.893,.787,.387,.239),(-2.38,s*1.177,.603,.16,.16),(-3.18,s*1.15,.151,.015,.01)],'body')
    spline([(.39,0,1.56,.734,.575),(1.56,0,1.5,.236,.238),(3.142,0,1.515,.127,.121),(4.43,0,1.479,.188,.19)],'body')
    for i in range(4):
        x=1.25+i*.619
        spline([(x,0,1.29,.178,.17),(x+.317,0,1.536,.249,.24),(x+.641,0,1.839,.014,.008)],'metal')
    fan((4.699,0,1.519),.673,0,False,True,6)
    rod('Stem',(0,0,2.013),(0,0,2.744),.142,'dark')
    rotor(2.714,3.638,4)
    emitter(-2.865,1.128,.711,.174)

def alien_membrane(sign,anchors,strike):
    stations=curve(anchors,5)
    loops=[]
    for y,nose,tail,z,height in stations:
        loops.append([((nose+tail)*.5+.5*(tail-nose)*cos(t*tau/16),sign*y,z+height*sin(t*tau/16)) for t in range(16)])
    loft('Carapace wing',loops,'body',0,True)
    # Curved insets track the wing surface, widening toward the shoulder.
    def panel(start,end,near,far,key):
        loops=[]
        for i in range(start,end+1):
            y,nose,tail,z,height=stations[i]
            t=(i-start)/(end-start)
            width=(far-near)*(.08+.92*sin(pi*t)**.57)
            mid=(near+far)*.5+(.09 if strike else -.06)*(t-.5)
            strip=[]
            for j in range(7):
                u=mid+width*(j/6-.5)
                strip.append((nose+(tail-nose)*u,sign*y,z+height*2*sqrt(u*(1-u))+.012+.018*sin(pi*j/6)))
            loops.append(strip+[(x,y,h-.052) for x,y,h in reversed(strip)])
        loft('Inset',loops,key,0,True)
    panel(7,len(stations)-3,.155,.591,'signal')
    panel(6,len(stations)-4,.704,.855,'shade')
    def surface(i,t,depth):
        y,nose,tail,z,height=stations[i]
        return (nose+(tail-nose)*t,sign*y,z+2*height*sqrt(t*(1.-t))+depth)
    for k in (12,20,26):
        sections=[]
        for j in range(17):
            t=.024+.934*j/16
            x,y,z=surface(k,t,.037 if .13<t<.89 else .01)
            sections.append([(x,y-.017,z-.062),(x,y+.017,z-.062),
                             (x,y+.017,z+.012),(x,y-.017,z+.012)])
        loft('Expansion joint',sections,'dark',0,True)
    for near,far,lo,hi in [(13,19,.674,.857),(21,25,.664,.826)]:
        def patch(name,left,right,lift,paint):
            strips=[]
            for i in range(near,far+1):
                ta=.022 if i in (near,far) else 0
                row=[surface(i,left+ta,lift),surface(i,right-ta,lift)]
                strips.append(row+[(x,y,z-.073) for x,y,z in reversed(row)])
            loft(name,strips,paint,0,True)
        patch('Service hatch seal',lo-.013,hi+.012,.048,'black')
        patch('Removable fairing',lo,hi,.064,'shade')
        for j in range(near+1,far):
            a,b=surface(j,lo+.017,.07),surface(j,hi-.018,.072)
            beam('Chord rib',a,b,.042,.033,'metal',.004)
        for i in (near,far):
            cyl('Latch',surface(i,(lo+hi)/2,.059),.034,.033,'light','Z',8,0)
    for t,thick,key in [(.622,.012,'dark'),(.649,.007,'metal')]:
        spline([(*surface(i,t,.009),thick,thick) for i in range(9,29)],key,6,1)
    for j in (14,15,16):
        beam('Index mark',surface(j,.313,.029),surface(j,.457 if j==14 else .394,.036),.036,.019,'light',0)
    spline([(nose,sign*y,z,.03+height*.19,.025+height*.36) for y,nose,tail,z,height in stations],'light',10,1)

def alienjet(strike):
    spine(-4.722,3.864,1.371,1.283 if strike else .882,.836 if strike else .579)
    if strike:
        anchors=[(.12,-4.292,3.044,1.381,.207),(.9,-2.899,2.582,1.285,.491),
                 (1.68,-1.855,2.416,1.28,.482),(2.443,-1.439,1.915,1.304,.342),
                 (3.23,-2.018,1.201,1.252,.282),(3.982,-3.145,-.111,1.183,.165),
                 (4.185,-3.706,-1.735,1.104,.103),(4.146,-4.118,-4.061,1.091,.026)]
    else:
        anchors=[(.103,-4.616,2.632,1.355,.249),(.866,-2.844,2.665,1.308,.409),
                 (1.236,-1.943,2.262,1.411,.364),(1.809,-.894,1.93,1.542,.259),
                 (2.539,.549,2.269,1.597,.198),(3.372,1.887,2.989,1.463,.146),
                 (4.112,3.133,3.875,1.18,.082),(4.529,4.239,4.314,.859,.027)]
    for s in both:
        alien_membrane(s,anchors,strike)
        if strike:
            for i in range(3):
                y=(1.534+i*.481)*s
                ball('Prism',(.328,y,.976),(.68,.236,.428),'glow',(0,.636,0))
                spline([(-.876,y,1.228,.12,.103),(-.346,y,.855,.241,.176),(.208,y,.47,.09,.094),(.948,y,.51,.003,.008)],'shade',8,3)
            spline([(-3.963,s*4.111,1.083,.043,.052),(-2.842,s*4.011,1.164,.218,.215),
                    (-.728,s*3.991,1.175,.347,.336),(.816,s*3.898,1.278,.156,.179),
                    (1.713,s*3.433,1.442,.014,.019)],'shade',12,4)
            spline([(-2.332,s*4.076,1.414,.022,.021),(-.871,s*4.045,1.495,.209,.097),
                    (.115,s*3.97,1.509,.145,.093),(1.511,s*3.571,1.472,.023,.036)],'light',10,4)
        else:
            spline([(-3.357,s*.34,1.285,.089,.076),(-2.67,s*.914,1.373,.254,.198),
                    (-1.915,s*1.743,1.543,.309,.162),(-1.502,s*2.337,1.807,.131,.116),
                    (-1.209,s*2.718,2.181,.015,.021)],'light',12,4)
            spline([(-2.887,s*.618,1.507,.026,.03),(-2.633,s*.964,1.531,.139,.082),
                    (-1.944,s*1.751,1.671,.208,.078),(-1.545,s*2.287,1.881,.013,.027)],'signal',10,4)
        y=1.035 if strike else .59
        spline([(-1.716,s*.64,1.489,.134,.116),(.089,s*y,1.442,.627,.483),(2.487,s*y,1.388,.601,.663),(3.564,s*y,1.385,.472,.478)],'shade')
        for k in both:
            shroud=spline([(.216,s*y,1.399,.437,.111),(1.473,s*y,1.392+.536*k,.582,.212),(2.689,s*y,1.392+.647*k,.486,.153),(4.501,s*y,1.349+.281*k,.006,.009)],'body',14,7)
            for j in (-1,1):
                spline([(*loop[(0 if k>0 else 7)+j],.017,.018) for loop in shroud[3:16]],'dark',6,1)
            if k>0:
                for loop in shroud[4:10]:
                    a,b=loop[-1],loop[1]
                    beam('Dorsal vane',a,b,.108,.097,'dark',.012)
                    beam('Dorsal edge',a+Vector((0,0,.051)),b+Vector((0,0,.051)),.034,.047,'metal',.004)
        ball('Drive',(3.534,s*y,1.375),(.585,.373,.423),'dark')
        cyl('Intake seal',(4.021,s*y,1.375),.337,.184,'metal','X',16,.021)
        cyl('Inlet',(4.109,s*y,1.375),.294,.07,'black','X',16)
        ring('Exhaust lip',(4.148,s*y,1.375),.249,.027,'light','X',16,6)
        ball('Plasma',(4.141,s*y,1.375),(.085,.221,.221),'glow')
        for j in range(4):
            ring('Rib',(3.239+.182*j,s*y,1.375),.49-j*.027,.038,'metal','X',16,5)
        for k in both:
            conduit((3.026,s*y+k*.395,1.624),(3.924,s*y+k*.294,1.486),.049)
        conduit((.479,s*(y+.278),1.025),(1.988,s*(y+.478),.811),.087)
        ring('Flex joint',(2.358,s*y,1.39),.612,.052,'dark','X',24,6)
        ring('Tail lock',(2.428,s*y,1.39),.615,.029,'metal','X',24,6)
    if strike:
        ball('Heart',(3.751,0,1.405),(.718,.58,.646),'glass')
        ring('Collar',(3.665,0,1.412),.609,.128,'body','X')
        for j in range(3):
            ring('Core seal',(3.828+j*.193,0,1.405),.612-j*.065,.044,'metal' if j==0 else 'dark','X',20,6)
        ball('Core',(4.352,0,1.405),(.144,.304,.327),'glow')
    iris_mount(-2.089,0,2.24 if strike else 1.991,.297 if strike else .223)
    emitter(-2.983 if strike else -3.052,.942 if strike else .902,1.244,.222)


def dorsal_mark(sections):
    strips=[]
    for x,w,b,t in curve(sections,3):
        d=min(.142,w*.386)
        z=t+.012*(t-b)+.013
        edge=z-.06*d*(t-b)/w
        strips.append([(x,-d,edge-.028),(x,d,edge-.028),(x,d,edge),(x,0,z),(x,-d,edge)])
    loft('Racing stripe',strips,'accent',.001)

def drone():
    if faction=='US':
        sections=[(-1.48,.29,.94,1.05),(-1.08,.53,.77,1.34),(-.22,.71,.63,1.5),(.57,.54,.68,1.41),(1.38,.39,.81,1.27)]
        skin('Shell',sections)
        dorsal_mark(sections)
        box('Rear grille',(1.397,0,1.034),(.074,.256,.312),'dark',.011)
        for j in range(4):box('Slat',(1.437,0,.934+j*.066),(.018,.229,.022),'metal',.003)
        optic(-1.01,0,.78,.29)
        for s in both:
            for i,x in enumerate([-.97,1.02]):
                beam('Arm',(x*.51,.39*s,1.02),(x,1.12*s,1.02),.17,.12,'shade')
                beam('Brace',(x*.51,.39*s,1.08),(x,1.12*s,1.08),.1,.045,'body')
                fan((x,1.12*s,1.02),.36,i*2+int(s>0)+1)
            beam('Trim',(-.56,s*.69,.86),(.15,s*.65,1.48),.095,.07,'accent')
            beam('Window',(-1.43,.31*s,1),(-1.11,.53*s,1.16),.065,.062,'glow')
            box('Light',(1.38,.24*s,1.05),(.08,.14,.21),'red')
            for i in range(4):box('Heat sink',(.72+i*.13,s*.41,1.24-.02*i),(.075,.12,.14),'dark',.012)
        emitter(-1.29,.484,.813,.128)
    elif faction=='RU':
        sections=[(-1.31,.23,.77,1.32),(-.94,.49,.57,1.64),(.29,.57,.61,1.63),(1.45,.29,.89,1.29)]
        skin('Frame',sections)
        dorsal_mark(sections)
        optic(-1.36,0,1.02,.27)
        for s in both:
            beam('Truss',(-.48,.32*s,1.09),(-.48,s*.91,1.09),.33,.39,'dark')
            fan((-.48,s*1.03,1.09),.64,s,True,False,9)
            beam('Eyebrow',(-1.26,s*.15,1.38),(-1.12,s*.38,1.5),.1,.085,'glow')
            box('Skid',(0,s*.52,.26),(1.47,.145,.1),'dark')
            for k in both:
                beam('Leg',(.55*k,.52*s,.26),(.33*k,.28*s,.78),.075,.089,'metal')
            for i in range(5):box('Louver',(.45+.14*i,s*.27,1.56-i*.042),(.068,.17,.12),'dark',.01)
        emitter(-1.41,.244,.707,.114)
    elif faction=='CN':
        skin('Hull',[(-1.45,.23,.85,1.22),(-1,.425,.62,1.46),(-.36,.4,.61,1.45),(.18,.43,.76,1.33),(1.24,.32,.85,1.25),(1.39,.24,.94,1.14)],'body',.06,.31)
        ball('Visor',(-1.25,0,1.01),(.34,.371,.35),'glass')
        hull('Stripe',[(-1.14,.43,.68,1.44),(-.96,.44,.62,1.48)],'accent',.023,.31)
        for s in both:
            for x in [-.39,1.15]:
                box('Bridge',(x,.56*s,1.04),(.25,.75,.22),'body',.065)
                box('Light',(x,.71*s,1.04),(.27,.27,.041),'glow')
            for x,dx,key in [(-.187,.72,'body'),(.501,.66,'accent'),(1.055,.45,'body')]:
                box('Loop',(x,s*.93,1.04),(dx,.24,.23),key,.053)
            box('Vent',(.66,s*.33,1.02),(.65,.135,.1),'dark')
            box('Trim',(.6,s*.38,1.13),(.43,.06,.043),'accent')
            for i in range(5):
                box('Side louver',(.425+.108*i,s*.393,1.019),(.047,.052,.093),'metal',.007,(0,.26,0))
                box('Heat sink',(.329+.145*i,s*.149,1.333-.011*i),(.084,.148,.067),'shade',.011)
                box('Lower vent',(.278+.14*i,s*.154,.762+.011*i),(.094,.156,.063),'dark',.011)
            box('Wing light',(.496,.93*s,1.154),(.38,.041,.018),'glow',.008)
            box('Wing light',(.496,.93*s,.925),(.38,.041,.018),'glow',.008)
            ball('Pixel',(-1.565,s*.096,.99),(.026,.027,.024),'glow',n=10,rings=6)
            box('Locator',(1.389,.128*s,1.064),(.045,.139,.049),'glow',.01)
        ring('Visor seal',(-1.31,0,1.009),.351,.022,'shade','X')
        box('Panel',(-.18,0,1.41),(.4,.34,.05),'shade')
        emitter(-1.47,0,.604,.147)
    elif faction=='JP':
        skin('Keel',[(-1.54,.024,1,1.04),(-.45,.36,.68,1.25),(.41,.43,.59,1.33),(1.37,.23,.96,1.12)],'body')
        skin('Belly',[(-1.08,.115,.72,1.03),(-.22,.33,.48,1.08),(.66,.42,.54,1.14),(1.19,.22,.79,1.12)],'dark')
        optic(-1.067,0,.726,.173)
        cyl('Roundel',(-.75,0,1.19),.112,.058,'accent','Z',24,.003)
        for s in both:
            foil(s,[(0,-1.54,.66,1,.096),(.81,-.29,.82,1.05,.085),(1.41,.72,.94,1.1,.04)])
            foil(s,[(.37,-.99,-.74,1.045,.088),(.795,-.317,-.077,1.082,.085)],'accent')
            fan((.54,.782*s,1.13),.327,1+int(s>0))
            box('Beacon',(.82,s*1.4,1.1),(.135,.07,.06),'glow')
        fan((1.04,0,1.175),.293,3)
        box('Crest',(.023,0,1.26),(.74,.28,.12),'dark')
        emitter(-.909,.327,.862,.105)
    else:
        iris()

def rotor(z,r,n,idx=1):
    group('Rotor' if idx==1 else 'Rotor_2',(0,0,z))
    cyl('Head',(0,0,z),.34,.21,'dark')
    cyl('Cap',(0,0,z+.106),.266,.08,'signal' if faction=='AX' else 'body')
    ring('Crown',(0,0,z-.113),.244,.042,'metal')
    if faction=='AX':
        cyl('Boss',(0,0,z+.149),.188,.059,'metal','Z',16)
        ring('Inner sleeve',(0,0,z+.184),.133,.022,'black','Z',16,6)
        cyl('Spindle',(0,0,z+.191),.071,.034,'shade','Z',8,.004)
    for i in range(n):
        a=i*tau/n+(.78 if n==4 else 0)+(idx-1)*.4
        c,s=cos(a),sin(a)
        if faction=='AX':
            blade=[]
            for j in range(17):
                t=(j+.03)/16.06
                w=sin(pi*t)**.77*t**.53
                u=r*t
                v=t*t*1.018
                blade.append((u*c-v*s,u*s+v*c,z+.3*sin(t*2.4),.79*w+.02,.087*w+.028))
            spline(blade,'body',12,2)
            inlay=spline([(x,y,h+b*.78,width*.74,b*.45) for x,y,h,width,b in blade[4:]],'signal',12,2)
            for edge in (3,-3):
                spline([(*loop[edge],.014,.013) for loop in inlay[:-1]],'dark',6,1)
            for index in (3,13,20):
                spline([(*inlay[index][j],.017,.018) for j in range(-3,4)],'shade',6,1)
            conduit((.242*c,.242*s,z+.078),(*blade[4][:2],blade[4][2]+.033),.066)
            cyl('Hinge',(*blade[3][:2],blade[3][2]+.074),.086,.075,'dark','Z',10)
            cyl('Hinge cap',(*blade[3][:2],blade[3][2]+.115),.045,.03,'metal','Z',6,0)
            continue
        for u,v,w,key in [(.16,.86,.12,'metal'),(.78,r-.72,.295,'dark'),(r-.72,r-.21,.295,'accent'),(r-.21,r,.295,'light')]:
            beam('Blade',(u*c,u*s,z),(v*c,v*s,z),w,.059,key)
        for k in (-.086,.086):
            rod('Link',(.143*c-k*s,.143*s+k*c,z-.05),(.84*c-k*s,.84*s+k*c,z-.05),.024,'metal',8)
    group()

def wheel(x,y,r):
    ring('Tire',(x,y,r),r*.71,r*.29,'rubber','Y',16,6)
    cyl('Hub',(x,y,r),r*.51,r*.59,'metal','Y')
    for sign in both:
        cyl('Drum',(x,y+sign*r*.31,r),r*.384,r*.052,'dark','Y',12,.002)
        cyl('Axle',(x,y+sign*r*.346,r),r*.19,r*.116,'silver','Y',12,.002)
    cyl('Axle',(x,y,r),r*.26,r*.66,'dark','Y')

def heli():
    if faction=='AX':
        whorl()
        return
    jp=faction=='JP'
    cn=faction=='CN'
    ru=faction=='RU'
    w={'JP':.54,'CN':.96,'RU':.88,'US':.72}[faction]
    h=2.04 if jp else 2.42
    nose=-3.54 if ru else (-3.19 if cn else -3.85)
    top=nose+1.4 if cn else -1.05
    tail=4.77
    skin('Monocoque',[(nose,.13 if jp else .29,.86,1.07),(nose+.63,w*.75,.64,1.29),(nose+1.15,w*.894,.603,1.543),(max(nose+1.827,top),w,.57,h-.259),(.37,w,.56,h),(1.5,.74*w,.73,h-.27),(2.47,.32*w,1.22,1.77)],'body',.035,.32)
    skin('Spine',[(1.17,.45,1.03,1.87),(2.76,.22,1.24,1.67),(tail,.145,1.41,1.63)],'body')
    cab=[(nose+.584,.232,1.073,1.358),(nose+1.127,w*.714,1.286,1.829),(max(top-.187,nose+1.582),w*.948,1.578,h+.093),(-.61,w*.829,1.69,h+.023)]
    glazing(cab,True)
    split=curve(cab,4)[6]
    x,wc,b,t=split
    for s in both:
        cross=[(x+.016,0,t+.009),(x,.459*wc*s,t-.046*(t-b)+.009),(x-.03,.743*wc*s,t-.161*(t-b)),(x-.064,.938*wc*s,t-.348*(t-b)),(x-.091,1.01*wc*s,b+.129)]
        for a,p in zip(cross,cross[1:]):
            beam('Cab divider',a,p,.092,.054,'body',.006)
        hull('Faceted cheek',[(nose+.023,.071,.832,1.064,.184*s),(nose+.59,w*.237,.638,1.188,.526*w*s),(nose+1.4,w*.229,.717,1.295,.737*w*s),(max(top+.13,nose+1.911),w*.119,.874,1.288,.91*w*s)],'body',.018,.193)
        box('Cheek vent',(nose+.453,s*w*.562,1.172),(.227,.126,.045),'shade',.006,(0,-.193,0))
        for i in range(3):
            box('Slat',(nose+.39+.056*i,s*w*.562,1.201+i*.01),(.019,.108,.019),'dark',0)
    for s in both:
        if not ru:
            foil(s,[(.07,2.897,3.594,1.544,.094),(.724,3.163,3.751,1.603,.056),(1.172,3.56,3.832,1.669,.028)],'shade')
            beam('Fin trim',(3.551,s*1.175,1.673),(3.819,s*1.175,1.673),.068,.062,'accent')
        side_cowl(.628 if cn else .786,s*(1.727 if cn else 1.19 if ru else .585 if jp else 1.758),1.01 if cn else 1.693 if ru else 1.309 if jp else 1.633,.698,.32,s)
        skin('Cheek ridge',[(nose+.439,.037,.802,.953,.43*s),(nose+.962,.125,.747,1.083,w*.752*s),(top-.286,.122,.839,1.064,w*.922*s),(top+.263,.043,.916,.978,w*.962*s)],'shade')
        beam('Skirting',(nose+.827,s*w*.762,.929),(top-.263,s*w*1.02,.953),.061,.047,'metal',.007)
        for i in range(3):
            xx=1.417+i*.184
            beam('Body gill',(xx,s*w*(.774-.08*i),1.378),(xx+.169,s*w*(.686-.08*i),1.775),.071,.076,'dark',.012)
        rod('Boom spar',(1.65,.381*s,1.338),(4.214,.138*s,1.52),.037,'shade',8,.023)
        beam('Tail rib',(1.949,.357*s,1.551),(2.741,.218*s,1.511),.058,.062,'shade',.006)
        beam('Tail light',(3.257,.201*s,1.481),(3.659,.187*s,1.479),.034,.037,'glow',.004)
        beam('Striping',(3.659,.187*s,1.481),(4.056,.173*s,1.479),.047,.086,'accent',.005)
        box('Roof panel',(.265,s*.267,h+.262),(.615,.221,.081),'accent',.019,(0,.056,0))
        if not jp:
            gills(-.418 if not ru else -.129,(1.269 if cn else .866 if ru else 1.177)*s,1.339 if cn else 2.077 if ru else 2.213,.501,.492,5,.041 if not cn else -.01)
        else:
            box('Tail vent',(.622,.593*s,1.489),(.413,.08,.18),'dark',.014)
            for j in range(4):box('Slat',(.484+.085*j,.637*s,1.496),(.04,.03,.153),'metal',.005,(0,.33,0))
    hatch(1.919,0,1.802 if jp else 1.996,.495,.304,'shade',.406 if not jp else .062)
    for s in both:
        beam('Pillar',(nose+1.118,w*.735*s,1.258),(nose+1.127,w*.526*s,1.756),.063,.074,'shade')
        for start,end in zip(cab,cab[1:]):
            beam('Sill rail',*((x,s*ww,b+.103) for x,ww,b,t in (start,end)),.039,.043,'shade',.003)
        for i in range(4):
            box('Hazard marker',(1.118+i*.039,w*.845*s,1.167),(.019,.02,.106),'a9905d',0,(0,.365,0))
        beam('Tapered drip rail',(nose+.94,w*.735*s,1.154),(top-.087,w*.989*s,1.332),.039,.045,'shade',.005)
        if jp:
            side('Cheek',[(nose+.5,.97),(-1,1.68),(.8,1.67),(-.44,.86)],s*.4,s*.59,'body')
            star(-.29,.595*s,1.42,.182,'Y')
            side('Stripe',[(-2.23,.75),(-1.71,.75),(-1.23,1.19),(-1.74,1.19)],s*.44,s*.55,'accent')
            beam('Runner',(-2.54,s*.94,.085),(.93,s*.94,.085),.11,.13,'dark')
            beam('Ski',(-2.54,s*.94,.085),(-2.83,s*.94,.19),.11,.13,'metal')
            for x in (-1.89,.36):
                beam('Leg',(x,.94*s,.1),(x+.23,.33*s,.84),.107,.091,'dark')
        elif ru:
            foil(s,[(.46,-1.21,1.24,1.57,.32),(1.56,-.77,.72,1.37,.19),(2.36,-.15,.59,1.21,.12)])
            foil(s,[(2.04,-.41,.67,1.28,.159),(2.42,-.16,.61,1.21,.14)],'accent')
            skin('Turbine',[(-1.26,.29,1.38,2.03,.83*s),(-.74,.39,1.32,2.13,.86*s),(1.38,.35,1.35,1.96,.86*s),(1.87,.27,1.43,1.88,.81*s)],'shade')
            for x in (-1.27,1.88):
                box('Vent',(x,.822*s,1.68),(.046,.43,.379),'black')
                for i in range(3):box('Slat',(x+.03*(1 if x>0 else -1),.82*s,1.56+i*.12),(.035,.42,.041),'metal')
            box('Band',(.57,.88*s,1.71),(.46,.83,.763),'accent',.143)
            rudder(s,3.37,4.28,.76,1.52,.94,.12,.53)
            foil(s,[(0,3.39,4.58,1.54,.097),(.95,3.59,4.67,1.51,.074)])
        elif cn:
            for i in range(4):
                box('Window',(-1.14+.54*i,.966*s,1.67),(.47,.041,.38),'glass',.032)
            box('Door',(-1.58,s*.95,1.38),(.338,.062,1.17),'accent')
            for x in (-.7,.36):
                box('Door track',(x,.97*s,1.22),(.036,.046,.87),'shade',.007)
            skin('Sponson',[(-1.32,.31,.67,1.19,1.26*s),(-.92,.48,.56,1.33,1.26*s),(1.23,.46,.61,1.36,1.26*s),(1.67,.29,.73,1.23,1.26*s)])
            box('Band',(.8,s*1.26,1),(.37,.98,.827),'accent',.152)
            box('Running lights',(-.24,s*1.744,1.01),(.75,.04,.055),'glow')
            box('Rear vent',(1.68,1.26*s,.98),(.04,.428,.32),'dark')
        else:
            skin('Pod',[(-1.37,.45,1.16,2.01,1.18*s),(-.82,.616,.95,2.22,1.18*s),(.86,.585,.96,2.18,1.18*s),(1.31,.398,1.17,2,1.18*s)],'body',.04,.244)
            foil(s,[(.62,-1.028,.587,1.437,.241),(1.696,-.419,.596,1.284,.082),(2.296,.038,.51,1.107,.052)])
            beam('Tip trim',(.055,s*2.285,1.131),(.476,s*2.285,1.131),.092,.063,'accent')
            for x in (-1.37,1.325):
                box('Vent',(x,s*1.18,1.57),(.09,.805,.623),'black',.031)
                for i in range(5):box('Vane',(x*1.045,s*1.18,1.36+.11*i),(.04,.72,.032),'metal')
            beam('Band',(-.37,s*1.786,1.16),(.31,s*1.786,2.01),.084,.39,'accent')
            for jump in (-.208,.208):
                beam('Edging',(-.37+jump,s*1.813,1.16),(.31+jump,s*1.813,2.01),.028,.041,'white',.004)
            box('Stripe',(.31,s*1.18,2.202),(.42,.909,.046),'accent')
            star(-.57,s*1.803,1.62,.191,'Y')
        if not jp:
            my=1.27 if cn else .86
            beam('Strut',(.62,.58*s,.89),(.91,my*s,.261),.094,.108,'metal')
            wheel(.91,my*s,.266)
    if not jp:
        rod('Nose leg',(nose+.81,0,.87),(nose+.94,0,.18),.067)
        wheel(nose+.94,0,.181)
    if not ru:
        side('Fin',[(3.38,1.43),(4.47,1.57),(4.89,2.73),(4.44,2.73)],-.098,.098)
        side('Stripe',[(4.04,2.17),(4.72,2.17),(4.8,2.39),(4.19,2.39)],-.11,.11,'accent')
        fan((tail,0,1.5),.56,0,False,True,8)
        if jp:
            for s in both:
                for k in both:beam('Tail cage',(tail+s*.73,0,1.49),(tail,0,1.49+.74*k),.156,.077,'body')
        hull('Band',[(2.82,.238,1.23,1.685),(3.14,.225,1.25,1.68)],'accent')
    skin('Cowling',[(-1.21,.24,h-.19,h+.07),(-.51,.55,h-.16,h+.29),(.83,.49,h-.12,h+.21),(1.37,.37,h-.28,h-.04)],'shade')
    for s in both:
        for i in range(6):box('Vent',(-.39+i*.166,.457*s,h+.12),(.091,.145,.161),'dark')
    rod('Mast',(0,0,h+.15),(0,0,h+(.917 if ru else .565)),.113,'metal')
    for z,radius in [(h+.282,.236),(h+.389,.163)]:
        cyl('Mast collar',(0,0,z),radius,.071,'dark','Z',16,.01)
    for i in range(8):
        a=tau*i/8
        rod('Hub link',(.194*cos(a),.194*sin(a),h+.274),(.277*cos(a+.17),.277*sin(a+.17),h+.483),.021,'metal',7)
    rotor(h+.556,3.56,5 if cn else 3 if jp else 4)
    if ru:rotor(h+.957,3.56,4,2)
    optic(nose+.168,0,.723,.189)
    emitter(-1.811 if cn else -.957 if ru else -2.419 if jp else -1.804,1.27 if cn else 1.66 if ru else .51 if jp else 1.19,.917 if cn else .993 if ru else .783 if jp else .964,.233 if not jp else .152)


