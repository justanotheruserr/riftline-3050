"""Fictional 3050 ground units. Model-space front is negative X."""
from forms import *
S=(-1,1)
def panel(y,points,mat='body',d=.04):
    side('Skin',points,y-d/2,y+d/2,mat,min(.009,d*.22))

def slash(x,y,z,width,height,mat='accent',lean=.25):
    panel(y,[(x-width/2-lean/2,z-height/2),(x+width/2-lean/2,z-height/2),(x+width/2+lean/2,z+height/2),(x-width/2+lean/2,z+height/2)],mat,.024)

def lamp(x,y,z,w=.32,back=False):
    d=1 if back else -1
    box('Surround',(x,y,z),(.13,w+.1,.17),'black')
    box('Lamp',(x+.071*d,y,z),(.03,w,.068),'red' if back else 'glow',.009)

def vents(x,y,z,length,width,n=6):
    box('Inset',(x,y,z),(length,width,.056),'black')
    for j in range(n):
        box('Vane',(x+length*((j+.5)/n-.5),y,z+.037),(.55*length/n,width*.92,.05),'dark',.006,(0,.24,0))

def aerial(x,y,z,h=.68):
    cyl('Foot',(x,y,z+.07),.085,.18,'dark',n=8)
    rod('Whip',(x,y,z+.13),(x,y,z+h),.023,'black',8,.011)

def cap(x,y,z,r=.28):
    cyl('Rim',(x,y,z+.02),r,.085,'dark',n=8)
    cyl('Cover',(x,y,z+.08),r*.83,.062,'body',n=8)
    box('Latch',(x+.06,y,z+.12),(.065,r*.78,.05),'shade')

def tread(x,y,length,width,count=8,tri=False):
    sign=copysign(1,y)
    a=length*.5-.08
    path=[(-a+.44,.077),(a-.44,.077),(a-.063,.371),(a,.626),(a-.088,.824),(a-.27,.936),(-a+.27,.936),(-a+.09,.824),(-a,.617),(-a+.068,.361)]
    if tri:path=[(-a+.26,.077),(a-.26,.077),(a,.34),(a-.05,.592),(.21,.979),(-.21,.979),(-a+.05,.592),(-a,.34)]
    panel(y-sign*.043,[(x+i,h) for i,h in path],'rubber',width*.727)
    for (i,h),(j,k) in zip(path,path[1:]+path[:1]):
        dist=hypot(i-j,h-k)
        n=max(1,round(dist/.22))
        for t in range(n):
            p=(t+.5)/n
            xx=x+i+(j-i)*p
            zz=h+(k-h)*p
            rot=-atan2(k-h,j-i)
            box('Link',(xx,y,zz),(dist/n*.943,width,.107),'dark',0,(0,rot,0))
            box('Shoe',(xx-.052*sin(rot),y,zz-.052*cos(rot)),(dist/n*.67,width*.72,.05),'rubber',0,(0,rot,0))
            box('Ridge',(xx-.064*sin(rot),y,zz-.064*cos(rot)),(.042,width*.98,.025),'metal',0,(0,rot,0))
            box('Pin',(xx,y+sign*width*.504,zz),(.097,.023,.069),'metal',0,(0,rot,0))
    radius=min(.317,(length-1.3)/(count-1)*.483) if not tri else .225
    axis=y+sign*.5*width
    for index in range(count):
        xx=x+(index/(count-1)-.5)*(length-(1.32 if not tri else .904))
        zz=.145+radius
        for scale,off,mat in [(1,-.071,'black'),(.836,-.015,'metal'),(.729,.003,'shade'),(.481,.016,'dark'),(.304,.028,'body')]:
            cyl('Hub',(xx,axis+sign*off,zz),radius*scale,.044 if scale<1 else .168,mat,'Y',14,0)
        for i in range(6):
            angle=i*pi/3
            cyl('Bolt',(xx+cos(angle)*.606*radius,axis+sign*.027,zz+sin(angle)*.606*radius),.019,.02,'silver','Y',5,0)
    if not tri:
        for edge in S:
            xx=x+edge*(a-.278)
            for r,off,mat in [(.232,-.082,'shade'),(.174,-.017,'dark'),(.123,.004,'metal'),(.076,.025,'black')]:
                cyl('Roller',(xx,axis+sign*off,.615),r,.054 if r<.2 else .194,mat,'Y',12,0)
    else:cyl('Guide',(x,axis,.742),.167,.093,'shade','Y',12)

def plinth(name,outline,bottom,top,mat='body',taper=.83,bevel=.018):
    cx=sum(p[0] for p in outline)/len(outline)
    cy=sum(p[1] for p in outline)/len(outline)
    loft(name,[[(cx+(x-cx)*k,cy+(y-cy)*k,z) for x,y in outline] for z,k in ((bottom,.91),(bottom+(top-bottom)*.27,1),(top,taper))],mat,bevel)

def plate(x,y,z,lenX,lenY,h,mat='body'):
    dx=lenX*.5;dy=lenY*.5;c=min(dx,dy)*.32
    points=[(x+u,y+v) for u,v in [(-dx+c,-dy),(dx-c,-dy),(dx,-dy+c),(dx,dy-c),(dx-c,dy),(-dx+c,dy),(-dx,dy-c),(-dx,-dy+c)]]
    plinth('Plate',points,z,z+h,mat,.94,.011)

def topRail(x,y,z,length):
    for j in S:
        box('Foot',(x+j*length*.46,y,z+.049),(.072,.092,.122),'dark',.011)
    rod('Rail',(x-length*.52,y,z+.111),(x+length*.52,y,z+.111),.025,'metal',7)

def skirt(x,s,w,span,bottom,top,m='body'):
    dx=span*.5
    points=[(x-dx,bottom+.167),(x-dx+.114,bottom),(x+dx-.133,bottom+.034),(x+dx,bottom+.199),(x+dx-.075,top),(x-dx+.096,top)]
    panel(s*(w+.043),points,m,.108)
    box('Hinge',(x,s*(w+.116),top-.083),(.254,.057,.109),'shade',.012)
    for j in S:
        cyl('Pin',(x+.086*j,s*(w+.149),top-.083),.024,.027,'metal','Y',6,0)
        cyl('Anchor',(x+dx*.52*j,s*(w+.098),bottom+.136),.034,.028,'dark','Y',7,0)

def ridgeDeck(f,a,w,light=False):
    for s in S:
        y=s*(w-.416)
        hull('Channel',[(-a+.143,.284,.881,1.138,y),(-a+.557,.417,.91,1.201,y),(a-.451,.413,.884,1.292,y),(a-.114,.346,1.002,1.158,y)],'dark',.022)
        hull('Brow',[(-a+.053,.309,1.041,1.191,y),(-a+.455,.429,.966,1.276,y),(-a+1.175,.389,1.098,1.48,y)],'body',.014)
        lamp(-a+.063,y,1.111,.379)
        for j in S:
            box('Rail',(-a+.607,y+s*.223*j,1.336),(.893,.058,.062),'shade',.012,(0,-.229,0))
        num=4 if light else 6
        dx=(2*a-1.952)/num
        for i in range(num):
            x=-a+1.229+dx*(i+.5)
            plate(x,y,1.173,dx-.046,.809,.281 if i!=num-1 else .244,'shade' if i==num-1 else 'body')
            if i in (0,num-1):vents(x,y,1.407 if i else 1.469,dx*.793,.518,5)
            elif i==1:
                box('Band',(x,y,1.461),(.297,.704,.024),'accent',.005)
            elif i==num-2:topRail(x,y+s*.221,1.446,.416)
            else:
                for j in S:box('Rib',(x,y+j*.154,1.463),(dx*.72,.073,.033),'shade',.006)
        plate(a-.46,y,1.12,.518,.748,.237,'body')
        lamp(a-.143,y,1.112,.39,True)
        for j in range(num+1):
            span=(2*a-1.15)/(num+1)
            x=-a+.574+span*(j+.5)
            skirt(x,s,w,span-.044,.692+(.154 if j in (0,num) else 0),1.304)
            if f=='CN':
                panel(s*(w+.103),[(x-.34*span,1.036),(x+.34*span,1.036),(x+.413*span,1.133),(x-.266*span,1.133)],'accent',.017)
        if f=='RU':
            for j in range(5 if light else 7):
                x=(j-(2 if light else 3))*.344-.421
                panel(s*(w+.177),[(x-.09,.566),(x+.091,.566),(x+.089,1.059),(x+.18,1.339),(x-.022,1.339),(x-.099,1.054)],'body',.142)
                box('Hinge',(x+.05,s*(w+.062),1.362),(.194,.353,.099),'shade')
            slash(a-.994,s*(w+.119),1.003,.299,.29,'accent',.133)

