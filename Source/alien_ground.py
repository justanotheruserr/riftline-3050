"""AX ground vehicles. Local nose -X, port -Y, up Z."""
from forms import *

SIDES=(-1,1)


def scale_plate(name,rows,paint='body',side=1):
    """Cambers a chitin plate over a dark flexible underside."""
    sections=[]
    for x,width,bottom,top,*offset in rows:
        center=side*(offset[0] if offset else 0)
        height=top-bottom
        profile=[(-.53,0),(.53,0),(.96,.21),(1,.54),(.74,.82),(.29,.97),
                 (0,1),(-.29,.97),(-.74,.82),(-1,.54),(-.96,.21)]
        sections.append([(x,center+width*lateral,bottom+height*rise) for lateral,rise in profile])
    loft(name,sections,paint,.012)


def scute(name,rows,paint='signal',side=1,span=.78):
    scale_plate(name,rows,'body',side)
    overlay=[]
    for index,(x,width,bottom,top,*offset) in enumerate(rows):
        height=top-bottom
        if index==0:x+=.019
        if index==len(rows)-1:x-=.019
        overlay.append((x,width*span,top-.32*height,top+.105*height+.018,*offset))
    scale_plate('Mantle',overlay,paint,side)


def jewel(center,radius,paint='glow'):
    x,y,z=center
    cyl('Recess',center,radius,.13,'black',n=16,bevel=0)
    cyl('Bezel',(x,y,z+.066),radius*.933,.044,'metal',n=16,bevel=0)
    cyl('Iris',(x,y,z+.091),radius*.714,.028,'shade',n=16,bevel=0)
    for index in range(8):
        angle=index*tau/8
        box('Slot',(x+radius*.787*cos(angle),y+radius*.787*sin(angle),z+.094),
            (radius*.178,radius*.086,.017),'light' if index%2 else 'dark',0,(0,0,angle+.26))
    cyl('Shutter',(x,y,z+.114),radius*.541,.034,'black',n=10,bevel=0)
    cyl('Optic',(x,y,z+.136),radius*.327,.026,paint,n=10,bevel=0)


def eye(x,y,z,radius):
    cyl('Socket',(x,y,z),radius,.17,'black','X',12,0)
    cyl('Retainer',(x-.084,y,z),radius*.919,.033,'metal','X',12,0)
    cyl('Iris',(x-.109,y,z),radius*.761,.032,'glass','X',12,0)
    for angle in (0,tau/3,2*tau/3):
        cyl('Optic',(x-.126,y+radius*.33*cos(angle),z+radius*.33*sin(angle)),
            radius*.217,.015,'glow','X',8,0)


def crown(x,z,radius):
    cyl('Saddle',(x,0,z-.112),radius,.24,'dark',n=20)
    for index in range(16):
        angle=tau*index/16
        point=(x+radius*cos(angle),radius*sin(angle),z-.115)
        box('Flexure',point,(.087,radius*.261,.166),'metal' if index%4 else 'light',.023,(0,0,angle))
    group('Turret',(x,0,z))
    cyl('Neck',(x,0,z+.04),radius*.85,.185,'metal',n=20)
    ring('Seam',(x,0,z+.067),radius*.86,.042,'light')


def gills(rows,side,start,end,count):
    """Conform the angled vents to the outer flank of a plate."""
    def surface(u,height,depth):
        x=start+u*(end-start)
        for first,second in zip(rows,rows[1:]):
            if first[0]<=x<=second[0]:break
        mix=(x-first[0])/(second[0]-first[0])
        width,bottom,top,*center=[a+(b-a)*mix for a,b in zip(first[1:],second[1:])]
        span=1-.04*(.54-height)/.33 if height<=.54 else 1-.26*(height-.54)/.28
        return (x,side*((center[0] if center else 0)+width*span+depth),bottom+height*(top-bottom))
    def strip(name,low,high,depth,paint):
        loops=[]
        for index in range(13):
            u=index/12
            taper=max(0,abs(u-.5)-.407)
            loops.append([surface(u,height,offset) for height,offset in (
                (low+taper,-.042),(high-taper,-.042),(high-taper,depth),(low+taper,depth))])
        loft(name,loops,paint,.008)
    strip('Breather',.229,.692,.035,'black')
    for height,paint in [(.239,'metal'),(.681,'light')]:
        for index in range(8):
            rod('Seal',surface(index/8,height,.037),surface((index+1)/8,height,.037),.033,paint,7)
    for index in range(count):
        u=.116+.76*index/(count-1)
        loops=[]
        for height,offset in [(.287,-.04),(.54,.022),(.627,.072)]:
            loops.append([surface(u+offset+sign*.218/count,height,depth)
                          for sign,depth in ((-1,.013),(1,.013),(1,.087),(-1,.072))])
        loft('Gill',loops,'metal' if index%3 else 'accent',.012)
    for u in (.044,.963):
        cyl('Valve',surface(u,.464,.057),.087,.096,'shade','Y',12)
        cyl('Nucleus',surface(u,.464,.111),.045,.029,'signal','Y',8)


def inlay(rows,span,radius=.033):
    """Ridges follow both shoulders of the raised mantle."""
    for side in SIDES:
        for offset,paint,weight in ((.74,'shade',1),(.60,'light',.59)):
            points=[]
            for x,width,bottom,top,*center in rows:
                y=(center[0] if center else 0)+side*offset*span*width
                proportion=.82+(.74-offset)/3
                z=top+(top-bottom)*(-.32+.425*proportion)+.018*proportion
                points.append((x,y,z))
            for start,end in zip(points,points[1:]):
                rod('Vein',start,end,radius*weight,paint,7)


def joint(x,y,z,radius,side):
    for depth,size,thickness,paint in [(-.12,1,.45,'black'),(.121,.83,.12,'metal'),
                                      (.202,.653,.101,'shade'),(.268,.358,.071,'light')]:
        cyl('Collar',(x,y+depth*radius*side,z),radius*size,radius*thickness,paint,'Y',12)
    ring('Bearing',(x,y+.256*radius*side,z),radius*.519,radius*.047,'signal','Y',16,6)


