"""Jeep variants for Vehicle Atlas 3050."""
from forms import *
import forms


def wheel(faction, axle, handed, radius):
    center = (axle, handed * .99, radius)
    group(('Front' if axle < 0 else 'Rear') + ('_L' if handed < 0 else '_R'), center)
    depth = .48 if faction != 'RU' else .52
    shoulder = radius - .032
    size = 28
    sections = []
    for lateral, ratio in [(-.5,.78),(-.47,.89),(-.29,1),(.29,1),(.47,.89),(.517,.78),(.5,.586)]:
        sections.append([(axle + shoulder * ratio * sin(tau * index / size),
                          handed * (.99 + lateral * depth),
                          radius - shoulder * ratio * cos(tau * index / size))
                         for index in range(size)])
    loft('Balloon tire', sections, 'rubber', 0, True)
    for tread in range(size):
        angle = tau * tread / size
        for lane in (-1, 1):
            pad = []
            for distance, scale in ((radius - .101, 1), (radius, .88)):
                loop = []
                for tangential, lateral in [(-.078,.011),(.017,.011),(.065,.122),(.031,.127),(.075,.214),(-.023,.22)]:
                    offset=tangential*scale + lane*.027
                    theta=angle+offset/radius
                    loop.append((axle + sin(theta) * distance,
                                 center[1] + lane * lateral * depth / .48,
                                 radius - cos(theta) * distance))
                pad.append(loop)
            loft('Grip',pad,'292c31' if tread%3 else '24272b')
        box('Shoulder lug',(axle+sin(angle)*radius*.877,handed*(.99+.488*depth),radius-cos(angle)*radius*.877),
            (.062,.034,.092),'2c2e32',0,(0,-angle,0))
    surface = .99 + depth / 2
    for outward, ratio, material_name, segments in [(-.008,.59,'black',28),(.008,.554,'metal',24),
                                                      (.019,.482,'black',24),(.033,.23,'dark',12),
                                                      (.056,.137,'metal',12)]:
        cyl('Wheel hub', (axle, handed*(surface+outward), radius), radius*ratio, .024, material_name, 'Y', segments, 0)
    ring('Sidewall lip',(axle,handed*(surface+.012),radius),radius*.715,.008,'37393b','Y',28,4)
    ring('Bead lock',(axle,handed*(surface+.029),radius),radius*.527,.009,
         '875339' if faction=='RU' else '514d46' if faction=='US' else '4c555a','Y',24,5)
    cyl('Hub cap',(axle,handed*(surface+.066),radius),radius*(.363 if faction=='RU' else .151),.024,'3e4144','Y',12,0)
    cyl('Retainer',(axle,handed*(surface+.082),radius),radius*(.282 if faction=='RU' else .109),.011,'26292a','Y',12,0)
    for i in range(9):
        angle=.711+i*.051
        box('Molded sidewall lettering',(axle+sin(angle)*radius*.771,handed*(surface+.008),radius+cos(angle)*radius*.771),
            (.013,.009,.021 if i%3 else .027),'424344',0,(0,angle,0))
    for spoke in range(10):
        angle=tau*spoke/10
        box('Dish spoke',(axle+radius*.355*sin(angle),handed*(surface+.039),radius+radius*.355*cos(angle)),
            (.051,.024,radius*.31),'metal' if faction=='JP' else '383a3d',0,(0,angle,0))
        for offset,ratio,pin in [(.048,.515,.011),(.056,.192,.014)]:
            cyl('Stud',(axle+radius*ratio*sin(angle),handed*(surface+offset),radius+radius*ratio*cos(angle)),
                pin*.82,.022,'858689','Y',6,0)
    group()


def repair(faction):
    organic=faction=='AX'
    for handed in (-1,1):
        center=handed*.415
        if organic:
            carapace('Cradle',[(.173,center,1.886,.047,.039),(.62,center,1.718,.253,.101),(.833,center,1.679,.363,.179),(1.336,center,1.742,.368,.19),(1.769,center,1.904,.26,.163),(2.098,center,2.241,.03,.039)],'accent')
            rod('Tether',(.375,center,1.148),(.789,center,1.748),.083,'shade',10,.134)
        else:
            beam('Cradle support',(1.215,handed*.552,1.251),(1.611,handed*.648,1.968),.167,.187,'shade',.031)
            beam('Cradle support',(.891,handed*.552,1.251),(.611,handed*.648,1.968),.167,.187,'shade',.031)
            box('Rack',(1.17,center,1.961),(1.439,.796,.166),'shade',.045)
            box('Outer rail',(1.164,.807*handed,2.075),(1.456,.121,.227),'body',.025)
            box('Light',(1.505,.875*handed,2.091),(.374,.019,.057),'mint',.004)
            box('Cradle',(1.756,center,2.172),(.208,.689,.443),'dark',.048)
            box('Charging light',(1.864,center,2.225),(.032,.384,.054),'mint',.01)
        level=2.143 if organic else 2.316
        group('Drone_L' if handed<0 else 'Drone_R',(1.201,center,level))
        if organic:
            ball('Pod',(1.208,center,level),(.471,.361,.299),'body')
            ball('Visor',(1.032,center,level+.089),(.331,.328,.26),'shade')
        else:
            hull('Pod',[(.792,.23,level-.144,level+.164,center),(.945,.33,level-.194,level+.291,center),(1.492,.324,level-.181,level+.269,center),(1.655,.265,level-.163,level+.136,center)],'body',.028)
            box('Visor',(.793,center,level+.04),(.133,.501,.381),'dark',.06)
            box('Panel',(1.205,center,level+.278),(.415,.413,.064),'shade',.019)
        for width,height in [(.237,.067),(.067,.237)]:
            box('Cross',(.716 if not organic else .699,center,level+.054),(.04,width,height),'mint',.004)
            box('Cross',(1.202,center,level+.321), (height,width,.036),'mint',.004)
        for side_sign in (-1,1):
            ball('Joint',(1.149,center+.246*side_sign,level-.094),(.153,.122,.139),'metal',n=10,rings=5)
            rod('Arm',(1.15,center+.251*side_sign,level-.1),(.74,center+.231*side_sign,level-.207),.078,'shade',8,.066)
            rod('Grip',(.745,center+.231*side_sign,level-.207),(.55,center+.117*side_sign,level-.138),.067,'metal',8,.029)
        group()


def build(faction,number):
    if faction=='AX':
        import alien_ground
        return alien_ground.build(number)
    forms.palette['glass']={'RU':'243039','JP':'182734','CN':'17282a','US':'233338'}[faction]
    make_human(faction)
    if faction in ('CN','RU'):
        hardtop(faction)
    field_details(faction)
    panel_work(faction)
    roles={'05A':turret,'05B':interceptor,'05C':jammer,'05D':barrier,'05F':repair}
    roles[number](faction)
    trim_kit(number, faction)


