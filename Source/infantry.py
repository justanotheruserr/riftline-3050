"""3050 field infantry. Run with Blender --background --python infantry.py."""
from pathlib import Path
import sys

source = Path(__file__).resolve().parent
sys.path.insert(0, str(source))
from forms import *

roles = dict(I1="Rifleman", I2="Rocketeer", I3="Sniper", I4="Assassin", I5="Engineer")


def oval(p, size, paint='body', pitch=0, detail=10):
    ball('Curve',p,size,paint,(0,pitch,0),detail,6)


def section(p, a,b, angle, n=12, curve=.72):
    points=[]
    for i in range(n):
        t=tau*(i+.5)/n
        x=copysign(abs(cos(t))**curve,cos(t))*a
        y=copysign(abs(sin(t))**curve,sin(t))*b
        points.append((p[0]+x*cos(angle)-y*sin(angle),p[1]+x*sin(angle)+y*cos(angle),p[2]))
    return points


def shell(profile, paint, angle=0, curve=.72, n=12):
    loft('Contour',[section((x,y,z),a,b,angle,n,curve) for x,y,z,a,b in profile],paint,0,True)


def sweep(start,end,profile,paint,n=10):
    start,end=Vector(start),Vector(end)
    rotation=(end-start).to_track_quat('Z','Y').to_matrix()
    loops=[]
    cloth = paint=='shade' and len(profile)>6
    if cloth:
        paint='fabric'
        n=16
        dense=[]
        for (t,a,b),(u,c,d) in zip(profile,profile[1:]):
            steps=max(1,round((u-t)*25))
            for index in range(steps):
                s=index/steps
                dense.append((t+(u-t)*s,a+(c-a)*s,b+(d-b)*s))
        profile=dense+profile[-1:]
    for t,a,b in profile:
        ring=section((0,0,0),a,b,0,n,.89)
        if cloth:
            for i,(x,y,z) in enumerate(ring):
                angle=tau*i/n
                phase=39*t+2.2*sin(angle+.9)+.8*cos(3*angle-6*t)
                fold=.047*sin(phase)+.035*cos(phase*1.51)+.027*cos(angle*5+t*2)
                ring[i]=(x*(1+fold),y*(1+fold),.008*cos(angle*2+t*7))
        loops.append(transform(ring,start.lerp(end,t),rotation))
    loft('Fabric',loops,paint,0,True)