def skin(rows,span,side=1):
    """Sample the raised plate in the same cross-section as scute()."""
    def sample(x,lateral,lift):
        for start,end in zip(rows,rows[1:]):
            if start[0]<=x<=end[0]:break
        mix=(x-start[0])/(end[0]-start[0])
        width,bottom,top,*center=[a+(b-a)*mix for a,b in zip(start[1:],end[1:])]
        position=abs(lateral)
        if position<=.29:rise=1-.03*position/.29
        elif position<=.74:rise=.97-(position-.29)/3
        else:rise=.82-(position-.74)*.28/.26
        y=side*((center[0] if center else 0)+lateral*span*width)
        z=top+(top-bottom)*(-.32+.425*rise)+.018*rise
        return (x,y,z+lift)
    return sample


def cutline(surface,x,sweep,extent=.94):
    for width,offset,paint,lift in [(.026,0,'black',.015),(.012,.038,'metal',.022)]:
        loops=[]
        for pos in (-extent,-.741,-.29,0,.29,.741,extent):
            xx=x+abs(pos)*sweep+offset
            loops.append([surface(xx+dx,pos,h) for dx,h in
                          [(-width,-.029),(width,-.029),(width,lift),(-width,lift)]])
        loft('Panel joint',loops,paint)


def deck_port(surface,x,y,length,width,vent=True):
    """Build the frame and its insert in shell coordinates, including the cant of a swept pod."""
    def insert(dx,dy,len_x,len_y,depth,height,paint):
        outline=[(-.42,-.5),(.42,-.5),(.5,-.39),(.5,.39),(.42,.5),(-.42,.5),(-.5,.39),(-.5,-.39)]
        loft('Trim',[[surface(x+dx+u*len_x,y+dy+v*len_y,h) for u,v in outline]
                     for h in (depth,height)],paint)
    insert(0,0,length,width,-.081,.035,'black')
    insert(0,0,length*.935,width*.921,.016,.056,'metal')
    insert(0,0,length*.819,width*.765,.014,.067,'dark' if vent else 'shade')
    if vent:
        for index in range(6):
            dx=(index-2.5)*length*.124
            beam('Vane',surface(x+dx,y-width*.309,.084),surface(x+dx,y+width*.309,.084),
                 length*.063,.047,'metal',0)
    else:
        insert(.037,0,length*.64,width*.614,.029,.092,'body')
        for sign in SIDES:
            insert(-.302*length,.227*width*sign,length*.09,.18*width,.071,.119,'light')
        beam('Clasp',surface(x+.151*length,y-.174*width,.107),surface(x+.151*length,y+.174*width,.107),
             .048,.045,'metal',0)
    for sign in SIDES:
        cyl('Anchor',surface(x+length*.439,y+sign*.279*width,.058),.017,.019,'light','Z',6,0)


def cartouche(surface,x,y,paint='light'):
    for index,size in enumerate((.112,.083,.054)):
        xx=x+.039*index
        beam('Identifier',surface(xx,y-size,.022),surface(xx,y+size,.022),.022,.019,paint,0)


def carapace():
    scale_plate('Thorax',[(-3,.23,.69,1.07),(-2.17,.96,.37,1.46),(-.66,1.25,.29,1.82),
                          (1.17,1.23,.32,1.81),(2.64,.99,.51,1.59),(3.16,.49,.75,1.14)],'shade')
    nose=[(-3.17,.09,.8,1.07),(-2.3,.87,1.04,1.67),(-1.43,.7,1.22,1.74)]
    scute('Beak',nose,'light')
    head=skin(nose,.78)
    cutline(head,-2.471,.168)
    for side in SIDES:
        deck_port(head,-1.897,side*.454,.583,.423)
        for fore in SIDES:
            rows=[(.29,.3,.34,1.12,1.56),(.75,.77,.09,1.62,1.72),
                  (1.74,.91,.04,1.7,1.82),(2.68,.63,.14,1.42,1.91),(3.28,.15,.59,.9,1.98)]
            if fore<0:rows=[(-x,w,b,t,y) for x,w,b,t,y in reversed(rows)]
            x=fore*1.67
            scale_plate('Pad',[(x-1.23,.28,.23,.73,1.79),(x-.71,.77,.012,.81,1.85),
                               (x+.71,.77,.012,.81,1.85),(x+1.23,.28,.23,.73,1.79)],'dark',side)
            scute('Shoulder',rows,'signal' if fore<0 else 'light',side,.7)
            pod=skin(rows,.7,side)
            for station in (1.297,2.25,2.736):
                cutline(pod,fore*station,-fore*.13)
            deck_port(pod,fore*1.717,.021,.708,.874,fore>0)
            cartouche(pod,fore*2.461,0,'shade')
            for index in range(3):
                xx=fore*(1.582+.14*index)
                beam('Cheek slot',pod(xx,.49,.027),pod(xx-.057*fore,.703,.026),.048,.035,'black',0)
            beam('Joint',(x,.68*side,.83),(x,1.78*side,.7),.71,.55,'dark',.08)
            gills(rows,side,.816*fore,2.772*fore,6)
            for index in range(5):
                xx=x+(index-2)*.264
                box('Foot rib',(xx,side*2.535,.212),(.133,.161,.252),'metal',.044,(0,.191,0))
            for first,second in zip(rows,rows[1:]):
                def lip(row):
                    xx,width,bottom,top,offset=row
                    return (xx,side*(offset+width*.519),top+.031*(top-bottom)+.012)
                rod('Lip',lip(first),lip(second),.037,'shade',8)
            jewel((fore*1.005,side*1.746,1.802),.172,'metal')
        eye(-3.21,side*1.98,.78,.127)
        eye(-2.62,side*.48,1.21,.158)
        beam('Back seam',(1.15,.62*side,1.789),(2.76,.39*side,1.576),.105,.088,'light')
        joint(0,side*1.278,1.05,.446,side)
        rod('Flexor',(-.66,side*1.599,.98),(.66,side*1.599,.98),.198,'dark')
        for index in range(5):
            cyl('Vertebra',((index-2)*.146,side*1.599,.98),.229,.095,'metal','X',10)
    jewel((2.28,0,1.64),.42)
    crown(0,1.951,1.07)
    crest=[(-1.48,.38,2.03,2.44),(-.69,1.19,2.01,2.83),(.38,1.37,2.07,2.98),
           (1.31,.69,2.18,2.67),(1.69,.14,2.29,2.43)]
    scute('Crest',crest,span=.91)
    inlay(crest,.91)
    top=skin(crest,.91)
    for station,sweep in ((-1.093,.13),(-.289,-.126),(.768,-.16)):
        cutline(top,station,sweep)
    deck_port(top,-.698,0,.527,.592,False)
    deck_port(top,1.071,0,.413,.927)
    jewel((.32,0,3.074),.354)
    for side in SIDES:
        deck_port(top,.19,side*.47,.537,.239)
        cartouche(top,-.752,side*.456,'shade')
        gills(crest,side,-.49,.79,5)
        joint(-.68,side*1.192,2.395,.217,side)
        scale_plate('Mandible',[(-4.19,.073,2.13,2.35,.19),(-3.61,.19,2.04,2.44,.35),
                                (-2.23,.17,2.06,2.45,.32),(-1.1,.29,1.99,2.57,.33)],'light',side)
        rod('Nerve',(-3.621,.499*side,2.355),(-2.19,.461*side,2.372),.038,'shade',8)
        for xx in (-3.496,-2.621):
            cyl('Segment',(xx,side*(.346 if xx<-3 else .329),2.246),.216,.059,'metal','X',10,0)
        beam('Inlay',(-3.384,side*.358,2.458),(-2.668,side*.337,2.461),.055,.041,'shade',0)
        for index in range(3):
            xx=-2.252+index*.199
            cyl('Band',(xx,.324*side,2.25),.219+.014*index,.124,'metal' if index!=1 else 'signal','X',10)
    rod('Ray',(-4.09,0,2.24),(-1.28,0,2.29),.084,'glow',10,.14)
    marker('Fire_Main',(-4.222,0,2.24))