def running_gear(faction):
    radius = {'US':.57,'CN':.532,'JP':.544,'RU':.59}[faction]
    hull('Belly', [(-1.86,.52,.6,.88),(-1.34,.68,.44,1),(.96,.68,.43,1.03),(1.89,.53,.57,.98)],'dark',.02)
    for axle in (-1.34, 1.34):
        cyl('Axle', (axle, 0, radius), .095, 2, 'metal','Y',10,0)
        for handed in (-1,1):
            beam('Arm',(axle,.93*handed,.52),(axle*.68,.38*handed,.71),.144,.127,'dark')
            rod('Damper',(axle,.8*handed,.57),(axle,.56*handed,1.18),.072,'accent',8)
            wheel(faction, axle, handed, radius)


def side_plate(name, outline, half_width, thickness, material_name, bevel=.012):
    for handed in (-1,1):
        side(name,outline,handed*half_width,handed*(half_width+thickness),material_name,bevel)


def badge_star(handed):
    points=[]
    for index in range(10):
        radius=.192 if index % 2==0 else .081
        points.append((-.248 + radius*sin(index*pi/5), .925+radius*cos(index*pi/5)))
    side('White star',points,handed*.904,handed*.913,'white',0)


def arch(axle, faction):
    top=1.29 if faction=='RU' else 1.22
    if faction=='JP':
        path=[(-.702,.84),(-.57,1.055),(-.394,1.18),(-.092,top),(.218,top),(.492,1.116),(.609,.929),(.67,.713)]
    elif faction=='US':
        path=[(-.68,.96),(-.465,1.176),(-.336,top),(.365,top),(.621,.985),(.696,.797)]
    else:
        path=[(-.703,.924),(-.456,top),(.41,top),(.69,.991),(.694,.771)]
    paint='shade' if faction=='RU' else 'body'
    for width,thickness,drop,height,color in [(.57,.543,.0,.083,paint),(1.109,.053,-.018,.079,'rubber'),(1.156,.023,.025,.024,paint)]:
        profile=[(axle+x,z+drop+height) for x,z in path]+[(axle+x*.964,z+drop) for x,z in reversed(path)]
        side_plate('Wheel arch',profile,width,thickness,color,.005)
    for handed in (-1,1):
        for x,z in path[1:-1]:
            cyl('Arch rivet',(axle+x,1.185*handed,z+.037),.016,.017,'metal','Y',6,0)
        if axle>0:
            box('Mudguard',(axle+.672,handed*.977,.62),(.042,.371,.442),'rubber',.014,(0,-.13,0))


def lighting(faction):
    bumper = {'RU':-2.045, 'US':-2.016, 'JP':-2.02,'CN':-2.045}[faction]
    box('Front bumper',(bumper+.058,0,.794),(.17,1.42,.215),'dark',.05)
    box('Front intake',(bumper-.031,0,.821),(.027,.735,.127),'black',.007)
    for rise in (.787,.842):
        box('Intake slat',(bumper-.053,0,rise),(.02,.676,.016),'metal',0)
    box('Rear step',(1.93,0,.77),(.205,1.53,.17),'dark',.03)
    box('Rear intake',(2.037,0,.77),(.032,.83,.108),'black',.005)
    for index in range(8):
        box('Rear slat',(2.059,(index-3.5)*.094,.767),(.018,.024,.097),'metal',0)
    for handed in (-1,1):
        box('Light frame',(bumper+.064,.633*handed,1.081),(.178,.467,.176),'dark',.043)
        box('Lamp',(bumper-.027,.633*handed,1.086),(.04,.339,.055),'glow',.016)
        box('Bumper detail',(bumper-.034,.55*handed,.793),(.047,.153,.089),'metal',.012)
        box('Tail light frame',(2.022,.689*handed,1.056),(.119,.419,.173),'black',.03)
        box('Tail light',(2.088,.689*handed,1.069),(.02,.312,.06),'red',.006)
        box('Side step',(0,.899*handed,.569),(1.235,.178,.089),'metal',.019)
        box('Tint',(0,.964*handed,.58),(.92,.053,.051),'dark',.005)