def chassis(f,L,W,light=False):
    a=L*.5
    hull('Keel',[(-a,.37*W,.719,.908),(-a+.62,.63*W,.367,1.123),(a-.398,.61*W,.379,1.267),(a,.53*W,.648,1.169)],'dark')
    hull('Spine',[(-a,.427*W,.791,1.002),(-a+.669,.689*W,.848,1.194),(-.81,W*.689,.821,1.507),(a-.37,W*.716,.82,1.517),(a,W*.61,.9,1.293)],'shade',.018)
    hull('Bridge',[(-a-.03,.353*W,.975,1.133),(-a+.49,.537*W,.966,1.34),(-.81,W*.632,.963,1.54),(a-.322,W*.614,1.008,1.541),(a,W*.532,1.129,1.38)],'body',.016)
    ridgeDeck(f,a,W,light)
    for s in S:
        y=s*(W-.423)
        tread(0,y,L-.055,.716,6 if light else 8)
        lamp(-a+.132,s*.513,.889,.217)
        box('Exhaust',(a,s*.604,1.037),(.138,.686,.427),'black')
        for j in range(4):
            box('Louver',(a+.08,s*.604,.896+j*.093),(.065,.663,.036),'glow' if f=='RU' else 'metal',.005)
        if f!='RU':
            vents(a-.835,s*.536,1.546,.85,.64,7)
            box('Side rail',(-a+1.319,s*.583,1.434),(.976,.236,.091),'shade',.016,(0,-.101,0))
        for j in S:
            cyl('Fastener',(-a-.029,s*(.356+.094*j),1.056),.047,.053,'metal','X',7,0)
    for j in range(-2,3):
        box('Tail fin',(a-.02,j*.126,.661),(.18,.063,.338),'shade')

def socket(x,z,r):
    cyl('Collar',(x,0,z),r,.18,'black',n=24)
    group('Turret',(x,0,z))
    cyl('Bearing',(x,0,z+.097),r*.91,.16,'shade',n=24)

def linegun(start,end,y,z,w,mat='dark',suffix='Main'):
    hull('Spine',[(end,w*.75,z-w*.77,z+w*.77,y),(start-.46,w,z-w,z+w,y),(start,w*1.27,z-w*1.21,z+w*1.21,y)],mat)
    for x,r,m,l in [(start-.3,1.34,'dark',.43),(start-.89,1.05,'accent',.14),(end+.26,1.04,'shade',.56),(end,.95,'dark',.13)]:
        box('Sleeve',(x,y,z),(l,r*w*2,r*w*2),m,.038)
    box('Rim',(end-.065,y,z),(.027,1.52*w,1.46*w),'glow',.012)
    box('Inset',(end-.082,y,z),(.016,w*1.24,w*1.15),'black',.008)
    for s in S:
        box('Trace',(end+.25,y+s*w*1.04,z),(.3,.016,.027),'glow',.004)
    marker('Fire_'+suffix,(end-.1,y,z))

def moroz():
    chassis('RU',6.8,1.86)
    for s in S:
        box('Well',(-2.1,s*.712,1.431),(1.18,.48,.052),'shade',.02,(0,-.094,0))
        for j in range(7):
            box('Deck',(-2.56+j*.15,s*.712,1.417+j*.014),(.098,.425,.064),'body',.009,(0,-.16,0))
        vents(2.722,s*.601,1.545,.648,.52,6)
        for j in range(3):
            box('Running light',(-2.54+.119*j,s*1.34,1.448+.019*j),(.062,.29,.043),'glow',.004,(0,-.16,0))
    cap(-1.63,0,1.457,.345)
    socket(.52,1.55,1.19)
    for z,r,mat in [(1.73,1.56,'dark'),(1.88,1.65,'shade'),(2.07,1.47,'body'),(2.24,1.09,'body')]:
        rod('Crown',(.52,0,z-.115),(.52,0,z+.11),r,mat,16,r-.2,.02)
    for i in range(14):
        angle=(i+1)*tau/16
        for r,z,w in [(1.51,1.91,.52),(1.22,2.154,.49)]:
            box('Shingle',(.52+r*cos(angle),r*sin(angle),z),(w,r*.383,.16),'accent' if i in (2,12) else 'body',.026,(0,.56,angle))
    for s in S:
        linegun(-.66,-4.18,s*.304,1.92,.141,'body','L' if s<0 else 'R')
        box('Shoulder lamp',(-1,s*.98,1.93),(.28,.37,.18),'dark')
        lamp(-1.133,s*.98,1.94,.21)
        box('Optic',(1.09,s*.645,2.345),(.39,.26,.18),'shade')
        lamp(.883,s*.645,2.34,.15)
    for s in S:
        box('Eye',(.207,s*.416,2.372),(.352,.179,.127),'shade')
        box('Glass',(.027,s*.416,2.389),(.031,.128,.046),'glass')
        topRail(.697,s*.813,2.276,.459)
        for j in range(3):
            cyl('Bolt',(-.274+.156*j,s*.244,2.371),.038,.036,'metal',n=6,bevel=0)
    cap(.87,0,2.354,.41)
    box('Sight',(.85,0,2.518),(.29,.32,.18),'dark')
    aerial(1.35,-.35,2.26,.89)
    box('Accent',(1.728,0,2.17),(.51,.48,.09),'accent',.016,(0,.48,0))

def build(faction,number):
    if faction=='RU' and number=='01':return moroz()
    return models(faction,int(number))

def star(x,y,z,r):
    panel(y,[(x+sin(i*pi/5)*r*(.44 if i%2 else 1),z+cos(i*pi/5)*r*(.44 if i%2 else 1)) for i in range(10)],'white',.016)

def flag(x,y,z,r=.24):
    cyl('Sun',(x,y,z),r,.025,'accent','Y',24,.003)

def stripes(x,y,z,h=.72):
    slash(x,y,z,.52,h,'accent',h*.62)
    for j in S:slash(x+.296*j,y,z,.066,h,'white',h*.62)

def deck(f,a,w):
    for s in S:
        y=s*(w+.136)
        if f=='US':stripes(-.557,y,1.008,.528)
        if f=='JP':
            flag(-a+1.76,y,1.059,.186)
            slash(a-1.56,y,1.094,.319,.345,'accent',.332)
            aerial(a-.81,s*(w-.43),1.482,.58)

def hover(x,y,a,w,z,sharp=False):
    h=.32
    hull('Runner',[(x-a,w*.13,z,z+.04,y),(x-a*.51,w,z-h,z+h*.58,y),(x+a*.45,w,z-h,z+h,y),(x+a,w*.34,z-.066,z+.034,y)],'dark')
    hull('Fairing',[(x-a-.03,.086,z,z+.04,y),(x-a*.2,w*1.04,z-.02,z+h,y),(x+a*.33,w*.94,z,z+h*1.29,y),(x+a,w*.46,z,z+.05,y)],'body')
    box('Plasma',(x,y+copysign(w,y),z-.072),(a*.93,.044,.052),'glow')
    cyl('Emitter',(x,y,z-h),w*.63,.036,'glow')
    beam('Support',(x,y,z+.07),(x*.74,y*.42,z+.76),.48,.32)

def us_tank(light):
    a=2.68 if light else 3.36
    w=1.396 if light else 1.836
    hull('Lower frame',[(-a+.041,.39*w,.671,.861),(-a+.573,.547*w,.363,.967),(a-.469,.566*w,.351,1.101),(a,.46*w,.712,.99)],'dark')
    hull('Inset',[(-a+.106,.45*w,.843,.938),(-a+.66,.641*w,.671,1.253),(-.6,.686*w,.691,1.428),(a-.612,.67*w,.67,1.419),(a,.559*w,.74,1.189)],'shade')
    hull('Crown',[(-a-.113,.277*w,.856,.999),(-a+.234,.492*w,.827,1.173),(-.559,.603*w,1.072,1.541),(a-.703,.603*w,1.119,1.54),(a-.037,.461*w,.992,1.229)],'body',.026,.31)
    ridgeDeck('US',a,w,light)
    deck('US',a,w)
    pitch=atan(.368/(a-.793))
    for s in S:
        y=s*(w-.406)
        for j in S:
            xx=j*(a*.5+.105)
            tread(xx,y,a-.313,.726,3 if light else 4,light)
        box('Bridge',(0,y,.814),(.337,.343,.532),'shade')
        box('Light',(0,s*(w-.081),.774),(.298,.117,.063),'glow',.008)
        for i in range(4):
            box('Grille',(a+.01,.472*s,.823+i*.086),(.072,.567,.043),'metal',.008)
        vents(a-1.017,s*.491,1.561,.592,.479,6)
        for j in range(2):
            xx=-a+.308+(j+.5)*(a-.943)*.5
            zz=1.173+(xx+a-.234)*tan(pitch)
            width=w*.303
            box('Well',(xx,s*.311*w,zz),((a-.943)*.5-.038,width,.058),'dark',.01,(0,-pitch,0))
            box('Plate',(xx,s*.311*w,zz+.032),((a-.943)*.5-.097,width-.047,.093),'body',.019,(0,-pitch,0))
            for direction in S:
                d=(a-.943)*.163*direction
                cyl('Bolt',(xx+d,s*.298*w,zz+.083+d*tan(pitch)),.03,.026,'shade',n=6,bevel=0)
        xx=-a+.438
        rod('Strut',(xx-.188,s*.725,1.105),(xx+.193,s*.753,1.201),.048,'metal',8)
        lamp(-a+.18,s*.671,.952,.204)
        box('Trace',(-a*.534,s*.19*w,1.342),((a-.79)*.98,.046,.029),'white',.004,(0,-pitch,0))
    hull('Median',[(-a-.147,.201,.919,1.006),(-a+.234,.25,1.101,1.197),(-.556,.206,1.471,1.571)],'accent',.008)
    cap(-1.029,0,1.471,.254)
    if light:
        socket(.026,1.523,.799)
        plinth('Fastback',[(-1.034,-.29),(-.23,-.926),(.656,-.694),(1.321,-.22),(1.321,.22),(.656,.694),(-.23,.926),(-1.034,.29)],1.655,2.121,'body',.65)
        for s in S:
            y=s*.594
            box('Side pod',(-.035,y,1.997),(.86,.261,.294),'shade',.029,(0,.06,-s*.13))
            lamp(-.482,y+s*.056,2.019,.186)
            topRail(-.085,s*.376,2.101,.52)
            box('Flash',(.556,s*.308,2.135),(.327,.109,.051),'accent',.006)
        cap(.291,0,2.111,.226)
        aerial(.659,-.171,2.102,.568)
        rod('Needle',(-3.09,0,1.89),(-.4,0,1.89),.077,'dark',10,.129)
        cyl('Tip',(-3.09,0,1.89),.084,.16,'glow','X')
        marker('Fire_Main',(-3.19,0,1.89))
        return