def skitter():
    dart=[(-2.63,.07,.62,.89),(-1.46,.59,.28,1.35),(-.15,.76,.18,1.62),
          (1.02,.58,.36,1.44),(1.93,.13,.76,1.09)]
    scute('Dart',dart,'shade',span=.82)
    cowling=skin(dart,.82)
    for station in (-1.88,-1.22,-.826,.91,1.499):
        cutline(cowling,station,.092)
    deck_port(cowling,-1.512,0,.458,.71)
    for side in SIDES:
        skate=[(-1.89,.13,.39,.76,.53),(-.43,.39,.02,.98,.97),
               (1.24,.33,.06,.99,1.58),(2.03,.13,.46,.71,1.95)]
        scale_plate('Skate',skate,'dark',side)
        gills(skate,side,-.94,1.456,6)
        blade=[(-2.28,.058,.72,.84,.31),(-.87,.51,.51,1.26,.78),(.15,.68,.65,1.49,1.19),
               (1.44,.47,.76,1.41,1.83),(2.45,.048,1.18,1.28,2.33)]
        scute('Swept blade',blade,'signal',side,.82)
        inlay([(x,w,b,t,y*side) for x,w,b,t,y in blade],.82,.021)
        skinning=skin(blade,.82,side)
        for station in (-1.19,-.38,.376,1.176,1.755):
            cutline(skinning,station,.117)
        deck_port(skinning,-.709,.078,.458,.752,False)
        deck_port(skinning,.807,0,.572,.791)
        cartouche(skinning,.185,.187,'shade')
        for index in range(5):
            xx=1.374+.073*index
            beam('Gasket',skinning(xx,-.39,.025),skinning(xx-.099,.42,.026),.036,.028,'dark',0)
        gills(dart,side,-1.788,-.706,4)
        beam('Trailing barb',(.37,side*1.82,.897),(1.79,side*2.14,.812),.19,.136,'light',.034)
        joint(-.62,side*1.45,1.001,.213,side)
        eye(-1.7,side*.45,.99,.111)
    jewel((1.14,0,1.398),.286,'signal')
    crown(0,1.744,.58)
    crest=[(-1.17,.143,1.84,2.05),(-.13,.53,1.79,2.31),(.62,.72,1.89,2.26),(.89,.21,1.97,2.08)]
    scute('Arrowhead',crest,span=.88)
    inlay(crest,.88,.02)
    top=skin(crest,.88)
    cutline(top,-.42,.096)
    cutline(top,.519,-.117)
    deck_port(top,-.651,0,.293,.658)
    for side in SIDES:
        cartouche(top,.217,side*.348,'dark')
    jewel((.116,0,2.339),.168,'glow')
    scale_plate('Needle',[(-3.31,.04,1.89,1.97),(-2.57,.143,1.77,2.07),(-.86,.21,1.78,2.15)],'light')
    rod('Corona',(-3.3,0,1.94),(-.78,0,2.16),.045,'glow',8,.076)
    for index in range(4):
        xx=-2.353+.364*index
        for side in SIDES:
            beam('Spine clip',(xx,.162*side,1.869),(xx+.049,.088*side,2.066+.021*index),
                 .068,.065,'shade',.008)
    marker('Fire_Main',(-3.379,0,1.94))