def seated_crew(faction,seat,driver):
    from infantry import head, oval, shell, sweep
    forms.palette['fabric']='625846' if faction=='US' else '585861'
    cloth='fabric'
    strap='494339' if faction=='US' else '383942'
    shell([(.09,seat,1.003,.082,.124),(.076,seat,1.074,.135,.157),
           (.083,seat,1.18,.126,.151),(.076,seat,1.353,.141,.157),
           (.064,seat,1.459,.142,.186),(.047,seat,1.54,.103,.155),
           (.038,seat,1.586,.079,.079)],cloth,n=14)
    shell([(.067,seat,1.202,.138,.159),(.048,seat,1.232,.158,.161),
           (.037,seat,1.433,.164,.174),(.045,seat,1.518,.143,.167),
           (.051,seat,1.555,.086,.132)],'shade')
    cyl('Collar',(.038,seat,1.581),.093,.098,'rubber','Z',12,0)
    box('Breastplate',(-.102,seat,1.385),(.064,.227,.142),'body',.023,(0,-.105,0))
    box('Chest latch',(-.128,seat,1.308),(.032,.097,.061),'black',.009)
    box('Release',(-.145,seat,1.309),(.009,.053,.039),'metal',0)
    for sign in (-1,1):
        hip=(.093,seat+.091*sign,1.091)
        knee=(-.286,seat+.114*sign,1.075)
        ankle=(-.408,seat+.111*sign,.777)
        sweep(hip,knee,[(0,.069,.08),(.18,.089,.09),(.54,.084,.083),
                        (.85,.079,.074),(1.11,.064,.063)],cloth,10)
        sweep(knee,ankle,[(-.067,.061,.057),(.194,.079,.079),(.443,.072,.072),
                          (.71,.063,.069),(1,.049,.05)],cloth,9)
        oval(knee,(.081,.077,.079),'shade')
        box('Boot',(-.463,ankle[1],.746),(.19,.121,.119),'rubber',.021,(0,.19,0))
        rod('Boot cuff',ankle,(-.381,ankle[1],.855),.067,'dark',9,.073)
        webbing=[(.204,seat+.117*sign,1.468),(.078,seat+.123*sign,1.559),
                 (-.032,seat+.118*sign,1.539),(-.116,seat+.093*sign,1.45),
                 (-.139,seat+.042*sign,1.31),(-.051,seat+.133*sign,1.198)]
        for start,end in zip(webbing,webbing[1:]):
            beam('Harness',start,end,.046,.024,strap,0)
        box('Adjuster',(-.136,seat+.092*sign,1.443),(.023,.064,.044),'metal',.005)
        shoulder=(.058,seat+.176*sign,1.457)
        elbow=(-.057,seat+.213*sign,1.242 if driver else 1.233)
        grip=(-.309,seat+.142*sign,1.362) if driver else (-.246,seat+.135*sign,1.294)
        sweep(shoulder,elbow,[(-.151,.048,.057),(.102,.084,.084),(.41,.079,.075),
                              (.653,.064,.069),(.74,.069,.067),(1,.053,.055)],cloth)
        oval(shoulder,(.102,.082,.087),'body',-.32,12)
        box('Unit flash',(.049,seat+.256*sign,1.457),(.068,.012,.046),'accent',.004,(0,-.32,0))
        oval(elbow,(.077,.065,.065),'rubber')
        sweep(elbow,grip,[(0,.051,.053),(.18,.062,.069),(.497,.054,.051),(.9,.039,.041)],cloth)
        sweep(elbow,grip,[(.296,.064,.066),(.391,.067,.063),(.707,.052,.049)],'shade')
        sweep(elbow,grip,[(.71,.049,.049),(.835,.048,.049)],'black')
        oval(grip,(.051,.039,.057),'rubber',.276)
        for index in range(3):
            box('Grip', (grip[0]-.032,grip[1],grip[2]+(index-1)*.023),
                (.037,.068,.019),strap,0,(0,.207,0))
        oval((grip[0]+.011,grip[1]-.029*sign,grip[2]+.013),(.038,.022,.022),'dark')

    # Fit the infantry helmet and face gear to the cab clearance. The passenger
    # looks down at a terminal, while the driver looks just over the windscreen.
    parts=forms.buckets[forms.current]
    first=len(parts)
    head(faction,'I1')
    pose=Euler((0,.035 if driver else -.248,.047 if driver else -.18)).to_matrix()
    origin=Vector((-.019 if driver else .016,seat,1.693))
    for _,vertices,*detail in parts[first:]:
        vertices[:]=[origin+pose@((Vector(point)-Vector((-.181,0,1.963)))*.788) for point in vertices]
    if not driver:
        box('Terminal',(-.251,seat,1.291),(.038,.287,.198),'rubber',.012,(0,-.456,0))
        box('Readout',(-.231,seat,1.302),(.013,.24,.156),'glass',0,(0,-.456,0))
        for index in range(4):
            box('Signal',(-.24+.013*index,seat-.018,1.355-.026*index),
                (.009,.153-.019*index,.009),'glow' if not index else 'metal',0,(0,-.456,0))


def interior(faction):
    for handed in (-1, 1):
        yseat=handed*.392
        box('Seat slide',(0,yseat,.799),(.542,.437,.19),'rubber',.013)
        box('Seat',(0,yseat,.945),(.628,.518,.159),'dark',.049)
        box('Cushion',(.312,yseat,1.245),(.165,.496,.694),'rubber',.056,(0,.166,0))
        box('Head rest',(.383,yseat,1.641),(.178,.391,.229),'dark',.05)
        for edge in (-1,1):
            box('Webbing',(.224,yseat+edge*.173,1.275),(.027,.05,.563),'accent',.006,(0,.166,0))
        seated_crew(faction,yseat,handed<0)
    box('Dashboard',(-.573,0,1.243),(.236,1.365,.207),'dark',.026)
    box('Screen',(-.451,0,1.264),(.026,.332,.118),'glow',.002)
    rod('Column',(-.577,-.392,1.237),(-.31,-.392,1.297),.042,'metal')
    ring('Steering',(-.31,-.392,1.297),.157,.021,'black','X',16,6)
    beam('Steering spoke',(-.31,-.535,1.297),(-.31,-.25,1.297),.033,.039)
    box('Console',(.02,0,1.036),(.773,.174,.248),'dark',.034)


def make_human(faction):
    running_gear(faction)
    lighting(faction)
    for axle in (-1.34,1.34):
        arch(axle,faction)
    floor=.707 if faction in ('US','JP') else .91
    hull('Frame',[(-2.01,.635,.84,1.147),(-1.646,.833,.755,1.224),(-.827,.836,.575,1.21),(-.56,.842,.556,floor),(.439,.843,.556,floor),(.768,.852,.563,1.213),(1.861,.82,.851,1.21),(1.979,.719,.874,1.123)],'body')
    box('Back plate',(1.917,0,1.026),(.117,1.11,.28),'shade',.032)
    hull('Front bonnet',[(-2.02,.522,.95,1.174),(-1.644,.63,1.054,1.287),(-.642,.738,1.14,1.438)],'body',.015)
    box('Cargo bed',(1.316,0,1.22),(1.169,1.397,.094),'dark')
    for yindex in range(-3,4):
        box('Cargo rib',(1.3,yindex*.169,1.278),(1.012,.059,.033),'metal',.006)
    for handed in (-1,1):
        box('Rear rail',(1.32,.735*handed,1.299),(1.114,.112,.16),'body')
        box('Tread plate',(.066,.882*handed,.685),(1.289,.107,.113),'dark',.02)
    if faction in ('US','JP'):
        interior(faction)
        for handed in (-1,1):
            lateral=.721*handed
            if faction=='US':
                rod('Front cage',(-.703,lateral,1.295),(-.287,lateral,1.955),.046,'dark',10)
                rod('Back cage',(.503,lateral,1.936),(1.215,lateral,1.238),.073,'dark',10)
                rod('Door post',(.503,lateral,1.936),(.535,lateral,.692),.062,'dark',10)
                rod('Roof rail',(-.294,lateral,1.946),(.514,lateral,1.946),.05,'dark',10)
                badge_star(handed)
            else:
                beam('Roof edge',(-.323,lateral,1.934),(.56,lateral,1.935),.076,.08,'body')
                beam('Cab pillar',(.56,lateral,1.915),(.82,lateral,1.216),.118,.194,'body')
                beam('Front pillar',(-.323,lateral,1.934),(-.807,lateral,1.352),.06,.067,'body')
                cyl('Circle',(1.308,handed*1.134,1.224),.094,.015,'accent','Y',24,0)
        box('Cross rail',(.47,0,1.935),(.151,1.498,.111),'dark' if faction=='US' else 'body')
        box('Top rail',(-.294,0,1.951),(.119,1.51,.074),'dark' if faction=='US' else 'body')
        if faction=='JP':
            box('Roof lamp',(-.359,0,1.953),(.042,.395,.053),'glow',.007)
        if faction=='US':
            side_plate('Door',[(-.613,.66),(-.656,1.205),(.62,1.214),(.732,1.054),(.526,.64)],.808,.096,'body')
            side_plate('Stripe border',[(-.021,.668),(.19,.668),(.562,1.211),(.342,1.211)],.905,.012,'white',0)
            side_plate('Stripe',[(.013,.669),(.161,.669),(.535,1.211),(.375,1.211)],.915,.009,'accent',0)
            for scale,key,offset in ((.369,'white',.008),(.287,'accent',.019)):
                beam('Racing stripe',(-2.02,0,1.176+offset),(-1.644,0,1.289+offset),scale,.021,key,.003)
                beam('Racing stripe',(-1.644,0,1.289+offset),(-.642,0,1.441+offset),scale,.021,key,.003)
        else:
            hull('Windshield',[(-.839,.708,1.356,1.402),(-.641,.725,1.529,1.589)],'glass',.008,.055)
            box('Windshield rim',(-.644,0,1.574),(.046,1.443,.038),'shade',.004)
            side_plate('Sill',[(-.615,.617),(-.607,.79),(.137,.794),(.475,1.331),(.8,1.35),(.477,.626)],.783,.124,'body')
            side_plate('Sill color',[(.002,.822),(.149,.822),(.459,1.284),(.345,1.217)],.902,.014,'accent',0)
            cyl('Hood base',(-1.357,0,1.337),.193,.017,'accent','Z',24,0)
            box('Hood disc seat',(-1.375,0,1.34),(.419,.42,.034),'body',.011,(0,-.15,0))
            rod('Sun',(-1.38,0,1.331),(-1.387,0,1.382),.188,'accent',24)