def bastion():
    # The two longitudinal track lanes cross four staggered pods per side.
    import forms
    forms.palette.update(iron='48433b',runner='272628',tread='776a5b',accent='345c84',
                         body='bba683',shade='80735d',fabric='55543e',webbing='948365',
                         crate='686655',clasp='a48757',white='dfd7bf',glow='93d1dc')
    hull('Keel',[(-3.31,.37,.526,.976),(-2.881,.591,.252,1.03),(2.79,.645,.286,1.363),(3.307,.617,.38,1.247)],'dark',.016)
    hull('Shadow channel',[(-3.162,1.252,.909,1.086),(-2.322,1.782,.889,1.515),(2.971,1.769,.861,1.479),(3.36,1.617,.882,1.257)],'black')
    hull('Deck',[(-3.31,.521,.804,1.016),(-2.38,1.221,.93,1.51),(-.872,1.646,.968,1.712),(2.912,1.606,.927,1.699),(3.36,1.452,.874,1.434)],'shade',.01)
    hull('Saddle',[(-3.115,.227,1.074,1.155),(-2.118,.532,1.26,1.573),(-1.167,.868,1.392,1.749),(2.84,.9,1.551,1.739),(3.39,.728,1.042,1.483)],'dark',.014)
    for s in S:
        for x,dx in [(-2.684,1.319),(-1.271,1.435),(1.229,1.453),(2.676,1.36)]:
            bastionPod(x,s,dx)
        panel(s*1.427,[(-.845,1.086),(-.453,.719),(-.301,.388),(.284,.388),(.523,.774),(.794,1.157)],'dark',.652)
        panel(s*1.774,[(-.502,.879),(-.309,.462),(.297,.462),(.466,.87)],'rubber',.048)
        for j in range(6):
            box('Slatted insert',(0,s*1.798,.516+.055*j),(.52+j*.026,.054,.027),'iron',0,(s*.42,0,0))
        for j in S:
            rod('Edge trim',(j*.32,s*1.815,.47),(j*.43,s*1.815,.873),.028,'tread',6)
        bastionDeck(s)
        for offset in (.19,.26):
            box('Hook',(-3.344,s*offset,.796),(.074,.047,.225),'shade',.01)
        box('Link',(-3.354,s*.225,.691),(.066,.113,.056),'shade',.018)
        box('Eye',(-3.27,s*.227,1.045),(.085,.051,.032),'dark',.004)
        beam('Marker',(-2.869,.341*s,1.279),(-2.616,.424*s,1.399),.037,.028,'clasp',.004)
        box('Service frame',(3.348,.837*s,1.226),(.128,.226,.703),'rubber')
        lamp(3.331,s*1.145,1.04,.389,True)
        vents(3.066,s*.512,1.634,.391,.641,6)
    box('Back',(3.362,0,1.082),(.125,1.192,.762),'dark')
    for i in range(8):
        box('Shelf',(3.431,0,.976+i*.073),(.072,1.071,.036),'metal',.004,(0,-.26,0))
    box('Spine',(3.457,0,1.214),(.038,.033,.589),'rubber',.006)
    socket(.573,1.761,1.034)
    bastionCrown()

def bastionPod(x,s,dx):
    a=dx/2-.069
    path=[(-a+.286,.066),(a-.286,.066),(a-.127,.128),(a,.322),(a,.686),(a-.168,.874),(-a+.168,.874),(-a,.686),(-a,.322),(-a+.127,.128)]
    for y in (.776,1.516):
        panel(y*s,[(x+i,h) for i,h in path],'runner',.534)
    for (u,z),(v,t) in zip(path,path[1:]+path[:1]):
        dist=hypot(u-v,z-t)
        n=max(1,round(dist/.194))
        angle=-atan2(t-z,v-u)
        for k in range(n):
            p=(k+.5)/n
            xx=x+u+(v-u)*p;zz=z+(t-z)*p
            for y in (.776,1.516):
                box('Pad',(xx,s*y,zz),(dist/n*.932,.591,.099),'iron',0,(0,angle,0))
                if abs(u)>.42 or abs(v)>.42:
                    for side in S:
                        box('Tread',(xx-.051*sin(angle),s*y+side*.111,zz-.051*cos(angle)),(dist/n*.826,.209,.027),'runner',0,(0,angle,0))
            box('Link',(xx,s*1.821,zz),(dist/n*.717,.027,.06),'tread',0,(0,angle,0))
            if zz>.165 and abs(u)>.44:
                for y in (.776,1.516):
                    box('Joint',(xx-.061*sin(angle),s*y,zz-.061*cos(angle)),(dist/n*.881,.028,.029),'metal',0,(0,angle,0))
    for j in (-1,0,1):
        cx=x+j*a*.63
        height=.295+.052*abs(j)
        radius=a*.306
        for size,sideOffset,width,material in [(1,1.809,.094,'rubber'),(.814,1.857,.027,'shade'),
                                              (.688,1.872,.012,'dark'),(.518,1.882,.021,'iron'),
                                              (.305,1.903,.043,'shade'),(.166,1.93,.015,'metal')]:
            cyl('Wheel',(cx,s*sideOffset,height),radius*size,width,material,'Y',14,0)
        for n in range(5):
            angle=n*tau/5+j*.27
            cyl('Stud',(cx+cos(angle)*radius*.411,s*1.895,height+sin(angle)*radius*.411),.012,.014,'tread','Y',5,0)
    for half,low,high,y,mat in [(a,.497,.947,1.856,'rubber'),(a-.018,.536,.931,1.885,'iron'),(a-.041,.566,.914,1.915,'shade')]:
        contour=[(-half,low+.132),(-half+.19,low),(half-.19,low),(half,low+.132),(half-.143,high),(-half+.143,high)]
        panel(s*y,[(x+u,h) for u,h in contour],mat,.038)
    for j in S:
        half=a-.068
        contour=[(.021,.589),(half-.18,.589),(half,.694),(half-.132,.896),(.021,.896)]
        panel(s*1.943,[(x+j*u,h) for u,h in contour],'body' if x*j>0 else 'webbing',.037)
        box('Clasp',(x+j*.266,s*1.973,.858),(.159,.038,.091),'iron',.006)
        box('Hinge',(x+j*.266,s*1.996,.863),(.128,.031,.047),'tread',.004)
        for k in (.08,half-.2):
            cyl('Fastener',(x+j*k,s*1.97,.657),.018,.019,'metal','Y',6,0)
    box('Recess',(x,s*1.965,.774),(.209,.024,.073),'iron',.005)
    box('Reflector',(x,s*1.98,.774),(.16,.018,.036),'clasp',.003)
    if x<-2:
        for y in (.776,1.516):
            box('Front shroud',(x-a-.029,s*y,.929),(.137,.452,.207),'iron',.022)
            for k in S:
                cyl('Bezel',(x-a-.105,s*y+k*.096,.931),.082,.047,'metal','X',12,0)
                cyl('Recess',(x-a-.128,s*y+k*.096,.931),.066,.015,'black','X',12,0)
                cyl('Lamp',(x-a-.138,s*y+k*.096,.931),.044,.013,'glow' if k<0 else 'glass','X',12,0)
            box('Brow',(x-a-.072,s*y,1.035),(.198,.443,.028),'shade',.006)