def leg(sign,bulk,alien,role):
    step={'I1':.167,'I2':.206,'I3':.178,'I4':.238,'I5':.128}[role]
    hip=Vector((.018+sign*.048,.114*sign,1.039))
    knee=Vector((-.103+sign*step*.68,sign*.163,.582))
    ankle=Vector((.032+step*sign,.182*sign,.129))
    group('Leg_L' if sign<0 else 'Leg_R',hip)
    sweep(hip,knee,[(-.068,.094,.095),(.071,.127,.116),(.25,.124,.117),(.51,.114,.103),(.68,.089,.087),(.76,.098,.092),(.81,.09,.086),(.885,.096,.089),(1.09,.079,.076)],'shade',12)
    sweep(hip,knee,[(.195,.129,.122),(.209,.134,.126),(.318,.134,.126),(.327,.13,.121)],'dark')
    outer=hip.lerp(knee,.46)+Vector((-.021,sign*.098,0))
    for i in range(2):
        t=.678+i*.125
        sweep(hip,knee,[(t-.042,.096,.089),(t,.106,.098),(t+.023,.101,.093)],'shade')
    shell([(outer.x-.041,outer.y,.692,.059,.026),(outer.x-.017,outer.y,.749,.094,.043),(outer.x+.024,outer.y,.868,.09,.039),(outer.x+.03,outer.y,.882,.077,.035)],'body')
    box('Pocket lid',(outer.x+.011,outer.y+.033*sign,.843),(.17,.028,.068),'shade',.009,(0,.22,0))
    box('Pocket clip',(outer.x+.006,outer.y+.049*sign,.813),(.048,.022,.043),'metal',.006)
    oval(knee,(.094,.083,.091),'shade')
    oval(knee+Vector((-.063,0,.005)),(.049,.081,.085),'dark')
    shell([(knee.x-.091,knee.y,.509,.024,.049),(knee.x-.101,knee.y,.551,.042,.078),
           (knee.x-.109,knee.y,.611,.039,.082),(knee.x-.082,knee.y,.677,.033,.067)],'body',0,.61)
    beam('Pad seam',(knee.x-.151,knee.y-.041,.608),(knee.x-.151,knee.y+.041,.608),.009,.007,'shade',0)
    sweep(knee,ankle,[(-.055,.084,.075),(.08,.095,.087),(.168,.084,.079),(.29,.099,.088),(.409,.101,.087),(.566,.084,.072),(.69,.071,.068),(.761,.081,.078),(.815,.073,.069),(1,.069,.059)],'shade',12)
    sweep(knee,ankle,[(.146,.087,.081),(.179,.094,.09),(.242,.103,.093),(.263,.093,.079)],'dark')
    shin=knee.lerp(ankle,.484)
    sweep(knee+Vector((-.061,0,0)),ankle+Vector((-.06,0,0)),[(.237,.035,.059),(.276,.046,.072),(.601,.034,.054),(.714,.018,.043)],'body')
    sweep(knee,ankle,[(.566,.088,.081),(.615,.084,.077)],'dark')
    x,y,z=ankle
    yaw=.24*sign
    def boot(profile,material):
        shell([(x+d*cos(yaw)+(knee.x-x)*max(0,h-z)/(.582-z),y+d*sin(yaw)+(knee.y-y)*max(0,h-z)/(.582-z),h,w,r) for d,h,w,r in profile],material,yaw,.67)
    boot([(-.067,0,.162,.074),(-.067,.043,.173,.081),(-.064,.056,.169,.079)],'black')
    boot([(-.065,.045,.164,.077),(-.069,.082,.163,.081),(-.047,.114,.137,.078),(-.007,.15,.091,.074),(.001,.207,.091,.087),(0,.264,.098,.093)],'dark')
    boot([(0,.211,.097,.091),(0,.222,.104,.096),(0,.256,.104,.096),(0,.266,.098,.09)],'body')
    boot([(-.132,.037,.122,.092),(-.129,.072,.124,.094),(-.129,.101,.107,.091),(-.121,.124,.091,.088),(-.103,.132,.062,.072)],'dark')
    if not alien:
        for index in range(8):
            along=-.212+index*.04
            box('Outsole',(x+along*cos(yaw),y+along*sin(yaw),.017),(.026,.154 if index in (0,7) else .168,.034),'rubber',.004,(0,0,yaw))
        boot([(-.069,.038,.172,.088),(-.069,.049,.171,.089)],'rubber')
        for j in (-1,1):
            cyl('Knee pivot',(knee.x-.103,knee.y+j*.076,.595),.028,.014,'dark','Y',10,.003)
            cyl('Snap',(knee.x-.103,knee.y+j*.084,.595),.015,.006,'metal','Y',8,0)
    for row in range(3):
        box('Strap',(x-.096+.009*row,y-.018*sign,.133+.024*row),(.025,.108,.013),'shade',.004,(0,.289,yaw))
    if alien:
        for toe in (-1,1):
            rod('Claw',(x-.147,y+toe*.047,.081),(x-.335,y+toe*.062,.013),.041,'accent',7,.006)
        rod('Spur',shin,(shin.x+.231,shin.y,shin.z+.134),.069,'accent',8,.003)
    group()