def turret(faction):
    mount=.262
    if faction=='US':
        ring('Spare',(1.999,0,1.196),.312,.123,'rubber','X',22,8)
        cyl('Spare rim',(2.008,0,1.196),.242,.198,'shade','X',16)
        cyl('Hub',(2.119,0,1.196),.171,.077,'metal','X',12)
        cyl('Cap',(2.157,0,1.196),.103,.044,'dark','X',8)
        for index in range(22):
            angle=index*tau/22
            box('Grip',(1.994,.412*sin(angle),1.196+.412*cos(angle)),(.203,.093,.067),'292c31',0,(-angle,0,0))
    box('Rooftop',(mount,0,1.953),(1.035,1.401,.138),'dark',.041)
    cyl('Turntable',(mount,0,2.036),.544,.138,'metal','Z',24)
    group('Turret',(mount,0,2.085))
    cyl('Socket',(mount,0,2.141),.556,.146,'black','Z',20)
    cyl('Accent line',(mount,0,2.171),.569,.049,'glow','Z',20,.006)
    n=20 if faction=='CN' else (8 if faction=='RU' else 10)
    rod('Skirt',(mount,0,2.193),(mount,0,2.336),.615,'shade',n,.921,.008)
    rod('Disc',(mount,0,2.31),(mount,0,2.454),.935,'body',n,.871,.009)
    rod('Cap',(mount,0,2.448),(mount,0,2.654),.874,'body',n,.515,.013)
    cyl('Crown',(mount,0,2.652),.424,.051,'shade','Z',n)
    cyl('Roof light',(mount,0,2.678),.347,.015,'accent','Z',n,.002)
    if faction=='US':
        box('Centerline',(.32,0,2.682),(.799,.275,.032),'accent',.007)
        beam('Centerline return',(.718,0,2.677),(1.111,0,2.451),.275,.043,'accent',.006)
    elif faction=='JP':
        cyl('Roundel',(mount,0,2.688),.269,.012,'accent','Z',24,.002)
    for handed in (-1,1):
        if faction!='CN':
            box('Edge',(.238,handed*.851,2.401),(.559,.099,.124),'dark',.024)
            box('Strobe',(.24,handed*.903,2.411),(.317,.02,.045),'glow',.004)
        else:
            cyl('Ribbon',(mount,0,2.39),.923,.067,'accent','Z',n,.006)
            break
    hull('Pulse',[(-.968,.252,2.271,2.543),(-.849,.316,2.22,2.593),(.05,.371,2.289,2.646)],'shade')
    box('Projector',(-.983,0,2.405),(.08,.523,.247),'dark',.035)
    box('Luminous core',(-1.032,0,2.405),(.031,.386,.083),'glow',.008)
    marker('Fire_C',(-1.06,0,2.405))
    group()


def hardtop(faction):
    side_plate('Cab',[(-.642,.641),(-.78,1.38),(.706,1.384),(.65,.642)],.76,.108,'shade')
    box('Core',(.03,0,1.092),(1.35,1.613,.563),'body',.05)
    if faction=='RU':
        hull('Cab glass',[(-.827,.775,1.347,1.428),(-.49,.785,1.363,1.926),(.503,.785,1.358,1.926),(.631,.769,1.349,1.527)],'glass',.017,.088)
        box('Roof',(.015,0,1.947),(1.169,1.696,.14),'body',.052)
        box('Light bar',(-.551,0,1.963),(.105,1.071,.103),'dark',.024)
        for index in range(-2,3):
            box('Marker',(-.605,.192*index,1.963),(.028,.137,.055),'glow',.006)
        beam('Split',(-.841,0,1.392),(-.502,0,1.934),.071,.075,'shade')
        side_plate('Door skin',[(-.61,.725),(-.667,1.339),(.512,1.339),(.584,.724)],.858,.07,'body')
        for shift in (-.148,.073):
            side_plate('Slashes',[(shift-.196,.8),(shift-.053,.8),(shift+.21,1.219),(shift+.065,1.219)],.924,.012,'white',0)
        for handed in (-1,1):
            beam('A pillar',(-.814,.768*handed,1.36),(-.501,.768*handed,1.939),.118,.104,'body')
            beam('C pillar',(.48,.77*handed,1.942),(.615,.77*handed,1.322),.147,.168,'body')
            box('Latch',(.362,.94*handed,1.195),(.185,.035,.048),'dark',.007)
            box('Corner',(-1.662,.814*handed,1.341),(.255,.49,.054),'accent',.012)
            box('Storage',(1.332,.86*handed,1.42),(.874,.333,.208),'shade',.022)
            for index in range(6):
                box('Ribs',(.983+index*.139,1.024*handed,1.417),(.054,.044,.159),'body',.008)
        for index in range(6):
            box('Bonnet rib',(-1.507+index*.108,0,1.331+index*.016),(.045,.825,.034),'shade',.007,(0,-.15,0))
    else:
        hull('Canopy',[(-1.061,.604,1.326,1.429),(-.611,.759,1.336,1.77),(-.223,.827,1.334,1.934),(.334,.823,1.324,1.955),(.737,.737,1.286,1.718),(.905,.631,1.242,1.321)],'glass',.023,.245)
        hull('Top shell',[(-.322,.466,1.861,1.943),(.265,.66,1.886,1.994),(.669,.685,1.661,1.828),(.961,.565,1.265,1.315)],'body',.02)
        side_plate('Door skin',[(-.654,.706),(-.685,1.324),(.679,1.389),(.601,.835),(.349,.706)],.864,.059,'body')
        side_plate('Red belt',[(-.692,1.334),(.689,1.398),(.693,1.308),(-.685,1.25)],.915,.025,'accent',.007)
        side_plate('Door intake',[(-.533,.754),(.391,.754),(.54,1.151),(.371,1.11),(.213,.85)],.921,.019,'shade',.005)
        box('Nose line',(-2.037,0,1.069),(.028,.905,.074),'accent',.006)
        for handed in (-1,1):
            beam('Rear strake',(.405,.645*handed,1.829),(.809,.753*handed,1.295),.139,.261,'body')
            for axle in (-1.34,1.34):
                box('Ribbon',(axle,.92*handed,1.277),(.86,.083,.032),'accent',.009)
                box('Ribbon',(axle,1.13*handed,1.229),(.87,.024,.067),'accent',.004)
            beam('Hood trim',(-1.915,.421*handed,1.203),(-1.051,.52*handed,1.393),.066,.043,'shade')