def bastionDeck(s):
    rows=[(-3.316,1.102,.318,1.553),(-2.955,1.343,.443,1.713),(-2.436,1.587,.511,1.84),(-1.34,1.678,.653,1.874),(-.57,1.729,.679,1.874),(.878,1.738,.651,1.861),(1.871,1.729,.614,1.84),(2.961,1.699,.612,1.813),(3.297,1.493,.566,1.69)]
    for i,(row,nextRow) in enumerate(zip(rows,rows[1:])):
        def profile(t):
            x,h,start,end=[u+(v-u)*t for u,v in zip(row,nextRow)]
            return [(x,s*y,z) for y,z in [(start-.119,1.008),(end-.042,1.041),(end,.997+(h-.997)*.344),(end-.244,h),(start,h),(start-.117,h-.083)]]
        loft('Shoulder',[profile(.007),profile(.993)],'body',.009)
        if i>=3:continue
        for paint,center,width,dz in [('white',.751,.023,.003),('accent',.865,.072,.003)]:
            line=[]
            for t in (.008,.992):
                x,h,start,end=[u+(v-u)*t for u,v in zip(row,nextRow)]
                y=s*(center+min(0,x+2.362)*.124)
                line.append([(x,y+u,h+v+.012) for u,v in [(-width,dz-.034),(width,dz-.034),(width,dz),(-width,dz)]])
            loft('Paint',line,paint)
    for i in range(6):
        def sill(row):
            x,h,start,end=row
            low=.93 if x<-.6 else .988
            return [(x,s*y,z) for y,z in [(.4,low),(end-.05,low),(end-.05,1.047),(end-.276,h-.04),(.4,h-.057)]]
        loft('Inner deck',[sill(rows[i]),sill(rows[i+1])],'shade')
    panel(s*1.795,[(-2.76,1.025),(-2.485,1.29),(-2.485,1.041)],'shade',.167)
    panel(s*1.749,[(-2.673,1.025),(-2.462,1.323),(-.691,1.39),(-.097,1.412),(.79,1.38),(.674,1.261),(-.117,1.263),(-.511,.852),(-1.129,.852),(-1.318,1.025)],'body',.265)
    for j,x in enumerate((-2.145,-1.605,-1.091)):
        box('Seam',(x,s*1.885,1.17),(.012,.011,.271),'shade',0)
    for w,m,offset in [(.214,'accent',.006)]:
        def stripe(cx,cy,z,ny,nz):
            return [(cx+dx,s*(cy+ny*(d+offset)),z+.069*dx+nz*(d+offset)) for dx,d in [(-w*.5,-.017),(w*.5,-.017),(w*.5,0),(-w*.5,0)]]
        loft('Shoulder wrap',[stripe(-1.272,1.237,1.709,0,1),stripe(-1.004,1.633,1.72,.3,1),stripe(-1.18,1.881,1.329,1,.4),stripe(-1.459,1.881,1.053,1,0)],m)
    for x in (-2.686,-2.347,-1.84):
        h=1.594+(x+2.436)*(.479 if x<-2.436 else .081)
        cyl('Deck stud',(x,s*1.274,h),.026,.028,'shade',n=7,bevel=0)
    for x in (-2.406,-2.173,-.531,1.943,2.248):
        cyl('Bolt',(x,s*1.889,1.158),.019,.036,'shade','Y',6,0)
    for x,z,length in [(-2.441,1.112,.213),(-1.943,1.256,.275),(-.513,1.171,.321),(2.316,1.302,.64)]:
        depth=1.885 if x<0 else 1.851
        box('Inset',(x,s*depth,z),(length,.011,.011),'shade',0)
        box('Offset',(x+length*.5,s*depth,z+.023),(.011,.011,.052),'shade',0)
        box('Catch',(x+length*.5+.052,s*depth,z+.049),(.113,.013,.016),'shade',0)
    for x,z,angle in [(-2.399,1.601,-.079),(-1.731,1.653,-.079),(-1.331,1.694,-.06),(2.517,1.731,.025)]:
        for y in (.739,1.452):
            box('Recess',(x,s*y,z),(.127,.036,.016),'shade',.003,(0,angle,0))
            box('Tongue',(x+.018,s*y,z+.009),(.063,.028,.009),'metal',0,(0,angle,0))
    for y in (1.326,):
        box('Cover',(-2.803,s*y,1.409),(.239,.302,.067),'dark',.014,(0,-.451,0))
        box('Hatch',(1.348,s*1.416,1.721),(.947,.39,.077),'dark',.028)
        vents(1.348,s*1.41,1.751,.737,.301,5)
        box('Rear',(3.06,s*1.311,1.653),(.396,.492,.161),'rubber',.04,(0,.244,0))
        box('Panel',(2.986,s*1.311,1.745),(.218,.283,.085),'shade',.016,(0,.244,0))
    panel(s*1.855,[(.412,1.274),(1.514,1.274),(1.663,1.558),(.211,1.558)],'dark',.063)
    for j in range(3):box('Rib',(.943,s*1.887,1.339+j*.063),(.782,.048,.028),'metal',.004)
    panel(s*1.793,[(1.673,1.248),(2.78,1.248),(3.058,1.392),(2.776,1.559),(1.885,1.559)],'body',.109)
    for y in (.84,1.308):
        for j in S:
            box('Clasp',(-2.098+j*.197,s*y,1.629+j*.016),(.107,.076,.069),'iron',.008,(0,-.079,0))
        rod('Handle',(-2.295,s*y,1.646),(-1.901,s*y,1.68),.017,'metal',8)
    for k in (-1,1):
        y=s*(1.068+k*.104)
        rod('Clamp',(-2.936,y,1.401),(-2.476,y,1.625),.022,'shade',8)
    for j in range(5):
        x=-2.898+j*.097
        z=1.406+j*.046
        box('Rib',(x,s*1.068,z),(.061,.209,.043),'iron',.008,(0,-.45,0))
    chord=[]
    for j in range(21):
        t=j/20
        chord.append((-.615+t*3.333,s*(1.914+.036*sin(pi*t)),1.182-.148*abs(sin(tau*t))+.088*t))
    for start,end in zip(chord,chord[1:]):
        rod('Cable',start,end,.021,'iron',7)
        rod('Cord',(start[0],start[1],start[2]-.043),(end[0],end[1],end[2]-.043),.011,'tread',6)
    for j in (0,10,20):
        x,y,z=chord[j]
        box('Clip seat',(x,s*1.883,z),(.111,.103,.157),'shade',.012)
        box('Clip',(x,s*1.956,z-.012),(.054,.064,.118),'metal',.005)
    for j in range(5):
        panel(s*1.857,[(x,h) for x,h in ((2.006+j*.098,1.384),(2.068+j*.098,1.384),(2.114+j*.098,1.47),(2.052+j*.098,1.47))],'shade',.008)