def spire():
    scale_plate('Spindle',[(-2.16,.24,1.13,1.66),(-.86,.88,.78,2.14),(.48,.98,.75,2.32),
                            (1.85,.71,.94,1.96),(2.77,.14,1.23,1.46)],'body')
    for side in SIDES:
        for fore in SIDES:
            knee=(1.82*fore,1.94*side,1.59)
            foot=(2.59*fore,2.35*side,.22)
            rod('Tendon',(fore*.51,side*.52,1.46),knee,.39,'dark',10,.32)
            rod('Shank',knee,foot,.29,'light',9,.141)
            rows=[(.29,.35,1.38,1.92,.45),(1.17,.54,1.31,2.15,1.31),
                  (1.93,.5,1.21,1.98,1.98),(2.24,.19,.99,1.46,2.13)]
            if fore<0:rows=[(-x,w,b,t,y) for x,w,b,t,y in reversed(rows)]
            scute('Thigh',rows,'signal',side,.89)
            inlay([(x,w,b,t,y*side) for x,w,b,t,y in rows],.89,.021)
            fascia=skin(rows,.89,side)
            for station in (.868,1.447,1.842):
                cutline(fascia,station*fore,-fore*.078)
            deck_port(fascia,1.139*fore,0,.372,.709,fore>0)
            cartouche(fascia,1.651*fore,.112,'shade')
            joint(1.92*fore,2.463*side,1.562,.245,side)
            for index in range(3):
                t=.39+index*.126
                start=Vector(knee).lerp(Vector(foot),t)
                end=Vector(knee).lerp(Vector(foot),t+.077)
                rod('Ligament',start,end,.269-index*.023,'metal' if index!=1 else 'shade',10)
            for offset in (-.153,.153):
                rod('Shin link',(knee[0]+offset,knee[1]+side*.191,1.516),
                    (foot[0]+offset,foot[1]+side*.082,.297),.041,'metal',8)
            ball('Ankle',foot,(.43,.41,.211),'dark')
            jewel((foot[0],foot[1],.36),.245,'signal')
        eye(-1.94,side*.313,1.58,.161)
    jewel((1.92,0,1.87),.43)
    crown(0,2.412,.77)
    arch=[(-1.24,.46,2.7,3.27),(-.45,.79,2.45,3.46),(.51,.81,2.47,3.21),
          (1.22,.33,2.55,2.91)]
    scute('Arch',arch,'light')
    top=skin(arch,.78)
    for station in (-.81,-.159,.482):
        cutline(top,station,.092)
    deck_port(top,-.449,0,.414,.706,False)
    deck_port(top,.803,0,.39,.919)
    for side in SIDES:
        resonator=[(-4.09,.063,3.99,4.12,.22),(-3.41,.26,3.63,4.26,.55),
                   (-2.58,.21,3.32,3.88,.6),(-1.71,.21,2.99,3.52,.52),(-.53,.32,2.57,3.36,.48)]
        scute('Resonator',resonator,'signal',side,.85)
        rib=skin(resonator,.85,side)
        for station in (-3.49,-2.94,-2.08,-1.236,-.91):
            cutline(rib,station,-.076)
        deck_port(rib,-1.705,0,.584,.922)
        cartouche(rib,-3.318,0,'shade')
        gills(resonator,side,-2.477,-.89,5)
        joint(-.452,side*.784,2.896,.323,side)
        scale_plate('Tail barb',[(.49,.18,2.76,2.97,.38),(1.31,.35,2.43,3.2,.68),
                                 (2.02,.05,2.37,2.49,.94)],'light',side)
    rod('Thread',(-3.94,0,3.98),(-.74,0,3.03),.084,'glow',10,.159)
    ball('Pulse',(-3.73,0,3.93),(.247,.28,.275),'glow')
    marker('Fire_Main',(-4.12,0,4.043))


def brood():
    scale_plate('Keel',[(-3.03,.29,.46,1.02),(-1.92,.83,.14,1.43),(-.6,.54,.18,1.27),
                        (1.7,.42,.16,1.18),(2.56,.13,.52,.82)],'shade')
    mask=[(-3.25,.099,.69,.92),(-2.39,.68,.84,1.64),(-1.61,.78,.91,1.69),
          (-1.11,.22,1.05,1.41)]
    scute('Mask',mask,'light')
    front=skin(mask,.78)
    for station in (-2.792,-2.402,-1.644):
        cutline(front,station,.116)
    deck_port(front,-1.983,0,.541,.754,False)
    spine=[(-1.418,.279,1.08,1.269),(-.828,.479,1.08,1.486),(.477,.545,.996,1.526),
           (1.854,.492,.84,1.421),(2.426,.203,.716,1.117)]
    scute('Cooling spine',spine,'shade')
    cover=skin(spine,.78)
    for station in (-.791,.415,1.78):
        cutline(cover,station,-.098)
    for station in (-.19,1.056):
        deck_port(cover,station,0,.937,.968)
    for side in SIDES:
        cartouche(front,-2.178,.563*side,'shade')
        for first,second in zip(spine,spine[1:]):
            rod('Conduit',(first[0],first[1]*.8*side,first[3]-.071),
                (second[0],second[1]*.8*side,second[3]-.071),.042,'metal',8)
        eye(-2.81,side*.42,1.18,.155)
        for x in (-1.19,1.74):
            beam('Arch',(x,.34*side,.74),(x,1.75*side,.86),.43,.45,'metal',.07)
            scale_plate('Foot',[(x-.72,.13,.27,.58,1.77),(x,.52,.018,1.22,1.72),
                                (x+.71,.18,.23,.57,1.79)],'dark',side)
        pod=[(-2.02,.11,.66,1.12,1.54),(-1.21,.78,.59,1.75,1.65),(.63,.88,.49,2.29,1.74),
             (2.52,.79,.69,2.74,1.91),(3.04,.13,1.77,2.86,1.95)]
        scale_plate('Pod',pod,'body',side)
        gills(pod,side,-1.23,.312,4)
        gills(pod,side,1.136,2.421,4)
        joint(.693,side*2.631,1.345,.344,side)
        for index in range(3):
            x=-.88+1.31*index
            y=side*(1.65+.11*index)
            z=1.87+.342*index
            rod('Chamber',(x+.093,y,z-.459),(x,y,z+.064),.61,'signal',12,.634,.035)
            cyl('Well',(x,y,z+.062),.564,.048,'dark','Z',20,0)
            ring('Cuff',(x,y,z+.091),.539,.034,'metal','Z',24,5)
            for slot in range(9):
                angle=tau*slot/9
                xx=x+.539*cos(angle)
                yy=y+.539*sin(angle)
                box('Rim lock',(xx,yy,z+.106),(.146,.079,.063),'light' if slot%3==0 else 'shade',0,(0,0,angle))
                cyl('Stud',(xx,yy,z+.139),.023,.018,'dark','Z',6,0)
            jewel((x,y,z+.079),.426)
        cowl=[(2.16,.43,2.06,2.55,1.85),(2.59,.72,2.17,2.91,1.92),
              (3.19,.058,2.96,3.14,2.02)]
        scute('Cowl',cowl,'light',side)
        panel=skin(cowl,.78,side)
        cutline(panel,2.529,.088)
        deck_port(panel,2.812,0,.357,.914)
        marker('Fire_L' if side<0 else 'Fire_R',(-.88,side*1.65,2.12))