def head(faction,role):
    if faction=='AX':
        oval((-.166,0,1.971),(.152,.128,.171),'dark',-.21,16)
        shell([(-.153,0,1.979,.176,.149),(-.094,0,2.087,.213,.163),(.079,0,2.179,.181,.119),(.261,0,2.202,.009,.006)],'body',0,.97,16)
        for sign in (-1,1):
            oval((-.294,.068*sign,1.983),(.039,.04,.056),'glow',.273)
            rod('Mandible',(-.191,.091*sign,1.932),(-.353,.051*sign,1.834),.056,'accent',8,.004)
            rod('Antenna',(-.134,.098*sign,2.074),(.224,.198*sign,2.24),.056,'accent',8,.003)
        return
    oval((-.181,0,1.963),(.141,.117,.143),'dark',-.097,16)
    shell([(-.207,0,1.824,.067,.062),(-.215,0,1.846,.089,.083),(-.221,0,1.905,.097,.104),(-.231,0,1.94,.101,.101)],'shade')
    shell([(-.158,0,1.986,.161,.136),(-.17,0,2.015,.169,.145),(-.167,0,2.04,.163,.143),(-.171,0,2.09,.124,.113),(-.156,0,2.116,.074,.062),(-.151,0,2.121,.027,.022)],'body',0,.81,24)
    shell([(-.17,0,1.993,.169,.144),(-.17,0,2.005,.173,.148)],'rubber',0,.81,24)
    box('Bridge',(-.332,0,2.032),(.042,.069,.06),'dark',.009,(0,.31,0))
    box('Brow',(-.355,0,2.039),(.018,.044,.037),'metal',.004,(0,.31,0))
    box('Inset',(-.365,0,2.04),(.012,.032,.024),'black',.002,(0,.31,0))
    oval((-.279,0,1.966),(.073,.132,.071),'black',-.153,16)
    oval((-.309,0,1.967),(.049,.115,.05),'glass',-.153,16)
    for sign in (-1,1):
        beam('Illuminated display',(-.359,0,1.956),(-.34,sign*.089,1.978),.012,.009,'glow',.002)
        oval((-.184,sign*.115,1.96),(.078,.034,.089),'body')
        beam('Cheek',(-.297,sign*.078,1.862),(-.196,sign*.121,1.95),.029,.035,'body',.007)
        cyl('Receiver',(-.161,sign*.142,1.969),.056,.031,'dark','Y',12,.004)
        cyl('Insignia',(-.161,sign*.161,1.969),.043,.012,'shade','Y',12,.002)
        cyl('Seal',(-.161,sign*.17,1.969),.028,.009,'black','Y',12,.002)
        for j in (-1,0,1):
            box('Slot',(-.161,sign*.175,1.969+.011*j),(.034,.004,.004),'metal',0)
        beam('Rail',(-.263,.133*sign,2.03),(-.082,.143*sign,2.036),.013,.032,'dark',.003)
        for j in range(6):
            box('Ridge',(-.239+.025*j,sign*(.141+j*.001),2.033),(.013,.011,.029),'shade',.002)
        cyl('Filter',(-.277,.087*sign,1.891),.034,.032,'black','Y',12,.003)
        cyl('Outer ring',(-.277,.104*sign,1.891),.027,.012,'metal','Y',12,.002)
        cyl('Inner ring',(-.277,.111*sign,1.891),.021,.006,'dark','Y',12,0)
    for row in range(3):
        box('Mask rib',(-.312-row*.004,0,1.862+.017*row),(.019,.093,.009),'dark',.002)
    if faction=='US':
        oval((-.299,0,2.028),(.072,.136,.023),'body')
        beam('Band',(-.269,0,2.104),(-.079,0,2.119),.056,.017,'accent',.004)
    elif faction=='CN':
        for sign in (-1,1):
            beam('Band',(-.332,sign*.044,2.028),(-.174,sign*.135,2.042),.034,.028,'accent',.008)
        oval((-.043,0,2.028),(.107,.127,.065),'body',.222)
    elif faction=='JP':
        rod('Aerial',(-.115,.127,1.952),(-.044,.143,2.169),.016,'body',7,.008)
    else:
        box('Crest',(-.298,0,2.047),(.078,.224,.053),'body',.016)
        box('Strip',(-.337,0,2.05),(.014,.122,.022),'accent',.003)