def carapace(name,sections,paint,segments=12):
    loft(name,[[(x,y+width*cos(tau*i/segments),z+height*sin(tau*i/segments))
                for i in range(segments)] for x,y,z,width,height in sections],paint,0,True)


def field_details(faction):
    hood_color='shade' if faction=='RU' else 'body'
    for sign in (-1,1):
        rod('Linkage',(-1.555,.777*sign,.63),(-1.93,.442*sign,.751),.048,'metal',8)
        rod('Spring',(-1.535,.623*sign,.53),(-1.794,.482*sign,1.053),.059,'dark',8)
        for j in range(4):
            f=.25+j*.128
            ring('Spring coil',(-1.535-.259*f,sign*(.623-.141*f),.53+.523*f),.077,.014,
                 'accent' if faction=='US' else 'metal','Z',9,4)
        beam('Tubular step',(-.581,sign*1.001,.582),(.596,sign*1.001,.582),.079,.076,'dark',.018)
        for j in range(11):
            box('Anti-slip',(-.47+.09*j,.979*sign,.625),(.043,.143,.019),'metal',0)
        box('Brace',(-1.959,.818*sign,.942),(.176,.316,.109),'shade',.014,(0,-.12,0))
        box('Indicator',(-2.044,.88*sign,.96),(.027,.129,.056),'gold',.005)
        box('Guard',(-2.105,.472*sign,.748),(.089,.134,.29),'rubber',.012,(0,-.14,0))
        box('Lock',(-2.139,.47*sign,.799),(.042,.083,.054),'metal',.004)
        beam('Bumper lip',(-2.127,.065*sign,.645),(-2.127,.522*sign,.698),.052,.051,'metal',.007)
        box('Corner joint',(1.992,.504*sign,.92),(.125,.097,.235),'dark',.014)
        box('Reverse light',(2.067,.877*sign,1.05),(.045,.067,.076),'silver',.005)
        box('Corner brace',(1.934,.846*sign,1.008),(.154,.241,.223),'shade',.01)
        for j in range(4):
            box('Lamp cell',(-2.078,(.498+.085*j)*sign,1.087),(.037,.066,.047),'glow',.004)
        box('Fin',(-1.429,.932*sign,1.389 if faction=='RU' else 1.322),
            (.43,.122,.044),'dark',.008)
        for j in range(3):
            box('Fin rib',(-1.56+j*.071,.932*sign,1.412 if faction=='RU' else 1.347),(.027,.113,.017),'metal',0)
        if faction!='RU':
            for offset,w,h,base in [(0,.225,.037,'dark'),(.016,.184,.028,'rubber')]:
                box('Heat outlet',(-1.291,.449*sign,1.348+offset),(.526,w,h),base,.009,(0,-.15,0))
            for j in range(6):
                box('Louver',(-1.488+.076*j,.449*sign,1.36+.0115*j),(.048,.172,.029),hood_color,.004,(0,.23,0))
        for xx in (-1.634,-.963):
            box('Catch',(xx,.547*sign,1.313+.15*(xx+1.634)),(.085,.069,.042),'shade',.006,(0,-.15,0))
            cyl('Stud',(xx,.547*sign,1.334+.15*(xx+1.634)),.018,.016,'silver',n=6,bevel=0)
        if faction=='RU':
            box('Edge panel',(.639,.889*sign,1.111),(.156,.083,.58),'accent',.018,(0,.152,0))
            beam('Cab rail',(-.49,.834*sign,2.006),(.546,.834*sign,2.006),.063,.051,'shade',.009)
            beam('Rear edge',(.521,.818*sign,1.965),(.681,.854*sign,1.335),.087,.139,'accent',.016)
            box('Window base',(-.039,.814*sign,1.41),(1.217,.094,.073),'black',.006)
            box('Window divider',(.261,.797*sign,1.654),(.053,.065,.528),'shade',.011,(0,-.14,0))
            for j in range(4):
                box('Roof rib',(-.345+.219*j,.29*sign,2.023),(.115,.456,.032),'shade',.004)
        if faction=='CN':
            beam('Cab seam',(-.31,.83*sign,1.353),(-.137,.772*sign,1.897),.045,.051,'rubber',.006)
            beam('Arch',(-.839,.716*sign,1.57),(-.365,.716*sign,1.887),.059,.065,'shade')
            box('Cab handle',(.314,.933*sign,1.168),(.221,.064,.058),'black',.01)
            beam('Rear blade',(.266,.82*sign,1.429),(.629,.646*sign,1.769),.082,.168,'body')
            beam('Nose return',(-2.082,.381*sign,1.124),(-1.656,.741*sign,1.292),.112,.077,'accent')
        if faction in ('US','JP'):
            beam('Cage support',(.425,.661*sign,1.872),(.452,.052*sign,1.309),.058,.069,'dark')
            box('Harness bracket',(.218,.424*sign,1.458),(.138,.331,.057),'shade',.008)
            box('Buckle',(.165,.424*sign,1.46),(.089,.091,.078),'metal',.007)
            box('Kick panel',(-.392,.746*sign,.895),(.381,.128,.42),'rubber',.014)
            if faction=='US':
                box('Rail',(-.038,.84*sign,1.21),(1.108,.152,.067),'shade',.01)
                box('Pull',(.316,.922*sign,1.098),(.217,.047,.057),'dark',.006)
                box('Cheek',(.536,.887*sign,1.121),(.121,.068,.346),'rubber',.009,(0,.13,0))
                beam('Gusset',(-.696,.748*sign,1.201),(-.497,.724*sign,1.557),.136,.103,'shade')
            else:
                beam('Sill edge',(-.511,.892*sign,.82),(.142,.892*sign,.82),.098,.045,'dark')
                beam('Diagonal',(.137,.894*sign,.816),(.472,.894*sign,1.354),.081,.062,'dark')
                beam('Hood blade',(-2.081,.404*sign,1.147),(-1.627,.712*sign,1.254),.093,.078,'accent')
                beam('Roof return',(.348,.727*sign,1.882),(.622,.727*sign,1.325),.073,.109,'accent')
        for rise in (.817,1.117):
            if faction=='JP':continue
            box('Hinge',(-.523,.938*sign,rise),(.143,.049,.056),'shade',.006)
            cyl('Hinge boss',(-.526,.959*sign,rise),.023,.084,'metal',n=8,bevel=0)
        rod('Mirror stem',(-.644,.696*sign,1.481),(-.536,.992*sign,1.522),.029,'black',8)
        box('Mirror shell',(-.542,1.05*sign,1.532),(.09,.173,.159),'shade',.027,(0,0,sign*.26))
        box('Mirror face',(-.5,1.066*sign,1.532),(.02,.131,.117),'silver',.006,(0,0,sign*.26))
        box('Cargo rail',(1.307,.786*sign,1.361),(1.089,.122,.078),'shade',.011)
        for x in (.883,1.714):
            box('Rail corner',(x,.801*sign,1.339),(.076,.149,.187),'metal',.007)
    box('Cooling block',(-2.014,0,.998),(.185,.962,.285),'shade',.024)
    box('Grille',(-2.071,0,1.013),(.093,.892,.235),'dark',.028)
    box('Rear hatch',(1.972,0,1.062),(.091,.822,.274),'dark',.018)
    for j in range(-4,5):
        box('Rear vent',(2.021,.084*j,1.062),(.034,.054,.163),'metal',.008)
    box('Intake',(-2.125,0,1.016),(.026,.811,.177),'black',.004)
    if faction in ('US','RU'):
        for j in range(-4,5):
            box('Grille slot',(-2.142,j*.089,1.018),(.036,.033,.164),'shade' if faction=='US' else 'metal',.007)
    else:
        for j in (-1,0,1):
            box('Grille slat',(-2.149,0,1.017+.054*j),(.034,.785,.022),'shade',.004)
        box('Trim',(-2.126,0,1.123),(.041,.869,.051),'accent',.007)
    if faction=='US':
        hull('Dust visor',[(-.669,.667,1.353,1.417),(-.538,.676,1.531,1.593)],'glass',.005,.025)
        box('Visor rail',(-.547,0,1.569),(.052,1.429,.043),'dark',.006)
        box('Level',(-.33,0,1.987),(.107,.52,.098),'shade',.018)
        for j in range(-2,3):
            box('LED',(-.39,j*.092,1.991),(.032,.064,.052),'glow',.003)
    if faction in ('RU','JP'):
        x=-.847 if faction=='RU' else -.806
        z=1.425 if faction=='RU' else 1.46
        for s in (-1,1):
            rod('Wiper',(x,.624*s,z),(x+.045,.138*s,z+.066),.014,'rubber',6)
            rod('Arm',(x+.015,.599*s,z),(x+.024,.33*s,z+.02),.013,'dark',6)