def cocoon():
    scale_plate('Carriage',[(-3.33,.34,.55,1.08),(-2.53,1.09,.24,1.6),(-1.67,1.19,.26,1.91),
                            (.48,1.33,.19,2.05),(2.43,1.18,.22,1.89),(3.15,.92,.51,1.32)],'dark')
    canopy=[(-3.45,.12,.8,1.16),(-2.82,.86,1.02,1.68),(-2.1,1.09,1.02,1.96),
            (-1.69,.92,1.14,1.74)]
    scute('Canopy',canopy,'light')
    front=skin(canopy,.78)
    cutline(front,-2.959,.161)
    cutline(front,-2.11,.089)
    deck_port(front,-2.494,0,.527,.59,False)
    for side in SIDES:
        cartouche(front,-2.437,side*.484,'shade')
        deck_port(front,-2.533,.734*side,.456,.328)
    for index in range(3):
        x=-.92+1.36*index
        segment=[(x-.74,1.12,.67,1.89),(x-.29,1.39,.47,2.31),(x+.34,1.42,.42,2.42),(x+.57,1.3,.6,2.21)]
        scute('Segment',segment,'signal' if index!=1 else 'light',span=.88)
        inlay(segment,.88)
        top=skin(segment,.88)
        cutline(top,x-.342,-.127)
        cutline(top,x+.271,.093)
        scale_plate('Backbone',[(x-.592,.078,1.998,2.175),(x-.28,.194,2.414,2.596),
                                (x+.27,.173,2.5,2.697),(x+.456,.093,2.241,2.459)],'shade')
        jewel((x+.128,0,2.648),.118)
        for side in SIDES:
            deck_port(top,x-.039,side*.419,.485,.341,index!=1)
            cartouche(top,x-.598,side*.428,'shade')
            for slot in range(4):
                xx=x-.223+slot*.137
                beam('Seal',top(xx,side*.792,.02),top(xx+.052,side*.939,.021),.068,.035,'shade',0)
            scale_plate('Cilium',[(x-.76,.16,.72,1.24,1.19),(x-.32,.42,.41,1.43,1.44),
                                  (x+.23,.34,.16,.86,1.84),(x+.64,.101,.034,.32,2.09)],'body',side)
            jewel((x-.28,side*1.5,1.37),.158)
            joint(x-.195,side*1.929,.949,.243,side)
            beam('Talon',(x-.14,side*1.942,.991),(x+.606,side*2.137,.173),.08,.077,'light',.016)
    for side in SIDES:
        eye(-3.1,side*.51,1.29,.149)
        scale_plate('Spur',[(-2.68,.17,.36,.73,1.03),(-2.26,.27,.04,1.07,1.34),
                            (-1.81,.17,.17,.91,1.42)],'body',side)
    hull('Hatch',[(2.31,.97,.44,2.01),(2.82,1.04,.39,1.97),(3.17,.84,.51,1.67)],'body',.055)
    box('Door',(3.165,0,1.09),(.09,1.29,.98),'shade',.041)
    box('Split',(3.218,0,1.09),(.035,.05,.89),'light',.008)
    for side in SIDES:
        box('Ramp core',(3.223,side*.331,1.094),(.056,.496,.772),'dark',.021)
        box('Ramp skin',(3.249,side*.331,1.094),(.038,.432,.714),'body',.014)
        for height in (.856,1.287):
            cyl('Hinge',(3.213,side*.611,height),.079,.234,'metal','Z',10,0)
            cyl('Hinge band',(3.213,side*.611,height),.087,.086,'dark','Z',10,0)
        for index in range(4):
            box('Step',(3.28,.329*side,.835+.106*index),(.057,.355,.046),'metal',0)
        grips=[(3.25,.203*side,1.292),(3.336,.203*side,1.347),
               (3.336,.431*side,1.347),(3.25,.431*side,1.292)]
        for start,end in zip(grips,grips[1:]):
            rod('Ramp release',start,end,.032,'light',8)
    eye(-3.4,0,1,.158)
    marker('Fire_Main',(-3.57,0,1))


def wheel(axle,side):
    center=(axle,.99*side,.59)
    rod('Axle',(axle,.36*side,.69),center,.168,'metal',10,.106)
    for sign in SIDES:
        start=(axle+.49*sign,side*.523,.743)
        end=(axle+.067*sign,side*.866,.531)
        rod('Wishbone',start,end,.062,'metal',8,.083)
        rod('Pivot',start,(start[0],side*.715,start[2]),.097,'dark',10)
        cyl('Cap',(start[0],side*.726,start[2]),.055,.043,'light','Y',8,0)
    strut=Vector((axle-.223,.656*side,1.232))
    knuckle=Vector((axle-.103,side*.836,.594))
    rod('Strut',knuckle,strut,.047,'silver',9)
    for index in range(5):
        start=.34+index*.111
        rod('Bellow',knuckle.lerp(strut,start),knuckle.lerp(strut,start+.083),.081,'metal',9,.092)
    group(('Front' if axle<0 else 'Rear')+('_L' if side<0 else '_R'),center)
    def point(angle,radius,out):
        return (axle+radius*sin(angle),side*(.99+out),.59+radius*cos(angle))
    sections=[(-.189,.355),(-.189,.478),(-.151,.531),(-.103,.549),
              (.099,.549),(.156,.531),(.196,.466),(.199,.372),(.18,.325)]
    loft('Carcass',[[point(index*tau/32,radius,out) for index in range(32)]
                    for out,radius in sections],'rubber',0,True)
    for index in range(24):
        angle=tau*index/24
        for lane in SIDES:
            def tread(distance,shrink):
                return [point(angle+(phase*shrink+lane*.031),distance,lateral*lane)
                        for phase,lateral in [(-.102,.007),(.074,.007),(.121,.122),(.087,.165),(-.037,.165)]]
            loft('Grip',[tread(.501,1),tread(.591 if index%2 else .586,.9)],'black' if index%3 else 'dark')
        box('Lug',point(angle,.498,.18),(.054,.056,.113),'dark',0,(0,angle,0))
    for offset,radius,length,paint in [(.196,.35,.029,'metal'),(.215,.303,.029,'black'),
                                       (.24,.145,.084,'body'),(.291,.098,.039,'metal'),(.317,.071,.026,'shade')]:
        cyl('Rotor',point(0,0,offset),radius,length,paint,'Y',24 if radius>.27 else 10,0)
    for radius,offset,thickness,paint in [(.414,.196,.012,'dark'),(.336,.223,.019,'light'),
                                          (.306,.236,.015,'signal'),(.122,.28,.011,'dark')]:
        ring('Lip',point(0,0,offset),radius,thickness,paint,'Y',24,5)
    for index in range(8):
        angle=index*tau/8
        loft('Swept spoke',[[point(angle+offset,rad,out) for offset,rad in
                              [(-.147,.129),(.114,.125),(.371,.311),(.223,.316)]]
                             for out in (.215,.258)],'metal')
        cyl('Fastener',point(angle+.09,.266,.264),.018,.018,'light','Y',6,0)
        if index%2==0:cyl('Fastener',point(angle,.104,.292),.017,.036,'black','Y',6,0)
    cyl('Iris',point(0,0,.334),.041,.018,'signal','Y',10,0)
    group()