def bastionCargo():
    # Slightly compress the fabric under each canvas strap.
    def contour(t,lift=0):
        section=[]
        for i in range(16):
            angle=tau*i/16
            fold=.017*sin(4*angle+t*11)+.011*cos(7*angle-t*16)
            taper=.036*max(0,1-(.5-abs(t))*12)
            tuck=.027*exp(-((abs(t)-.286)*21)**2)
            r=.194-tuck-taper+fold+lift
            section.append((2.074+t*.984,-1.352+cos(angle)*r,2.397+sin(angle)*r*.83+.014*cos(18*t)))
        return section
    loft('Bedroll',[contour(i/30-.5) for i in range(31)],'fabric',0,True)
    for s in S:
        cx=2.074+s*.286*.984
        loft('Webbing',[contour(s*.286+v,.009) for v in (-.033,0,.033)],'webbing',0,True)
        box('Buckle',(cx,-1.506,2.413),(.085,.031,.072),'clasp',.008)
        box('Tongue',(cx,-1.527,2.413),(.048,.01,.036),'iron',0)
        for r in (.045,.101):
            ring('Fold',(2.074+s*.492,-1.352,2.386),r,.008,'shade','X',16,4)
    for side in S:
        y=side*1.381
        box('Carrier floor',(2.087,y,2.048),(1.174,.456,.044),'iron',.005)
        for j in S:
            box('Brace',(2.088+j*.477,side*1.17,2.106),(.081,.519,.118),'shade',.01)
        for z in (2.092,2.305):
            rod('Basket rail',(1.51,side*1.61,z),(2.675,side*1.61,z),.022,'tread',7)
            for x in (1.51,2.675):
                rod('Basket return',(x,side*.916,z),(x,side*1.61,z),.022,'tread',7)
        for j in range(7):
            x=1.51+1.165*j/6
            box('Upright',(x,side*1.611,2.19),(.038,.036,.286),'iron',.005)
        for j in range(14):
            x=1.512+j*.078
            for k in S:
                rod('Braid',(x,side*1.604,2.196-k*.108),(x+.078,side*1.604,2.196+k*.108),.006,'tread',5)
        for x,mat,height,length in [(1.837,'crate',.171,.573),(2.377,'shade',.169,.439)]:
            if side>0:height+=.17 if x<2 else .084
            roof=2.071+height
            box('Pack',(x,y,2.071+height*.5),(length,.366,height),mat,.026)
            box('Lid',(x,y,roof),(length+.015,.376,.06),'iron',.011)
            box('Cap',(x,y,roof+.033),(length-.045,.322,.032),mat,.008)
            for j in S:
                for k in S:
                    box('Hasp',(x+j*length*.31,y+k*.192,roof-.04),(.048,.019,.098),'tread',.004)
                if side>0:
                    box('Band',(x+length*.285*j,y,roof+.045),(.047,.351,.026),'webbing',.003)
                    box('Band',(x+length*.285*j,y+.182,roof-.081),(.047,.024,.228),'webbing',.003)
    for side in S:
        for x in (-.33,.429,1.034):
            y=side*1.026
            box('Rail seat',(x,y,2.412),(.076,.106,.044),'dark',.005)
            rod('Upright',(x,y,2.417),(x,y,2.522),.019,'shade',7)
        rod('Handrail',(-.33,side*1.026,2.522),(1.034,side*1.026,2.522),.019,'metal',8)
    for r,z,h,m in [(.288,2.674,.038,'metal'),(.257,2.704,.032,'rubber'),(.227,2.732,.046,'body')]:
        cyl('Round cover',(.16,0,z),r,h,m,'Z',24,.004)
    for j in range(8):
        angle=tau*j/8
        cyl('Latch',(.16+.196*cos(angle),.196*sin(angle),2.759),.011,.013,'iron','Z',6,0)
    def grip(x,y,z,width):
        for k in S:
            box('Seat',(x+k*width*.5,y,z+.024),(.038,.041,.064),'iron',.004)
        rod('Grip',(x-width*.5-.012,y,z+.056),(x+width*.5+.012,y,z+.056),.017,'metal',8)
    grip(.16,.017,2.75,.213)
    for k in S:
        box('Outer rib',(1.134,k*.173,2.729),(.537,.034,.048),'tread',.006)
    grip(1.184,0,2.714,.385)
    for x in (2.008,2.255):
        vents(x,0,2.5,.174,.665,4)
        for j in range(11):
            beam('Grid',(x-.098,-.315+j*.063,2.568),(x+.098,-.315+j*.063,2.568),.012,.011,'tread',0)
    for j in S:
        box('Back pad',(2.242,.514*j,2.509),(.403,.216,.055),'shade',.008)
        grip(2.242,.514*j,2.536,.293)

def bastionCrown():
    hull('Bed',[(-1.397,.366,1.893,2.036),(-.483,1.183,1.757,2.116),(1.981,1.223,1.785,2.153),(2.747,.894,1.849,2.027)],'black',.013)
    hull('Spine',[(-1.268,.334,2.002,2.158),(-.318,.768,1.942,2.467),(1.44,.896,1.931,2.532),(2.352,.907,1.97,2.442),(2.694,.728,1.939,2.293)],'dark',.014)
    plinth('Roof',[(-.663,-.49),(-.31,-.826),(1.409,-.942),(2.646,-.763),(2.646,.763),(1.409,.942),(-.31,.826),(-.663,.49)],2.092,2.502,'body',.856)
    for s in S:
        plinth('Cheek',[(-1.214,s*.411),(-.549,s*1.064),(.374,s*1.327),(1.179,s*1.328),(2.542,s*.951),(2.801,s*.708),(2.362,s*.342),(-.31,s*.511)],1.873,2.424,'body',.817)
        plinth('Bezel',[(-.691,1.306*s),(.932,1.306*s),(1.308,1.11*s),(.621,.828*s),(-.389,.726*s)],1.911,2.423,'body',.86)
        panel(1.283*s,[(-.66,1.977),(.883,1.977),(1.208,2.433),(-.294,2.433)],'shade',.11)
        panel(1.347*s,[(-.614,1.994),(.861,1.994),(1.152,2.418),(-.279,2.418)],'dark',.024)
        star(.249,1.366*s,2.209,.147)
        for j in range(3):
            box('Chevron',(.611+j*.062,1.364*s,2.196),(.034,.011,.125),'accent',0,(0,.27,0))
        for x,z in [(-.426,2.047),(-.197,2.371),(.802,2.046),(.983,2.379)]:
            cyl('Head',(x,1.366*s,z),.018,.024,'metal','Y',6,0)
        for x,z in [(-.391,2.039),(.821,2.374)]:
            box('Cut',(x,s*1.366,z),(.234,.017,.019),'black',0)
            box('Latch',(x+.061,s*1.38,z),(.077,.028,.037),'metal',.003)
        beam('Rear grille',(1.68,1.237*s,2.188),(2.567,1.015*s,2.188),.137,.311,'dark',.024)
        for j in range(10):
            box('Vent',(1.761+j*.079,s*(1.291-j*.02),2.183),(.037,.032,.223),'black',.005)
        box('Lamp',(-.644,s*.76,2.277),(.257,.067,.052),'glow',.008,(0,0,s*.585))
        plate(1.031,.486*s,2.488,1.237,.38,.116,'dark')
        plate(.784,.486*s,2.573,.477,.311,.091,'shade')
        plate(.774,.486*s,2.649,.386,.237,.034,'rubber')
        box('Sight',(.516,s*.486,2.603),(.028,.188,.052),'glass',.004)
        aerial(1.828,s*.478,2.482,.761)
        for j in range(3):
            box('Glow',(2.727,s*.331,2.029+j*.092),(.077,.372,.029),'glow',.007)
    plate(.16,0,2.481,.794,.623,.133,'rubber')
    plate(.16,0,2.609,.66,.505,.061,'dark')
    plate(1.126,0,2.495,.851,.528,.156,'dark')
    plate(1.137,0,2.64,.667,.421,.077,'shade')
    bastionCargo()
    box('Sensor',(.711,0,2.644),(.076,.403,.148),'black',.015)
    box('Lens',(.665,0,2.654),(.027,.065,.111),'glow',.005)
    for x,dx,w,z,h,m in [(-.826,.826,.686,2.146,.482,'black'),(-1.316,.497,.652,2.163,.507,'dark'),(-1.978,.921,.492,2.134,.451,'dark'),(-2.926,1.082,.413,2.134,.38,'dark'),(-3.933,1.081,.536,2.134,.552,'dark')]:
        box('Spine',(x,0,z),(dx,w,h),m,.057)
    for x in (-1.558,-1.873,-2.429,-3.404,-4.369):
        w=.478 if -3.3<x<-1.629 else .589
        box('Rim',(x,0,2.134),(.067,w,w*.976),'metal',.014)
    for s in S:
        box('Trace',(-3.236,s*.271,2.133),(1.776,.052,.131),'black',.012)
        box('Light',(-3.236,s*.303,2.133),(1.689,.021,.057),'glow',.005)
    box('Face',(-4.483,0,2.134),(.035,.407,.43),'black',.012)
    box('Cell',(-4.507,0,2.134),(.021,.079,.259),'glow',.005)
    marker('Fire_Main',(-4.521,0,2.134))