def panel_work(faction):
    seal='292c30'
    for s in (-1,1):
        xz=lambda x,z:(x,.913*s,z)
        corners=[(-.577,.774),(-.535,1.139),(.403,1.157),(.457,1.099),(.363,.783)]
        if faction=='JP':
            corners=[(-.533,.674),(-.52,.751),(.167,.75),(.444,1.239),(.489,1.244),(.247,.673)]
        elif faction=='RU':
            xz=lambda x,z:(x,.936*s,z)
            for i in range(3):
                shift=i*.102
                beam('Side grille',(shift+.025,.945*s,.827),(shift+.229,.945*s,1.14),.036,.052,'dark',.003)
        elif faction=='CN':
            xz=lambda x,z:(x,.927*s,z)
            corners=[(-.481,.882),(-.504,1.215),(.394,1.238),(.427,1.16),(.211,.901)]
        for a,b in zip(corners,corners[1:]+corners[:1]):
            beam('Door seal',xz(*a),xz(*b),.01,.012,seal,0)
        for x,z in corners:
            cyl('Door rivet',xz(x,z),.011,.017,'metal','Y',6,0)
        if faction!='JP':
            x,y,z=xz(-.441,.843 if faction!='CN' else .958)
            for i in range(4):
                box('Service stencil',(x,y+.01*s,z+i*.019),(.077 if i!=1 else .102,.006,.009),'b2b1a6',0)
        for i in range(5):
            box('Bumper reflector',(2.037,s*(.476+.054*i),.78),(.009,.035,.035),'d39447' if i%2 else 'd7cebb',0,(.35,0,0))
        for y in [.242,.581]:
            beam('Hood seam',(-1.638,y*s,1.292),(-.79,(y+.048)*s,1.421),.012,.012,seal,0)
            for x in (-1.572,-1.129,-.831):
                cyl('Dzus',(x,(y+.048*(x+1.638)/.848)*s,1.297+.152*(x+1.638)),.011,.011,'metal','Z',6,0)
        beam('Hood latch',(-1.798,s*.227,1.245),(-1.798,s*.538,1.245),.012,.015,seal,0)
        for i in range(3):
            box('Stencil',(-1.844-.025*i,s*.354,1.235-.0073*i),(.013,.085+.027*i,.009),'d2d0bc',0,(0,-.29,0))
        box('Lamp bezel',(-2.068,.628*s,1.086),(.03,.388,.086),'black',.009)
        box('Projector strip',(-2.087,.628*s,1.086),(.014,.326,.033),'glow',.003)
        for i in range(4):
            box('Divider',(-2.097,(.496+.087*i)*s,1.086),(.014,.013,.053),'dark',0)
        for y in (.294,.391):
            box('Grille bolt',(-2.168,y*s,.918),(.018,.023,.029),'metal',0)
        for i in (0,1):
            x=1.22+i*.26
            beam('Tie down',(x,.792*s,1.378),(x,.792*s,1.452),.02,.021,'metal',0)
        beam('Grab handle',(1.22,.792*s,1.452),(1.48,.792*s,1.452),.033,.031,seal,.004)
        for yy in (.843,1.068):
            box('Rear cheek',(1.472,yy*s,1.381 if faction=='RU' else 1.311),(.282,.018,.014),'shade',0)
        if faction=='RU':
            beam('Window gasket',(-.788,.701*s,1.429),(-.485,.701*s,1.902),.022,.027,'black',0)
            beam('Windscreen bead',(-.509,.671*s,1.902),(-.509,.035*s,1.902),.024,.027,'rubber',0)
            beam('Screen border',(-.755,.796*s,1.397),(-.447,.796*s,1.856),.023,.024,'black',0)
            beam('Side seal',(-.447,.796*s,1.856),(.365,.796*s,1.856),.018,.026,'black',0)
        elif faction in ('JP','US'):
            for i in range(4):
                box('Harness stitching',(.138,.393*s,1.502+.021*i),(.008,.131,.009),'686965',0)
            for i in range(6):
                box('Dash switch',(-.446,(.181+.032*i)*s,1.244),(.019,.018,.038),'68594c' if i==2 else '52595e',0)
        elif faction=='CN':
            beam('Windshield seal',(-1.067,.443*s,1.438),(-.612,.557*s,1.778),.017,.021,'black',0)
            beam('Windshield bead',(-.612,.557*s,1.778),(-.222,.605*s,1.943),.017,.021,'black',0)