def weevil_stack(number):
    pulse_kit=number=='05A'
    hull('Cell bank',[(-.713,.445,.74,1.39),(-.294,.568,.673,1.711),(.362,.542,.744,1.647),
                      (.782,.423,.828,1.368)],'shade',.031,.23)
    hull('Instruments',[(-.719,.361,1.318,1.422),(-.415,.484,1.343,1.722),
                        (-.173,.451,1.408,1.771)],'glass',.018,.11)
    hull('Visor brow',[(-.467,.463,1.687,1.747),(-.239,.542,1.72,1.829),
                       (.131,.513,1.619,1.769)],'body',.014,.26)
    beam('Lens divider',(-.742,0,1.399),(-.405,0,1.742),.052,.057,'metal',.007)
    box('Intake',(-.175,0,1.803),(.402,.622,.061),'black',.017,(0,.105,0))
    for index in range(5):
        box('Reed',(-.33+.079*index,0,1.856-.009*index),(.039,.558,.042),'metal',.005,(0,.32,0))
    for side in SIDES:
        beam('Seal',(-.733,side*.35,1.367),(-.398,side*.476,1.677),.089,.074,'dark',.008)
        beam('Cheek',(-.388,.489*side,1.639),(-.654,.507*side,.935),.073,.09,'metal',.012)
        box('Recess',(.035,.573*side,1.148),(.952,.082,.632),'black',.037)
        for index in range(6):
            x=-.331+.143*index
            beam('Louvre',(x,side*.617,.951),(x+.119,.649*side,1.368),.091,.069,
                 'body' if index%3 else 'metal',.012)
        for z in (.891,1.409):
            beam('Guard',(-.477,.627*side,z),(.544,side*.62,z+.028),.072,.067,'metal',.013)
        box('Badge',(-.173,.587*side,1.551),(.296,.076,.089),'signal',.016)
        for x in (-.366,.417):
            cyl('Socket',(x,.674*side,.884),.052,.054,'shade','Y',8,0)
            cyl('Pin',(x,.709*side,.884),.026,.027,'light','Y',6,0)
        beam('Flank',(-.756,side*.741,.618),(.691,side*.743,.673),.12,.095,'metal',.021)
        for index in range(8):
            box('Vent',(-.473+index*.136,.804*side,.674+index*.005),(.081,.067,.074),'dark',.009,(0,.32,0))
        rod('Feed',(.126,side*.464,1.519),(.52,side*.519,1.263),.059,'dark',10)
        rod('Feed',(.52,side*.519,1.263),(1.114,side*.644,1.433),.059,'dark',10)
        for index in range(3):
            x=.637+.132*index
            cyl('Clip',(x,side*(.546+.026*index),1.297+.038*index),.082,.046,'metal','X',8,0)
    if not pulse_kit:
        for index in range(3):
            cyl('Bus',(.175+.187*index,0,1.667-.067*index),.137,.862,'metal' if index==0 else 'shade','Y',10)
        for side in SIDES:
            beam('Rail',(.076,.438*side,1.74),(.68,.441*side,1.524),.088,.09,'light',.011)
    box('Tail', (1.954,0,.896),(.126,1.003,.332),'dark',.027)
    for index in range(3):
        box('Slat',(2.017,0,.798+index*.087),(.065,.842,.044),'metal',.007,(0,-.2,0))
    for side in SIDES:
        box('Lamp',(1.957,.529*side,1.121),(.086,.201,.064),'signal',.01)


def arch(axle,side,paint,width):
    rows=[(axle-.638,.083,.96,1.095,.87),(axle-.27,width,1.168,1.378,.904),
          (axle+.22,width,1.173,1.419,.924),(axle+.672,.093,.973,1.084,.851)]
    scale_plate('Wheel arch',rows,paint,side)
    for first,second in zip(rows,rows[1:]):
        def rim(row):
            x,w,b,t,y=row
            return (x,side*(y+w*.949),b+(t-b)*.44)
        rod('Rim',rim(first),rim(second),.028,'metal',8)
    for index in range(3):
        x=axle-.183+.165*index
        z=1.392+index*.014
        box('Segment',(x,side*.921,z),(.148,1.15*width,.068),'metal' if index==1 else 'shade',.016,(0,-.084,0))
        cyl('Anchor',(x,side*(.92+.289*width),z+.038),.026,.018,'light','Z',6,0)
    beam('Hinge',(axle,side*.48,.952),(axle,side*.773,1.266),.193,.153,'metal',.024)


def weevil(number):
    scale_plate('Waist',[(-2.14,.116,.7,.96),(-1.49,.652,.39,1.18),(-.74,.64,.32,1.09),
                         (.23,.48,.39,.93),(1.23,.65,.36,1.26),(1.95,.49,.61,1.08)],'shade')
    brow=[(-2.18,.09,.76,.94),(-1.67,.58,.83,1.39),(-1.03,.66,.96,1.56),(-.55,.35,.91,1.28)]
    scute('Brow',brow,'light' if number=='05A' else 'signal')
    inlay(brow,.78,.018)
    box('Grille',(-1.316,0,1.566),(.53,.314,.064),'black',.018,(0,-.252,0))
    for index in range(5):
        box('Gill',(-1.512+.099*index,0,1.549+.026*index),(.05,.287,.051),'metal',.006,(0,-.43,0))
    weevil_stack(number)
    for side in SIDES:
        for axle in (-1.34,1.34):
            wheel(axle,side)
            width=.44 if number=='05A' and axle<0 else .285
            arch(axle,side,'signal' if number=='05A' and axle<0 else 'body',width)
        eye(-1.848,.465*side,1.071,.142)
        ring('Orbital seal',(-1.93,.465*side,1.071),.124,.019,'metal','X',16,5)
        beam('Mandible',(-2.097,.176*side,.695),(-1.723,.538*side,.647),.089,.097,'metal',.019)
        beam('Cheek',(-1.723,.538*side,.647),(-1.583,.634*side,.952),.109,.11,'dark',.019)
        scale_plate('Wing root',[(-.86,.123,.78,1.14,.57),(-.26,.169,.498,.83,.631),
                                 (.51,.142,.534,.939,.63),(1.21,.196,.739,1.26,.602)],'body',side)
    if number!='05A':
        scale_plate('Saddle',[(.144,.21,.728,1.163),(.87,.624,.847,1.54),
                              (1.62,.637,.93,1.594),(2.1,.144,.944,1.121)],'body')
        cyl('Heel',(1.321,0,1.543),.434,.241,'metal',n=12)
        ring('Coupling',(1.321,0,1.58),.45,.036,'dark','Z',24,6)
        for index in range(12):
            angle=tau*index/12
            box('Bayonet',(1.321+.438*cos(angle),.438*sin(angle),1.59),(.089,.118,.131),
                'metal' if index%3 else 'light',.013,(0,0,angle))
    {'05A':pulse,'05B':interceptor,'05C':jammer,'05D':shield,'05F':drones}[number]()