def small(f,light):
    if f=='US':return us_tank(True)
    if f=='RU':
        chassis(f,5.19,1.39,True)
        vents(1.827,0,1.58,1.344,1.139,7)
        socket(-.259,1.56,1.01)
        rod('Dome',(-.259,0,1.68),(-.259,0,1.966),1.254,'body',18,.941,.047)
        cyl('Band',(-.259,0,1.723),1.251,.083,'shade',n=18)
        for i in range(12):
            t=i*pi/6
            box('Scale',(-.259+1.065*cos(t),1.065*sin(t),1.874),(.48,.524,.095),'accent' if i in (2,4,8,10) else 'body',.019,(0,.624,t))
        cap(-.183,-.19,1.986)
        aerial(.398,.333,1.933)
        linegun(-1.061,-2.641,0,1.798,.164)
        return
    a=2.58 if light else 3.22
    w=1.48 if light else 1.815
    if light:
        hull('Skimmer',[(-a,.61,.949,1.189),(-1.53,w*.733,.84,1.513),(1.91,w*.743,.9,1.763),(a,.812,1.07,1.404)],'shade')
        hull('Rail',[(-a+.108,.42,1.13,1.241),(-1.53,.768,1.226,1.548),(1.91,.762,1.196,1.784),(a-.078,.369,1.167,1.498)])
        cap(-1.529,0,1.532,.222)
        for s in S:
            hover(0,s*1.13,2.61,.41,.369)
            y=s*1.106
            hull('Pylon',[(-2.403,.097,1.014,1.09,s*.723),(-1.476,.338,.812,1.363,y),(1.853,.339,.839,1.498,y),(2.416,.144,1.014,1.197,s*.829)],'dark')
            for i in range(5):
                x=-1.206+i*.646
                plate(x,y,1.091,.592,.714,.419+.031*i)
                if i in (0,4):vents(x,y,1.527+.031*i,.446,.448,4)
                else:box('Inset',(x,y,1.509+.031*i),(.479,.09,.03),'shade')
                panel(s*1.455,[(x-.283,1.214),(x-.139,1.33),(x+.275,1.33),(x+.159,1.216)],'accent')
            lamp(-1.523,y,1.231,.219)
            beam('Strut',(-1.93,s*.491,1.41),(-1.139,s*.491,1.599),.084,.072,'metal')
            slash(-1.03,s*1.56,.4,.22,.352)
            lamp(-a+.053,.45*s,1.077)
            vents(1.848,s*.568,1.779,.666,.547)
    else:
        chassis(f,2*a,w)
        deck(f,a,w)
    z=1.731 if light else 1.534
    r=.885 if light else 1.297
    socket(.187,z,r*.889)
    hull('Cap',[(-r,.52*r,z+.168,z+.476),(-r*.44,r,z+.102,z+.732),(r*.87,r,z+.131,z+.751),(1.38*r,.711*r,z+.211,z+.556)])
    for s in S:
        panel(s*(r+.006),[(.034*r,z+.181),(.443*r,z+.181),(.805*r,z+.548),(.289*r,z+.548)],'accent')
        if not light:aerial(.743,s*.682,z+.727,.599)
        lamp(r*1.36,s*r*.392,z+.361,.31,True)
    plinth('Roof',[(-.497*r,-.312*r),(-.115*r,-.542*r),(.611*r,-.426*r),(.878*r,0),(.611*r,.426*r),(-.115*r,.542*r),(-.497*r,.312*r)],z+.721,z+.846,'shade',.83)
    cap(.471,0,z+.84)
    plate(.037,.229,z+.821,.469,.251,.191,'body')
    lamp(-.197,.229,z+.951,.179)
    linegun(-r*.866,-2.525 if light else -4.421,0,z+.362,.11 if light else .191,'body')
    for s in S:
        mid=.882*r*s
        plinth('Facet',[(-.933*r,.321*r*s),(-.474*r,.954*r*s),(.043*r,1.068*r*s),(.341*r,.694*r*s),(-.451*r,.256*r*s)],z+.193,z+.796,'body',.734)
        plate(.728*r,s*.664*r,z+.695,.719*r,.294*r,.113,'shade')
        box('Optic',(-.217*r,.39*r*s,z+.786),(.482*r,.211*r,.146),'dark',.019)
        box('Lens',(-.46*r,.39*r*s,z+.798),(.033,.164*r,.067),'glass',.004)
        vents(.661*r,s*.664*r,z+.826,.431*r,.237*r,4)
        topRail(.056*r,s*.86*r,z+.734,.526*r)
        box('Tangent',(.852*r,s*.927*r,z+.431),(.096,.094,.41),'dark',.008,(0,.44,0))
        if not light:
            for j in range(3):
                box('Deck rib',(-2.491+.173*j,.549*s,1.414+.021*j),(.071,.457,.095),'metal',.009,(0,-.115,0))
    for s in S:box('Lumen',(-2.83 if not light else -1.835,s*(.18 if not light else .107),z+.36),(1.157 if not light else .762,.03,.047),'glow')

def artillery(f):
    a=3.59
    w=1.785
    chassis(f,2*a,w)
    deck(f,a,w)
    if f=='RU':
        hull('Cabin',[(-2.69,.618,1.25,1.55),(-2.081,.69,1.27,1.98),(-1.448,.65,1.37,1.99)])
        box('Glass',(-2.424,0,1.799),(.59,.999,.099),'glass',.02,(0,-.61,0))
    for s in S:
        if f=='CN':
            y=s*1.29
            hull('Tower',[(-1.885,.397,1.35,1.669,y),(-.691,.505,1.287,2.729,y),(2.964,.505,1.329,2.729,y),(3.368,.433,1.424,2.37,y)])
            box('Paint',(-.101,y,2.736),(.532,.906,.039),'accent')
            box('Stripe',(1.09,s*1.797,2.122),(3.94,.032,.324),'accent')
            vents(2.51,y,2.758,.751,.603)
        if f=='US':
            panel(s*.976,[(-1.759,1.522),(-.176,2.522),(2.959,2.461),(3.159,1.561)],'body',.446)
            stripes(.972,s*1.212,2.021)
            star(1.883,s*1.208,2.092,.203)
        for i in range(3):
            x=.253+i*.877
            if f in ('US','CN'):
                outer=1.248 if f=='US' else 1.837
                capHeight=2.471 if f=='US' else 2.729
                box('Tie',(x,s*outer,1.974),(.071,.125,.841),'shade',.013,(0,-.138,0))
                for j in S:
                    cyl('Stud',(x-.039*j,s*(outer+.07),2.022+.257*j),.046,.045,'metal','Y',7,0)
                topRail(x,s*(outer-.194),capHeight-.02,.531)
        if f=='JP':
            plate(-1.679,s*.777,1.488,1.26,.395,.251)
            vents(-1.665,s*.776,1.751,.667,.302,5)
        plate(-.711,s*.493,1.459,.477,.392,.188,'shade')
        lamp(-.942,s*.493,1.591,.199)
    socket(1.284,1.557,.735)
    z=2.321
    cyl('Wheel',(1.44,0,z),.621,1.585,'shade','Y')
    for s in S:
        beam('Arm',(.416,.61*s,1.523),(1.398,.61*s,z),.287,.472)
        cyl('Plate',(1.44,s*.8,z),.419,.065,'body','Y')
        cyl('Pin',(1.44,s*.84,z),.201,.07,'metal','Y')
    def pt(x):return (x,0,z+(1.42-x)*(.138 if f in ('JP','US') else .044))
    if f=='RU':
        xs=[(-4.378,.481),(-4.037,.418),(-3.84,.39),(-2.437,.232),(-1.041,.24),(-.838,.421),(-.481,.421),(-.325,.612),(.261,.612),(.42,.856),(1.24,.967),(1.696,.967),(2.257,.824),(2.511,.614)]
        for i,((x,r),(xx,rr)) in enumerate(zip(xs,xs[1:])):
            rod('Bell',pt(x),pt(xx),r,'accent' if i in (1,10) else ('dark' if i in (3,5,7) else 'body'),16,rr,.014)
        cyl('Opening',pt(-4.421),.384,.083,'black','X')
    else:
        w={'US':.566,'CN':.415,'JP':.339}[f]
        for i,(x,xx) in enumerate(zip([-4.697,-4.16,-3.75,-2.319,-.88,.631,1.501],[-4.16,-3.75,-2.319,-.88,.631,1.501,2.61])):
            beam('Lance',pt(x),pt(xx),w*2,(w*1.246 if f=='JP' else w*1.621),'accent' if i==1 and f!='JP' else ('shade' if i>4 else 'body'),.082)
        box('Inset',pt(-4.736),(.097,w*1.645,w*1.09),'dark')
        box('Glow',pt(-4.794),(.041,w*1.424,.068),'glow')
        if f=='US':beam('Blue',(-4.666,0,pt(-4.666)[2]+.46),(.596,0,pt(.596)[2]+.46),.339,.04,'accent')
    marker('Fire_Main',pt(-4.817 if f!='RU' else -4.526))

def wheel(x,s,w):
    y=(w-.202)*s
    cyl('Tyre',(x,y,.687),.634,.563,'rubber','Y',20,.058)
    for i in range(22):
        a=tau*i/22
        box('Block',(x+.643*sin(a),y,.687+.643*cos(a)),(.14,.532,.088),'rubber',0,(0,a,.084*(-1)**i))
    for j,(r,m) in enumerate([(.451,'black'),(.373,'metal'),(.291,'shade'),(.172,'dark')]):
        cyl('Hub',(x,y+s*(.291+j*.018),.687),r,.05,m,'Y',12,.006)
    for i in range(6):
        a=tau*i/6
        cyl('Stud',(x+.224*cos(a),y+.352*s,.687+.224*sin(a)),.034,.037,'metal','Y',6,0)
    panel(s*(w+.076),[(x-.844,1.075),(x-.523,1.528),(x+.531,1.528),(x+.833,1.084),(x+.657,1.084),(x+.462,1.351),(x-.432,1.351),(x-.691,1.075)],'shade',.149)