def torso(faction,role,bulk):
    shell([(.011,0,.962,.127,.162),(.021,0,1.044,.158,.199),(.015,0,1.127,.154,.185),(-.004,0,1.269,.144,.17),(-.046,0,1.436,.16,.192),(-.077,0,1.602,.171,.237),(-.089,0,1.731,.116,.178),(-.101,0,1.774,.095,.094)],'shade',0,.947,16)
    shell([(-.093,0,1.646,.093,.11),(-.137,0,1.802,.102,.099),(-.178,0,1.89,.094,.081)],'dark')
    for i in range(3):
        z=1.726+.036*i
        oval((-.126,0,z),(.131,.135,.041),'shade',.022*i)
    for i in range(3):
        x=-.012-i*.018
        z=1.205+i*.073
        shell([(x,0,z,.146,.164),(x,0,z+.022,.152,.174),(x-.013,0,z+.088,.158,.179)],'body')
    shell([(-.063,0,1.413,.151,.178),(-.078,0,1.493,.17,.204),(-.09,0,1.594,.181,.224),(-.082,0,1.671,.154,.229),(-.103,0,1.737,.122,.142)],'dark')
    shell([(-.149,0,1.424,.081,.132),(-.159,0,1.491,.114,.181),(-.172,0,1.578,.119,.209),(-.158,0,1.66,.104,.193),(-.159,0,1.701,.079,.147)],'body',0,.56)
    shell([(.008,0,1.108,.16,.194),(.004,0,1.132,.169,.196),(.002,0,1.197,.163,.194)],'dark')
    box('Buckle',(-.166,0,1.154),(.037,.108,.067),'metal',.01)
    for sign in (-1,1):
        beam('Trim',(-.289,.006*sign,1.552),(-.262,.129*sign,1.597),.018,.027,'accent',.004)
        beam('Harness',(-.218,.135*sign,1.675),(-.072,.162*sign,1.738),.053,.036,'shade',.008)
        beam('Harness',(-.225,.144*sign,1.688),(-.263,.164*sign,1.504),.056,.031,'shade',.007)
        box('Clip',(-.264,.152*sign,1.631),(.029,.067,.036),'metal',.006)
        for x,y in [(-.083,.179),(.039,.207),(.141,.127)]:
            box('Pouch',(x,y*sign,1.132),(.097,.071,.13),'shade',.019)
            box('Flap',(x,(y+.031)*sign,1.159),(.093,.019,.048),'dark',.005)
        for row in range(2):
            box('Webbing',(-.174,.082*sign,1.413-row*.058),(.083,.161,.045),'dark',.009)
    shell([(.008,0,.954,.13,.183),(.016,0,.988,.151,.214),(.009,0,1.055,.168,.213),
           (.003,0,1.109,.161,.201)],'shade',0,.8)
    for sign in (-1,1):
        beam('Webbing',(-.137,.136*sign,1.121),(-.155,.057*sign,.961),.038,.025,'dark',.004)
        beam('Webbing',(.144,.126*sign,1.119),(.153,.048*sign,.968),.036,.025,'dark',.004)
    shell([(-.118,0,.926,.032,.053),(-.139,0,.99,.044,.093),(-.149,0,1.075,.042,.106),
           (-.146,0,1.109,.028,.087)],'shade',0,.6)
    shell([(-.084,0,1.627,.154,.306),(-.088,0,1.714,.137,.25),(-.1,0,1.772,.11,.139)],'shade')
    shell([(-.109,0,1.722,.166,.185),(-.115,0,1.757,.156,.177),(-.117,0,1.798,.141,.162),(-.125,0,1.821,.136,.145)],'dark')
    if faction!='AX':
        for sign in (-1,1):
            beam('Chest strap',(-.247,.121*sign,1.686),(-.294,.129*sign,1.573),.048,.026,'fabric',.004)
            beam('Chest strap',(-.294,.129*sign,1.573),(-.249,.129*sign,1.43),.048,.026,'fabric',.004)
            box('Fastener',(-.296,.128*sign,1.568),(.017,.053,.047),'dark',.003)
            box('Clasp',(-.305,.128*sign,1.574),(.011,.039,.012),'metal',.002)
            for i in range(2):
                y=sign*(.043+i*.088)
                x=-.215+i*.024
                box('Carrier',(x,y,1.345),(.074,.084,.197),'fabric',.009,(0,-.136,0))
                box('Lid',(x-.036,y,1.403),(.018,.082,.063),'shade',.005,(0,-.14,0))
                box('Loop',(x-.045,y,1.364),(.013,.022,.084),'dark',.002,(0,-.14,0))
                box('Tab',(x-.051,y,1.332),(.013,.027,.017),'metal',.002)
        for i in range(3):
            box('Panel',(-.286,0,1.613+i*.017),(.018,.122,.01),'shade',.002,(0,.29,0))
    head(faction,role)