def pulse():
    scale_plate('Shoulders',[(-.12,.32,.81,1.32),(.39,.62,.876,1.89),
                             (1.18,.62,.974,1.69),(1.96,.137,1.04,1.16)],'body')
    crown(.416,2.016,.501)
    crest=[(-.49,.209,2.12,2.38),(.05,.594,2.072,2.619),(.715,.728,2.095,2.673),
           (1.382,.368,2.18,2.473),(1.57,.08,2.24,2.33)]
    scute('Crest',crest,span=.92)
    inlay(crest,.92,.018)
    jewel((.461,0,2.716),.218,'signal')
    for index in range(4):
        box('Reed',(.853+.084*index,0,2.737-.029*index),(.041,.44-index*.044,.062),'shade',0,(0,.42,0))
    for side in SIDES:
        gills(crest,side,.085,1.088,4)
        scale_plate('Tine',[(-1.779,.067,2.183,2.361,.239),(-1.219,.141,2.062,2.465,.301),
                            (-.612,.117,2.115,2.422,.332),(.121,.212,2.134,2.523,.4)],'light',side)
        for index in range(3):
            cyl('Sleeve',(-.907+.166*index,.326*side,2.26),.191,.064,'shade','X',8,0)
        beam('Median',(-1.457,.312*side,2.411),(-.853,.334*side,2.464),.041,.033,'metal',0)
        eye(-.156,.478*side,2.312,.092)
    rod('Pulse',(-1.614,0,2.249),(-.325,0,2.26),.064,'glow',10,.121)
    marker('Fire_C',(-1.81,0,2.249))


def interceptor():
    from jeeps import emitter_globe
    group('Interceptor',(1.32,0,1.684))
    rod('Stem',(1.32,0,1.59),(1.184,0,2.072),.31,'dark',12,.186)
    emitter_globe((1.134,0,2.254),.42,'signal')
    for index in range(3):
        cyl('Base band',(1.281-.027*index,0,1.679+.078*index),.328-.021*index,.046,'metal','Z',14,0)
    for side in SIDES:
        arm=[(.52,.17,1.493,1.82,.286),(.942,.324,1.504,2.15,.665),
             (1.54,.389,1.707,2.564,1.049),(2.06,.336,2.029,2.829,1.338),(2.394,.053,2.653,2.939,1.571)]
        scute('Wishbone',arm,'signal',side,.94)
        inlay([(x,w,b,t,y*side) for x,w,b,t,y in arm],.94,.019)
        surface=skin(arm,.94,side)
        for xx in (.869,1.179,1.735,1.876):
            cutline(surface,xx,-.073)
        rod('Collector stay',(1.134,.408*side,2.254),(1.508,.852*side,2.19),.111,'metal',10,.148)
        rod('Arch',(1.18,.371*side,2.278),(1.859,1.203*side,2.534),.061,'shade',9,.078)
        rod('Socket',(1.144,.443*side,2.258),(1.245,.562*side,2.29),.139,'body',10,.125)
        gills(arm,side,.913,1.927,4)
        rod('Inlay',(1.163,.695*side,1.901),(1.961,1.146*side,2.655),.058,'light',8,.084)
        deck_port(surface,1.436,0,.427,.956)
        jewel((2.03,1.345*side,2.861),.192)
    group()


def jammer():
    rod('Stem',(1.321,0,1.57),(1.321,0,2.22),.274,'metal',12,.172)
    for index in range(4):
        cyl('Flange',(1.321,0,1.715+.086*index),.277-index*.017,.045,'shade','Z',16,0)
    group('Dish',(1.321,0,2.19))
    tilt=Euler((.08,-.354,0)).to_matrix()
    def point(x,y,z):
        return Vector((1.321,0,2.19))+tilt@Vector((x,y,z))
    def circle(radius,height):
        return [point(radius*cos(tau*index/32),radius*sin(tau*index/32),height) for index in range(32)]
    loft('Bowl',[circle(.269,-.139),circle(.704,.007),circle(1.163,.295),
                 circle(1.176,.393),circle(.7,.211),circle(.288,.111)],'shade',0,True)
    loft('Inner membrane',[circle(.341,.128),circle(.7,.183),circle(1.141,.376),
                           circle(1.146,.444),circle(.733,.342),circle(.321,.173)],'signal',0,True)
    for radius,z,width,material in [(1.166,.405,.038,'light'),(.683,.345,.031,'dark')]:
        for index in range(24):
            angle=tau*index/24
            end=angle+tau/24
            rod('Arc',point(radius*cos(angle),radius*sin(angle),z),point(radius*cos(end),radius*sin(end),z),width,material,6)
    for index in range(12):
        angle=tau*index/12
        def radial(r,z):return point(r*cos(angle),r*sin(angle),z)
        rod('Rib',radial(.235,.153),radial(.733,.351),.019,'shade',6)
        rod('Rib',radial(.732,.35),radial(1.158,.452),.015,'dark',6)
        rod('Socket',radial(1.083,.399),radial(1.083,.475),.047,'metal',8)
        rod('Seal',radial(1.083,.474),radial(1.083,.482),.027,'black',6)
        if index%3==0:
            rod('Brace',radial(.141,.564),radial(.677,.337),.031,'light',6)
        if index%2==0:
            rod('Frame',radial(.228,-.117),radial(1.127,.286),.048,'metal',7)
    rod('Stamen',point(0,0,.083),point(0,0,.622),.224,'black',12,.126)
    rod('Lead',point(0,0,.543),point(0,0,.651),.182,'metal',12)
    rod('Band',point(0,0,.658),point(0,0,.703),.141,'black',12)
    ball('Lens',point(0,0,.694),(.088,.088,.071),'glow',n=12,rings=5)
    group()