def trim_kit(number,faction):
    if number=='05A':
        group('Turret')
        for sign in (-1,1):
            beam('Shoulder',(-.187,.638*sign,2.47),(.54,.758*sign,2.473),.126,.187,'shade',.026)
            box('Trim',(.003,.783*sign,2.442),(.593,.087,.062),'accent',.009)
            for index in range(4):
                box('Heat fin',(.125+.103*index,.684*sign,2.532),(.053,.176,.077),'metal',.005)
            box('Lamp housing',(-.246,.483*sign,2.467),(.254,.249,.213),'dark',.02)
            cyl('Lens',(-.384,.483*sign,2.475),.049,.033,'glow','X',10,.002)
            for index in range(3):
                box('Brace',(-.792+.136*index,.309*sign,2.431),(.06,.081,.262),'metal',.009,(0,.15,0))
        group()
    else:
        for sign in (-1,1):
            box('Equipment',(.974,.667*sign,1.437),(.481,.18,.294),'shade',.025)
            for j in range(4):
                box('Socket',(.811+j*.106,.762*sign,1.448),(.06,.038,.113),'dark',.004)
            rod('Lead',(1.065,.764*sign,1.428),(1.444,.778*sign,1.325),.029,'black',8)
            if number=='05D':
                box('Buttress',(1.279,.692*sign,1.648),(.329,.194,.555),'dark',.034,(0,.259,0))
                box('Beacon socket',(1.17,.692*sign,1.812),(.124,.163,.109),'metal',.01,(0,.259,0))
                box('Glow',(1.101,.692*sign,1.826),(.039,.117,.064),'glow',.007,(0,.259,0))
            elif number=='05F':
                for index in range(3):
                    box('Battery',(1.049+.104*index,.754*sign,2.346),(.054,.027,.132),'metal',.006)


def pedestal(faction):
    if faction=='AX':
        ball('Bud',(1.25,0,1.488),(.489,.438,.324),'body')
        for handed in (-1,1):
            rod('Tendon',(.526,handed*.352,1.108),(1.285,handed*.158,1.782),.092,'accent',10,.132)
    else:
        box('Mount',(1.321,0,1.361),(.866,1.287,.19),'body',.046)
        box('Base',(1.321,0,1.501),(.72,1.189,.169),'dark',.033)
        box('Insert',(1.68,0,1.509),(.029,.513,.061),'glow',.006)
        cyl('Pivot',(1.321,0,1.619),.403,.134,'metal','Z',12)
        cyl('Flange',(1.321,0,1.689),.463,.059,'shade','Z',12)


def emitter_globe(center,radius,paint):
    origin=Vector(center)
    def position(angle,latitude,offset=1):
        orbit=radius*offset
        return origin+Vector((orbit*cos(latitude)*cos(angle),orbit*cos(latitude)*sin(angle),
                              orbit*sin(latitude)))
    ball('Collector',center,(radius,)*3,'glass',n=24,rings=12)
    for height,span,thickness,material in [(-.93,.636,.382,'dark'),(-.751,.727,.146,'metal'),
                                           (.824,.576,.164,'shade'),(.929,.448,.135,paint),
                                           (1.006,.295,.055,'dark'),(1.036,.191,.038,'glow')]:
        cyl('Polar cap',origin+Vector((0,0,radius*height)),radius*span,radius*thickness,material,'Z',16,0)
    for height in (-.377,.377):
        ring('Inductor',origin+Vector((0,0,radius*height)),radius*.926,radius*.039,'glow','Z',24,5)
    ring('Collector rail',center,radius*1.005,radius*.093,'metal','Z',24,6)
    for index in range(6):
        angle=(index+.5)*tau/6
        loops=[]
        for latitude in (-1.02,-.72,-.31,0,.31,.72,1.02):
            width=.118+.17*abs(latitude)**2
            loops.append([position(angle+sign*width,latitude,scale)
                          for sign,scale in ((-1,.942),(1,.942),(1,1.073),(-1,1.073))])
        loft('Cage rib',loops,paint if index%3 else 'shade')
        rod('Lock',position(angle,0,1.03),position(angle,0,1.14),radius*.132,'black',8)
        rod('Socket',position(angle,0,1.129),position(angle,0,1.159),radius*.082,'light',6)


def interceptor(faction):
    pedestal(faction)
    group('Interceptor',(1.32,0,1.684))
    emitter_globe((1.352,0,2.324),.341,'body')
    rod('Stem',(1.319,0,1.646),(1.353,0,2.084),.254,'shade',12,.215)
    for index in range(4):
        cyl('Collector flange',(1.341,0,1.765+.067*index),.286-.008*index,.037,'metal','Z',16,0)
    for handed in (-1,1):
        base=Vector((1.293,.203*handed,1.663))
        tip=Vector((1.861,.829*handed,2.742))
        beam('Fork',base,tip,.304,.341,'body',.032)
        beam('Brace',(1.566,.221*handed,1.671),(2.015,.826*handed,2.719),.138,.117,'shade',.012)
        beam('Lateral stay',(1.352,.314*handed,2.324),(1.657,.616*handed,2.329),.153,.138,'metal',.012)
        rod('Cable',(1.504,.394*handed,2.279),(1.825,.628*handed,2.316),.035,'black',8)
        alignment=(tip-base).to_track_quat('Z','Y').to_matrix()
        for index in range(3):
            box('Fork band',base.lerp(tip,.303+.107*index),(.379,.348,.049),
                'metal' if index!=1 else 'shade',.007,alignment)
        for depth,size,thickness,material in [(.046,.225,.415,'shade'),(-.131,.219,.15,'body'),
                                              (-.19,.174,.107,'metal'),(-.236,.152,.049,'black'),
                                              (-.256,.108,.026,'glass'),(-.272,.077,.024,'glow'),
                                              (.252,.174,.049,'dark'),(.282,.126,.035,'metal')]:
            cyl('Emitter',tip+Vector((depth,0,0)),size,thickness,material,'X',16,0)
        for index in range(5):
            angle=tau*index/5
            cyl('Flange pin',tip+Vector((-.216,.193*cos(angle),.193*sin(angle))),.015,.031,'dark','X',6,0)
        box('Cover',tip+Vector((.005,0,.199)),(.463,.216,.083),'body',.016)
        box('Stripe',tip+Vector((.005,0,.241)),(.186,.201,.012),'accent',0)
    group()