def arm(sign,faction,role,hand):
    shoulder=Vector((-.081+.067*sign,.245*sign,1.637))
    hand=Vector(hand)
    elbow=(shoulder+hand)*.5
    span=(shoulder-hand).length
    bend=Vector((.11,sign*.42,-1))
    axis=(shoulder-hand).normalized()
    elbow+=(bend-axis*bend.dot(axis)).normalized()*sqrt(max(.012,.383**2-(span*.5)**2))
    sweep(shoulder,elbow,[(-.15,.073,.07),(.041,.114,.098),(.21,.11,.101),(.4,.09,.087),(.58,.094,.083),(.746,.078,.071),(.816,.081,.075),(.882,.072,.068),(1,.069,.069)],'shade',12)
    sweep(elbow,hand,[(-.11,.066,.063),(.061,.077,.074),(.154,.071,.068),(.262,.079,.074),(.5,.071,.061),(.745,.053,.054),(.866,.055,.054),(1,.047,.047)],'shade',12)
    oval(shoulder,(.114,.105,.096),'dark')
    pad=shoulder+Vector((0,.036*sign,.034))
    shell([(pad.x,.292*sign,1.551,.111,.075),(pad.x,.288*sign,1.576,.129,.09),
           (pad.x,.277*sign,1.69,.122,.093),(pad.x,.265*sign,1.72,.114,.088),
           (pad.x,.241*sign,1.747,.081,.082)],'body',0,.49,16)
    shell([(pad.x,.292*sign,1.553,.12,.084),(pad.x,.289*sign,1.569,.133,.092)],'dark',0,.51)
    shell([(pad.x,.291*sign,1.574,.132,.091),(pad.x,.289*sign,1.583,.133,.093)],'accent',0,.51)
    box('Patch',(pad.x,sign*.372,1.645),(.127,.018,.077),'fabric',.005)
    for edge in (-1,1):
        cyl('Stud',(pad.x+edge*.082,sign*.362,1.69),.009,.022,'metal','Y',8,0)
    for i in (-1,0,1):
        box('Patch stripe',(pad.x+i*.027,sign*.383,1.645),(.011,.006,.047),'accent',0,(0,.278,0))
    sweep(shoulder,elbow,[(.55,.096,.089),(.602,.101,.093),(.621,.097,.087)],'dark')
    sweep(shoulder,elbow,[(.702,.087,.079),(.732,.094,.082),(.773,.085,.074)],'shade')
    if faction=='AX':
        rod('Crest',pad,pad+Vector((.276,.106*sign,.186)),.09,'accent',10,.002)
    oval(elbow,(.08,.079,.077),'fabric')
    sweep(elbow,hand,[(.191,.076,.071),(.241,.083,.081),(.466,.08,.076),(.744,.061,.064),(.78,.053,.057)],'body')
    sweep(elbow,hand,[(.69,.065,.066),(.744,.064,.064)],'dark')
    sweep(elbow,hand,[(.285,.084,.083),(.358,.086,.083)],'shade')
    sweep(elbow,hand,[(.427,.083,.079),(.49,.083,.079)],'accent')
    oval(hand,(.071,.055,.067),'dark',-.14)
    for i in range(4):
        x=hand.x-.046+i*.027
        y=hand.y+.011*sign
        z=hand.z-.044+.008*abs(i-1)
        sweep((x,y,z),(x-.012,y-sign*.061,z+.035),[(0,.014,.019),(.39,.015,.018),(.76,.015,.016),(1,.01,.01)],'shade',7)
    oval(hand+Vector((-.028,-sign*.039,.014)),(.054,.023,.025),'dark',.447)
    oval(hand+Vector((0,sign*.047,.013)),(.047,.011,.031),'body')


def pack(role,alien):
    width=.147 if role=='I1' else .184
    if role=='I4':
        for side in (-1,1):
            shell([(.341,.204*side,.723,.041,.119),(.196,.136*side,1.226,.071,.161),(.131,.116*side,1.644,.11,.135),(.044,.091*side,1.761,.092,.061)],'shade')
        return
    shell([(.153,0,1.244,.078,width*.8),(.164,0,1.302,.107,width),(.151,0,1.569,.131,width),(.11,0,1.708,.108,width*.9),(.113,0,1.735,.074,width*.7)],'body',0,.42)
    for sign in (-1,1):
        beam('Pack trim',(.273,sign*width*.66,1.315),(.259,sign*width*.66,1.649),.029,.037,'dark',.006)
    box('Pack flap',(.244,0,1.634),(.064,width*1.8,.088),'shade',.016)
    for sign in (-1,1):
        box('Clasp',(.277,.085*sign,1.604),(.021,.044,.047),'metal',.006)
    if role=='I5':
        for sign in (-1,1):
            cyl('Tank',(.144,sign*.205,1.49),.063,.337,'accent','Z',12,.009)
            cyl('Cap',(.144,sign*.205,1.664),.047,.039,'mint','Z',10,.004)
        for a,b in [(.161,.045),(.045,.161)]:
            box('Repair',(.288,0,1.544),(.038,a,b),'mint',.006)
    else:
        for i in range(4):
            box('Pack webbing',(.281,0,1.398+.041*i),(.013,.17,.022),'shade',.004)
    if role=='I3':
        for sign in (-1,1):
            shell([(.371,.124*sign,.639,.042,.129),(.284,.139*sign,1.119,.049,.121),(.233,.149*sign,1.349,.069,.135),(.159,.128*sign,1.661,.126,.141),(.047,.114*sign,1.788,.084,.071)],'shade')
    if alien:
        for row in range(3):
            rod('Spur',(.183,0,1.31+.126*row),(.442,0,1.513+.136*row),.086,'accent',8,.004)