def truck(f,apc):
    jp=f=='JP'
    a=3.702
    w=1.444 if not jp else 1.536
    if apc and f=='RU':
        chassis(f,2*a,w)
    else:
        hull('Bed',[(-a,.7*w,.781,1.241),(-a+.64,w-.21,.44,1.476),(a-.411,w-.224,.452,1.504),(a,w-.246,.718,1.231)],'dark')
        hull('Rim',[(-a,.727*w,.941,1.287),(-a+.87,w,1.088,1.64),(a-.435,w,1.086,1.659),(a,.79*w,1.003,1.376)])
        for s in S:
            if f=='CN' and not apc:
                for x in (-2.34,0,2.34):
                    cyl('Plate',(x,s*.979,.485),.495,.358,'shade')
                    cyl('Glow',(x,s*.979,.285),.396,.058,'glow')
                box('Line',(0,s*w,1.336),(6.009,.047,.21),'accent')
            else:
                xs=(-2.156,.257,1.962) if jp else ((-2.139,.464,2.366) if f=='US' and not apc else (-2.459,-.899,1.036,2.569))
                for x in xs:
                    wheel(x,s,w)
                    if jp and apc:
                        panel(s*(w+.194),[(x-.723,.693),(x-.481,1.233),(x+.422,1.261),(x+.678,.798)],'body',.18)
    x=3.572 if apc else -.783
    h=2.666 if apc else 2.178
    hull('Cab',[(-a+.012,.683*w,1.151,1.398),(-2.126,w,1.241,h-.27),(x-.294,w,1.186,h-.179),(x,.809*w,1.353,h-.231)])
    hull('Canopy',[(-3.662,.656*w,1.349,1.452),(-2.266,w*.955,1.531,h-.14),(min(-1.341,x-.01),w*.95,1.638,h-.15)],'glass')
    hull('Roof',[(-2.472,.789*w,h-.436,h-.304),(-1.984,.927*w,h-.349,h),(x-.23,w*.948,h-.36,h),(x,.796*w,h-.331,h-.124)])
    cap(-1.628,0,h,.376)
    if apc:
        for i in range(4):box('Panel',(-.763+i,0,h),(.946,1.361,.101),'body',.035)
        for j in S:
            box('Rear door',(3.593,j*.424,1.463),(.186,.809,1.752),'shade')
            for i in range(5):box('Rib',(3.705,j*.414,1.05+i*.209),(.064,.771,.088),'dark')
        if f=='US':
            box('Top stripe',(.409,0,h+.06),(4.888,.484,.024),'accent')
        if f=='RU':aerial(.233,.656,h)
    for s in S:
        lamp(-3.699,s*.712,1.198,.462)
        lamp(3.689,s*.906,1.181,.391,True)
        y=s*(w+.031)
        panel(y,[(-2.298,1.609),(-2.091,h-.32),(-1.292,h-.327),(-1.536,1.612)],'glass',.103)
        if jp:
            flag(-.671 if apc else -1.126,y,1.876 if apc else 1.67,.179)
            slash(2.216 if apc else -.27,y,1.919 if apc else 1.429,.612,.436)
            if apc:panel(y,[(2.831,1.601),(3.409,2.87),(3.678,2.814),(3.52,1.17)],'body',.164)
        elif f=='US':
            if apc:
                box('Line',(.066,y,1.843),(3.533,.049,.208),'accent')
                slash(2.041,y,2.036,.326,.51,'accent',.493)
                star(2.848,y,2.044,.205)
            else:stripes(-.769,y,1.561,.49)
        elif f=='RU':
            slash(2.46 if apc else -1.169,y,1.822 if apc else 1.581,.721,.576)
            for j in range(2):slash((1.585 if apc else -1.993)+.19*j,y,1.825 if apc else 1.621,.133,.346,'white')
        if apc:
            for i in range(3):
                box('Slot',(-.526+i*1.213,y,2.216),(.825,.066,.121),'black')
            vents(2.619,s*.938,h,.823,.477)
            box('Beacon',(-1.642,s*.952,h),(.661,.266,.16),'dark')
            lamp(-1.981,s*.952,h)
            if f=='CN':box('Belt',(.374,y,1.9),(5.856,.041,.167),'accent')
        else:vents(-.234,s*.876,1.672,.681,.572)
        if apc:
            for j in range(3):
                x=-.494+1.217*j
                panel(y+s*.047,[(x-.517,1.636),(x+.488,1.636),(x+.523,1.773),(x-.469,1.748)],'shade',.052)
                box('Rib',(x+.511,y+s*.047,2.031),(.063,.077,.697),'shade',.009,(0,.037,0))
                box('Window',(x-.029,y+s*.041,2.217),(.629,.026,.067),'glass',.007)
                panel(y+s*.034,[(x-.532,2.336),(x+.438,2.336),(x+.52,2.544),(x-.458,2.544)],'body',.061)
                for sign in S:
                    cyl('Stud',(x+.31*sign,y+.071*s,2.432),.031,.028,'metal','Y',7,0)
                plate(x,s*.952,h-.047,1.111,.481,.109,'shade')
                topRail(x,s*.953,h+.042,.682)
            for dx in (-.263,.773,1.783):
                box('Divider',(dx,0,h+.072),(.036,1.273,.033),'dark',.007)
            beam('Cabin rim',(-3.587,s*.696,1.485),(-2.25,s*.941,h-.098),.079,.056,'shade')
            box('Mast',(-1.351,s*.484,h+.107),(.375,.213,.281),'shade')
            box('Scope',(-1.544,s*.484,h+.159),(.033,.169,.094),'glass',.005)
        else:
            for j in (0,1,2):
                x=.348+j*1.166
                plate(x,s*(w-.346),1.579,.958,.534,.194,'shade')
                topRail(x,s*(w-.243),1.754,.563)
                skirt(x,s,w,.961,1.196,1.638,'shade')
        box('Roll cage',(-1.259,s*(w+.051),1.951 if apc else 1.674),(.056,.047,.662 if apc else .314),'metal',.012,(0,.199,0))
        box('Bumper',(-3.713,s*.489,.893),(.133,.792,.144),'metal',.016)
        lamp(-3.679,s*.846,1.219,.196)
    if not apc:pods(f)

def pods(f):
    socket(1.348,1.712,.771)
    for s in S:
        beam('Pylon',(.941,s*.479,1.741),(1.292,s*.888,2.503),.414,.515)
    if f=='RU':
        hull('Case',[(-.677,1.066,2.519,3.342),(-.502,1.205,2.344,3.512),(3.329,1.205,2.344,3.512),(3.695,1.012,2.474,3.386)],'shade')
        for x in (-.194,.984,1.364,2.551,3.071):
            box('Band',(x,0,2.929),(.266,2.472,1.224),'accent' if x>2 else 'body',.081)
        for i in range(4):box('Grille',(3.71,0,2.696+i*.16),(.082,1.59,.075),'black')
        for j in range(2):
            for i in range(7-j):cyl('Cell',(-.734,.308*(i-3+j/2),2.754+.327*j),.148,.198,'accent','X',6)
        marker('Fire_Main',(-.867,0,2.943))
        return
    for s in S:
        y=.883*s
        if f=='JP':
            for x,l,r,m in [(1.334,3.431,1.071,'body'),(-.385,.141,1.078,'dark'),(2.274,.131,1.113,'shade')]:
                box('Diamond',(x,y,2.796),(l,r,r),m,.052,(pi/4,0,0))
            rod('Tail',(3.047,y,2.796),(3.788,y,2.796),.747,'shade',4,.071)
            for i in range(-1,2):
                for j in range(-1,2):cyl('Cell',(-.493,y+.18*(i+j),2.796+.18*(i-j)),.111,.136,'accent','X',10)
            marker('Fire_'+('L' if s<0 else 'R'),(-.596,y,2.796))
        elif f=='US':
            for x in (.223,2.582):
                box('Pod',(x,y,2.692),(2.125,1.515,1.084),'body',.187)
                box('Band',(x-.295,y,2.692),(.329,1.553,1.111),'accent',.101)
                box('Plate',(x-1.062,y,2.692),(.079,1.286,.847),'black')
                for j in range(3):
                    for i in range(4-j%2):cyl('Cell',(x-1.131,y+(i-1.5+.5*(j%2))*.296,2.443+.25*j),.098,.096,'glow','X',6)
                lamp(x+1.036,y,2.674,.35,True)
            marker('Fire_'+('L' if s<0 else 'R'),(-1.02,y,2.694))
        else:
            x=1.288+s*.761
            z=2.457+s*.149
            box('Pod',(x,y,z),(2.763,1.426,.928),'body',.124,(0,-.136,0))
            box('Rim',(x-1.371,y,z-.182),(.163,1.398,.916),'accent',.041,(0,-.136,0))
            for j in range(4):
                for i in range(3):
                    box('Cell',(x-1.479+i*.035,y+(j-1.5)*.322,z-.437+.25*i),(.103,.28,.213),'metal',.02,(0,-.136,0))
            marker('Fire_'+('L' if s<0 else 'R'),(x-1.622,y,z-.189))