def jammer(faction):
    pedestal(faction)
    rod('Mast',(1.321,0,1.671),(1.321,0,2.227),.232,'body',12,.122)
    for z in (1.782,1.905,2.026):
        cyl('Rib',(1.321,0,z),.265-(z-1.78)*.43,.038,'shade','Z',12,.006)
    group('Dish',(1.321,0,2.19))
    tilt=Euler((.123,-.429,.17)).to_matrix()
    def point(x,y,z):
        return Vector((1.321,0,2.19)) + tilt @ Vector((x,y,z))
    def loop(radius,height):
        return [point(radius*cos(tau*i/32),radius*sin(tau*i/32),height) for i in range(32)]
    loft('Dish',[loop(.181,-.077),loop(.491,-.009),loop(.812,.143),loop(.816,.193),loop(.468,.055),loop(.146,.006)],'body' if faction=='AX' else 'dark',0,True)
    rim=[loop(.805,.134),loop(.84,.166),loop(.839,.216),loop(.795,.212),loop(.784,.164)]
    faces=[]
    for section in range(len(rim)):
        for index in range(32):
            following=(index+1)%32
            current=32*section
            upcoming=32*((section+1)%len(rim))
            faces.append((current+index,current+following,upcoming+following,upcoming+index))
    mesh('Rim',[vertex for section in rim for vertex in section],faces,'glow',0,True)
    for index in range(12):
        angle=tau*index/12
        rod('Rib',point(.138*cos(angle),.138*sin(angle),.005),point(.799*cos(angle),.799*sin(angle),.195),.013,'metal',6)
    rod('Centre',point(0,0,-.08),point(0,0,.159),.138,'metal',12,.09)
    ball('Lens',point(0,0,.15),(.064,.064,.064),'glow',n=10,rings=5)
    group()
    for handed in (-1,1):
        lateral=.837*handed
        rod('Aerial root',(1.326,.405*handed,1.355),(1.326,lateral,1.719),.089,'shade',8,.055)
        rod('Aerial',(1.326,lateral,1.703),(1.326,lateral,2.947),.039,'metal',8,.019)
        cyl('Tip',(1.326,lateral,2.945),.026,.133,'glow','Z',8,.003)


def barrier(faction):
    pedestal(faction)
    group('Shield',(1.321,0,1.666))
    center=2.353
    corners=[(-.431,.746),(.431,.746),(1.028,0),(.431,-.746),(-.431,-.746),(-1.028,0)]
    loft('Membrane',[[(x,y,z+center) for y,z in corners] for x in (1.313,1.329)],'shield')
    hull('Trunnion',[(.935,.236,1.681,1.819),(1.18,.48,1.638,1.993),
                     (1.47,.48,1.638,1.993),(1.734,.232,1.682,1.815)],'shade',.032)
    for sign in (-1,1):
        base=(1.351,.312*sign,1.744)
        shoulder=(1.336,1.066*sign,center)
        beam('Lower yoke',base,shoulder,.256,.195,'body',.023)
        beam('Lift link',(1.651,.267*sign,1.739),(1.489,.962*sign,2.322),.103,.092,'metal',.012)
        beam('Clevis',(1.11,.251*sign,1.718),(1.131,.908*sign,2.298),.111,.11,'shade',.012)
        beam('Tensioner',(1.113,.906*sign,2.298),shoulder,.115,.132,'dark',.014)
        for offset in (-1,1):
            cyl('Hinge',(1.32+offset*.248,.321*sign,1.791),.119,.073,'body','X',12,.006)
            cyl('Pivot pin',(1.32+offset*.292,.321*sign,1.791),.072,.034,'black','X',8,0)
        for index in range(4):
            box('Heat sink',(1.326,.512*sign,1.732+.048*index),(.371,.119,.029),'metal',0)
    for offset,span,length,paint in [(.137,.237,.249,'shade'),(-.022,.246,.138,'body'),
                                      (-.103,.211,.061,'metal'),(-.137,.166,.037,'dark'),
                                      (-.157,.124,.027,'glass'),(-.173,.083,.021,'glow')]:
        cyl('Field hub',(1.321+offset,0,center),span,length,paint,'X',16,0)
    for index,(y,z) in enumerate(corners):
        next_y,next_z=corners[(index+1)%6]
        start=Vector((1.321,1.042*y,center+1.042*z))
        end=Vector((1.321,1.042*next_y,center+1.042*next_z))
        rod('Carrier',start,end,.117,'dark',8)
        rod('Casing',start.lerp(end,.137),start.lerp(end,.863),.135,'body',8)
        rod('Field rim',(1.25,.919*y,center+.919*z),(1.25,.919*next_y,center+.919*next_z),
            .021,'glow',8)
        for amount in (.226,.729):
            rod('Casing band',start.lerp(end,amount),start.lerp(end,amount+.054),.144,'shade',8)
        rod('Rear rib',(1.47,0,center),start+Vector((.074,0,0)),.068,'metal',8,.049)
        for depth,span,length,paint in [(0,.169,.326,'shade'),(-.153,.142,.094,'body'),
                                         (-.201,.106,.032,'metal'),(-.226,.083,.027,'black'),
                                         (-.241,.052,.019,'glow'),(.167,.121,.054,'dark')]:
            cyl('Corner cap',start+Vector((depth,0,0)),span,length,paint,'X',10,0)
        if z>0 or next_z>0:
            rod('Cap strip',start.lerp(end,.286)+Vector((-.125,0,0)),
                start.lerp(end,.684)+Vector((-.125,0,0)),.027,'accent',6)
    radius=.135
    for row in range(-2,3):
        for column in range(-4,5):
            first_y=1.5*radius*column
            first_z=sqrt(3)*radius*(row+.5*(column%2))
            if abs(first_z)>.529 or abs(first_y)+abs(first_z)*.737>.791:
                continue
            for edge in range(3):
                def corner(i):
                    return (1.321,first_y+radius*cos(pi*i/3),center+first_z+radius*sin(pi*i/3))
                rod('Field cell',corner(edge),corner(edge+1),.006,'77e0f8',5)
    group()