def shield():
    group('Shield',(1.321,0,1.666))
    rod('Saddle',(1.321,0,1.585),(1.191,0,2.155),.38,'shade',12,.284)
    for index in range(4):
        cyl('Sheath',(1.281-.023*index,0,1.717+.081*index),.391-.013*index,.048,'metal','Z',14,0)
    for side in SIDES:
        rod('Arch',(1.321,.181*side,1.563),(1.011,.618*side,2.179),.141,'metal',10,.154)
        rod('Strut',(1.321,.281*side,1.619),(.631,1.229*side,2.334),.118,'shade',10,.073)
        rod('Yoke',(.631,1.229*side,2.334),(.547,1.387*side,2.419),.13,'light',10,.137)
        joint(.661,1.232*side,2.289,.161,side)
    outline=[(-1.185,0),(-.622,-1.437),(.594,-1.526),(1.017,0),(.594,1.526),(-.622,1.437)]
    def facet(scale,offset):
        return [(1.174+x*scale,y*scale,2.277-x*scale*.571-abs(y)*scale*.128+offset) for x,y in outline]
    loft('Aegis',[facet(1,-.189),facet(1,0),facet(.792,.063),facet(.265,.144)],'signal',.019)
    loft('Heart',[facet(.687,.104),facet(.582,.164),facet(.162,.238)],'dark',.014)
    for size,offset,width,material in [(1,-.115,.077,'metal'),(.939,.052,.044,'light')]:
        points=facet(size,offset)
        for start,end in zip(points,points[1:]+points[:1]):
            rod('Edge',start,end,width,material,8)
    for index,(outer,inner,root) in enumerate(zip(facet(.941,.047),facet(.664,.145),facet(.194,.242))):
        rod('Bridge',outer,inner,.047,'shade',8)
        rod('Trace',inner,root,.021,'light',6)
        cyl('Anchor',outer,.089,.104,'dark','Z',8,0)
        cyl('Catch',Vector(outer)+Vector((0,0,.064)),.041,.03,'light','Z',8,0)
        next_index=(index+1)%6
        for start,end,paint in [(.117,.639,'body'),(.673,.864,'light')]:
            sections=[]
            for fraction in (start,start+.026,end-.026,end):
                lip=.046 if fraction in (start,end) else .087
                section=[]
                for span,height in ((.978,-.011),(.799,.039),(.813,.046+lip),(.965,.012+lip)):
                    rim=facet(span,height)
                    section.append(Vector(rim[index]).lerp(Vector(rim[next_index]),fraction))
                sections.append(section)
            loft('Rim panel',sections,paint)
        for slot in range(3):
            rim=facet(.885,.119)
            location=Vector(rim[index]).lerp(Vector(rim[next_index]),.32+.067*slot)
            cyl('Contact',location,.025,.023,'shade','Z',8,0)
    for scale,pitch in ((.542,.189),(.387,.221)):
        loop=facet(scale,pitch)
        for start,end in zip(loop,loop[1:]+loop[:1]):
            rod('Circuit',start,end,.018,'signal',6)
    jewel((1.174,0,2.545),.29,'signal')
    group()


def drones():
    for side in SIDES:
        beam('Cradle',(.504,.284*side,1.153),(1.492,.983*side,1.994),.262,.265,'metal',.046)
        cyl('Seat',(1.201,.432*side,1.774),.318,.286,'shade',n=12)
        beam('Slide',(.576,.735*side,1.796),(1.844,.745*side,1.838),.149,.13,'metal',.015)
        for index in range(5):
            x=.749+.208*index
            box('Terminal',(x,.787*side,1.82+.008*index),(.123,.101,.161),'dark',.011)
            box('Contact',(x,.844*side,1.849+.008*index),(.071,.018,.053),'signal',0)
        joint(1.482,side*.865,1.766,.131,side)
        group('Drone_L' if side<0 else 'Drone_R',(1.201,.415*side,2.143))
        scale_plate('Nurse',[(.516,.114,2.043,2.228,.443),(.76,.346,1.92,2.371,.443),
                             (1.532,.392,1.913,2.391,.443),(1.847,.12,2.07,2.28,.443)],'signal',side)
        eye(.624,.441*side,2.156,.126)
        for dx,dy in ((.528,.151),(.15,.518)):
            box('Cross',(1.19,.441*side,2.395),(dx,dy,.097),'dark',.024)
        for index in range(3):
            box('Fin',(1.51+.082*index,.443*side,2.388-.027*index),(.049,.346-.022*index,.063),'metal',0,(0,.36,0))
        for point in (.274,.613):
            rod('Grip',(.966,point*side,2.016),(.535,point*side,1.938),.043,'shade',8,.056)
            rod('Grip',(.535,point*side,1.938),(.431,(point*.45+.234)*side,2.071),.054,'metal',8,.022)
        scale_plate('Wing',[(.636,.13,2.071,2.175,.653),(1.137,.352,2.052,2.246,.959),
                             (1.511,.341,2.13,2.36,1.294),(1.741,.063,2.279,2.411,1.594)],'light',side)
        cyl('Rotor',(1.373,1.299*side,2.227),.419,.137,'dark',n=18)
        ring('Lift',(1.373,1.299*side,2.315),.347,.077,'signal','Z',20,7)
        for index in range(10):
            angle=tau*index/10
            box('Vane',(1.373+.248*cos(angle),1.299*side+.248*sin(angle),2.304),
                (.193,.052,.049),'metal',0,(0,0,angle+.443))
        jewel((1.373,1.299*side,2.334),.176,'mint')
        group()


def build(number):
    if number.startswith('05'):return weevil(number)
    {'01':carapace,'02':skitter,'03':spire,'04':brood,'06':cocoon}[number]()