def glider(light):
    a=2.633 if light else 3.354
    r=.879 if light else 1.176
    hull('Keel',[(-a,.077,1.127,1.204),(.413,1.371,.45,1.513),(a-.811,1.328,.549,1.546),(a,.569,.758,1.207)],'dark')
    hull('Mantle',[(-a-.131,.062,1.168,1.21),(-.565,1.034,.942,1.573),(a-.811,1.082,1.153,1.591),(a-.144,.392,1.011,1.303)])
    for s in S:
        for j in S:
            hover(.51+j*a*.54,s*(1.317 if light else 1.721),a*.492,.493,.553)
        y=s*1.038
        hull('Blade',[(-a+.451,.083,1.076,1.104,s*.157),(.042,.511,.896,1.294,y),(a-.401,.355,1.041,1.466,s*1.205),(a,.043,1.411,1.433,s*.986)])
        slash(a-1.19,s*1.534,1.224,.438,.299,'accent',.42)
        lamp(a-.028,s*.309,1.011,.286,True)
        if light:cyl('Sun',(-.305,y,1.324),.175,.042,'accent')
        for j in S:
            x=.51+j*a*.54
            y=s*(1.317 if light else 1.721)
            plate(x+.153,y,.876,.892,.439,.165,'shade')
            vents(x+.153,y,1.051,.616,.372,5)
            beam('Trim',(x-.826,y+s*.349,.802),(x-.318,y+s*.44,.859),.043,.064,'accent')
        plate(-.471,s*.648,1.476,.895,.28,.157,'shade')
        box('Strip',(-.47,s*.648,1.636),(.592,.071,.022),'glow')
    socket(.527,1.599,r*.77)
    hull('Facet',[(.52-r*1.57,.326,1.732,1.889),(.44,r,1.741,2.336),(.61+r*.668,r*.771,1.772,2.233),(.55+r*1.322,.327,1.891,1.982)])
    cap(.741,0,2.287,.257)
    for s in S:
        plinth('Fin',[(-.322,s*.294),(.286,s*.874*r),(.967,s*.644*r),(.339,s*.295)],1.893,2.349,'shade',.728)
        box('Eye',(.33,s*.476,2.36),(.441,.142,.113),'dark',.013)
        lamp(.103,s*.476,2.356,.097)
    for s in S:
        if light:
            beam('Ear',(.704,.519*s,2.042),(1.343,1.044*s,2.951),.161,.194,'body')
            beam('Paint',(.744,.543*s,2.243),(1.214,1.019*s,2.898),.191,.093,'accent')
        else:
            cyl('Badge',(.462,s*r*.933,2.034),.252,.171,'shade','Y',24,.01)
            flag(.462,s*(r*.933+.093),2.034,.192)
            aerial(1.215,s*.682,2.139)
    linegun(-.342,-2.511 if light else -3.591,0,1.861,.076 if light else .107,'body')

def spine(points,mat='body',ratio=.56,n=10):
    rings=[]
    for i,(x,y,z,r) in enumerate(points):
        tangent=Vector(points[min(i+1,len(points)-1)][:3])-Vector(points[max(i-1,0)][:3])
        axis=tangent.to_track_quat('X','Z').to_matrix()
        rings.append(transform([(0,r*cos(tau*j/n),r*ratio*sin(tau*j/n)) for j in range(n)],(x,y,z),axis))
    loft('Chitin',rings,mat,0,True)

def shell(x,y,z,a,w,h,s=1):
    pts=[(x-a,y,z-.16,.031),(x-a*.38,y+s*.051,z+.03,w*.674),(x+a*.127,y+s*.078,z+.126,w),(x+a*.671,y+s*.126,z+.153,w*.639),(x+a,y+s*.183,z+.313,.024)]
    spine(pts,'body',h/w)
    for i in (-.63,0,.63):
        spine([(u,v+i*r,t+h*r/w*sqrt(1-i*i),max(.009,r*.048)) for u,v,t,r in pts],'light' if i==0 else 'metal',.916,6)

def alien(k):
    small=k==2
    z={1:1.241,2:1.034,3:1.702,4:1.005,6:1.078}[k]
    a=2.338 if small else 3.181
    w=1.034 if small else 1.309
    ball('Heart',(0,0,z),(a,w,.716 if k!=6 else .958),'dark',n=24,rings=12)
    for i in range(6):
        x=(i-2.5)*a*.301
        weight=sqrt(1-(x/a)**2)
        shell(x,0,z+.57*weight,.929,w*weight,.386*weight)
        for side in S:
            y=side*.689*w*weight
            spine([(x-.564,y*.757,z+.843*weight,.026),(x-.304,y,z+.899*weight,.153),(x+.114,y*1.196,z+1.113*weight,.142),(x+.431,y*1.24,z+1.292*weight,.011)],'light',.615,8)
        if k==6:
            ball('Fold',(x,0,z-.138),(.608,w*weight+.195,.911*weight),'shade')
            ring('Seam',(x,0,z-.158),weight*.816,.05,'glow','X')
        for s in S:
            ball('Pearl',(x,s*w*weight,z+.048),(.321,.174,.144),'glow',(0,-.326,0),12,6)
    for s in S:
        spine([(-a-.337,0,z-.41,.019),(-a+.056,s*.541,z+.033,.246),(-a*.49,s*w,z+.216,.327),(.178,s*(w+.101),z+.278,.286),(a*.73,s*w*.848,z+.231,.319),(a+.386,s*.476,z-.386,.031)],'metal')
        spine([(-a-.232,0,z-.418,.024),(-a+.066,s*.552,z+.012,.048),(-a*.49,s*w,z+.336,.048),(.162,s*(w+.101),z+.419,.036),(a*.73,s*w*.847,z+.392,.039),(a+.246,s*.476,z-.297,.012)],'glow')
        if k in (1,2,4):
            for j in ((0,) if small else S):
                x=j*a*.533
                p=[(x-.986,s*1.464,z-.851,.022),(x-.827,s*1.839,z-.267,.261),(x-.438,s*1.848,z+.041,.496),(x+.111,s*1.73,z+.296,.772),(x+.731,s*1.378,z+.311,.678),(x+1.263,s*1.349,z+.033,.062)]
                if small:p=[(u*1.83,v,t,r) for u,v,t,r in p]
                spine(p,'shade',.611)
                for i in range(4):
                    shell(x-.142+i*.241,s*(1.724-.092*i),z+.263+.063*i,1.49 if small else .97,.752-.062*i,.297,s)
                spine([(u,v+s*r*.942,t+.044,.034) for u,v,t,r in p],'accent',1,7)
        if k in (3,6):
            for x in (-1.922,0,1.922):
                p=[(x-.076,s*.734,z,.411),(x+.195,s*1.33,z+.016,.536),(x+.326,s*1.812,z-.326,.441),(x+.219,s*2.113,.479,.338),(x-.367,s*2.303,.326,.49),(x-.696,s*2.364,.093,.016)]
                if k==6:
                    p=[(x-.473,s*.834,z+.186,.332),(x-.386,s*1.409,.931,.406),(x+.186,s*1.691,.546,.389),(x+.859,s*1.81,.145,.043)]
                spine(p,'metal',.652)
                spine([(u,v,t+.244*r,r*.809) for u,v,t,r in p],'body',.662)
                spine([(u,v+s*r*.901,t,.033) for u,v,t,r in p],'light',1,6)
                if k==3:ball('Pad',(x-.321,s*2.258,.151),(.421,.394,.151),'dark')
        if k==4:
            y=s*1.321
            for i in S:
                spine([(-.991,y,z+.382,.028),(-.026,y+i*.538,z+.725,.428),(.712,y+i*.653,z+1.017,.387),(1.751,y+i*.561,z+1.381,.318),(2.087,y+i*.676,z+1.843,.029)],'body',.893)
            for i in range(3):
                for j in S:
                    ball('Seed',(-.071+i*.592,y+.274*j,z+1.053+i*.301),(.461,.24,.249),'glow',(0,-.627,0))
            marker('Fire_'+('L' if s<0 else 'R'),(-.653,y,z+1.223))
    if k in (1,2,3):
        group('Turret',(0,0,z+.71))
        if k==3:
            for i in range(7):
                x=.166-i*.521
                zz=z+.627+i*.228
                r=.844-i*.052
                ball('Bud',(x,0,zz),(.721,r,r),'body',(0,.371,0))
                ring('Lip',(x-.214,0,zz+.131),r*.934,.064,'light','X')
            ball('Core',(-3.523,0,z+2.197),(.25,.35,.38),'glow')
            marker('Fire_Main',(-3.821,0,z+2.245))
        else:
            shell(.027,0,z+.936,1.483,1.002,.409)
            ball('Eye',(-1.049,0,z+.883),(.364,.354,.224),'glow')
            points=[(-a-1.041,0,z+.51,.021),(-a+.316,0,z+.413,.171),(-1,0,z+.491,.354),(-.147,0,z+1.189,.374),(.852,0,z+1.493,.044)]
            spine(points,'metal',1)
            spine([(x,y,t+.833*r,r*.63) for x,y,t,r in points],'glow',.583)
            marker('Fire_Main',points[0][:3])

def models(f,k):
    if f=='AX':return alien(k)
    if k in (4,6):return truck(f,k==6)
    if k==3:return artillery(f)
    if f=='JP':return glider(k==2)
    if f=='US' and k==1:return bastion()
    return small(f,k==2)