def equipment(role):
    if role=='I4':
        for sign in (-1,1):
            y=sign*.344
            rod('Grip',(-.537,y,.991),(-.571,y,1.234),.025,'dark',8)
            rod('Prism',(-.564,y,1.213),(-.872,y*1.33,1.552),.044,'glow',5,.002)
            rod('Guard',(-.615,y,1.191),(-.516,y,1.237),.025,'accent',8)
        marker('Fire_C',(-.877,0,1.554))
        return [(-.557,-.344,1.125),(-.557,.344,1.125)]
    if role=='I2':
        y=.216
        z=1.849
        rod('Orbital pod',(.376,y,z),(-.84,y,z),.124,'body',12,.098)
        for x,r in [(.333,.135),(-.761,.113),(-.407,.116)]:
            cyl('Clamp',(x,y,z),r,.059,'dark','X',10,.005)
        cyl('Core',(-.841,y,z),.073,.026,'accent','X',12,.003)
        cyl('Glow',(-.861,y,z),.045,.019,'glow','X',12,0)
        beam('Cradle',(-.583,y,z),(-.577,.083,1.633),.059,.048,'shade')
        rod('Handle',(-.392,y,z),(-.392,y,1.567),.03,'dark',7)
        marker('Fire_C',(-.884,y,z))
        return [(-.583,.083,1.656),(-.395,.216,1.636)]
    z={'I1':1.492,'I3':1.649,'I5':1.367}[role]
    y=.101
    length={'I1':.949,'I3':1.355,'I5':.833}[role]
    hull('Pulse',[(-.742,.052,z-.053,z+.063,y),(-.603,.063,z-.067,z+.082,y),(-.289,.054,z-.067,z+.076,y),(-.187,.042,z-.056,z+.026,y)],'dark',.007)
    beam('Inlay',(-.714,y,z+.056),(-.394,y,z+.073),.082,.028,'body',.006)
    rod('Grip',(-.39,y,z),(-.361,y,z-.167),.031,'dark',7)
    rod('Tip',(-.723,y,z),(-length,y,z),.042,'shade',10,.032)
    if role=='I5':
        for sign in (-1,1):
            beam('Fork',(-.721,y+sign*.039,z),(-.901,y+sign*.112,z+.043),.046,.044,'body')
        oval((-.848,y,z),(.053,.054,.054),'mint')
    else:
        cyl('Flash',(-length,y,z),.048,.104,'dark','X',10,.003)
        cyl('Glint',(-length-.056,y,z),.029,.012,'glow','X',10,0)
        if role=='I3':
            rod('Orb',(-.388,y,z+.094),(-.676,y,z+.094),.044,'body',12,.059)
            cyl('Lens',(-.683,y,z+.094),.044,.02,'glow','X',12,0)
    marker('Fire_C',(-length-.079,y,z))
    return [(-.633,.065,z-.057),(-.369,y,z-.099)]


def build(faction,role):
    alien=faction=='AX'
    torso(faction,role,1)
    pack(role,alien)
    hands=equipment(role)
    for sign,hand in zip((-1,1),hands):
        leg(sign,1,alien,role)
        arm(sign,faction,role,hand)


def export():
    import forms
    selection=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    sys.argv=[sys.argv[0],'--','SKIP']
    from build import assemble,out
    for faction in paints:
        for role,label in roles.items():
            uid=faction+'-'+role
            if selection and uid not in selection:
                continue
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bpy.context.preferences.filepaths.save_version=0
            forms.reset(faction)
            forms.palette['fabric']={'US':'625846','RU':'434b56','CN':'374438','JP':'585861','AX':'331f4a'}[faction]
            build(faction,role)
            groups=assemble(dict(id=uid,name=label))
            for screen in bpy.data.screens:
                for area in screen.areas:
                    if area.type=='VIEW_3D':
                        area.spaces.active.region_3d.view_distance=4.3
            tris=sum(len(face.vertices)-2 for obj in groups.values() for face in obj.data.polygons)
            print('UNIT',uid,tris,list(groups),flush=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(out/'Blender'/(uid+'.blend')),compress=True,copy=True)
            bpy.ops.export_scene.gltf(filepath=str(out/'GLB'/(uid+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)


if __name__=='__main__':
    export()
