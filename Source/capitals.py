"""Render the sky dreadnought collection using Blender background mode.
Pass optional model IDs after -- to regenerate particular ships.
"""
from pathlib import Path
import sys
source=Path(__file__).resolve().parent
sys.path.insert(0,str(source))
import forms
import air
from forms import *

sides=(-1,1)
names={'US':'Highwater','RU':'Zarya','CN':'Horizon','JP':'Hoshizora','AX':'Vesper'}

def faceplate(x,y,z,l,w,h,material='body',corner=.13):
    a,b=l/2,w/2
    c=min(w,l)*corner
    outline=[(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
    plan('Laminate',[(u+x,v+y) for u,v in outline],z-h/2,z+h/2,material,min(h/6,.017))

def register(x,y,z,sideSign,count,step,base='glow',axis='X'):
    for i in range(count):
        d=(i-(count-1)/2)*step
        pos=(x+d,y,z) if axis=='X' else (x,y+d,z)
        size=(step*.67,.014,.026) if axis=='X' else (.014,step*.67,.026)
        mat=base if (i+sideSign)%5 else 'glass'
        box('Window',pos,size,mat,0)

def radiator(x,y,z,l,w,n):
    faceplate(x,y,z,l,w,.043,'shade')
    box('Cooling channel',(x,y,z+.023),(.91*l,.81*w,.018),'black',.004)
    for i in range(n):
        u=(i-(n-1)/2)*l*.82/n
        box('Cooling fin',(x+u,y,z+.041),(.34*l/n,w*.79,.033),'metal',0,(0,-.41,0))
    for s in sides:
        box('Flashing',(x,y+s*w*.435,z+.028),(.78*l,.016,.022),'light',0)

def balcony(x,y,z,length,sign):
    box('Gallery',(x,y,z),(length,.084,.128),'black',.011)
    box('Sill',(x,y+sign*.047,z-.069),(length+.025,.091,.021),'metal',.004)
    count=max(3,int(length/.136))
    register(x,y+sign*.047,z,sign,count,.115)
    for i in range(1,count//3+1):
        xx=x+(i*3-(count+1)/2)*.115
        box('Truss',(xx,y+sign*.054,z),(.036,.051,.156),'shade',0,(0,.29,0))

def catwalk(x,y,z,l,s):
    box('Inset',(x,y,z),(l,.16,.23),'shade',.015)
    box('Gangway',(x,y+s*.084,z),(.94*l,.024,.154),'dark',.005)
    for j in range(7):
        u=x+(j-3)*.126*l
        box('Brace',(u,y+s*.113,z),(.047,.057,.192),'metal',.006,(0,.26*(-1)**j,0))
        box('Marker',(u+.051,y+s*.097,z+.019),(.044,.022,.025),'glow' if j%3==0 else 'light',0)
    box('Rail',(x,y+s*.145,z+.02),(.94*l,.017,.017),'metal',0)
    for j in sides:
        box('Curb',(x,y+s*.099,z+.134*j),(.96*l,.071,.043),'body',.005)
        for v in sides:
            box('Cap',(x+v*l*.431,y+s*.139,z+.136*j),(.043,.021,.051),'accent',.004)

def service(x,y,z,l,w):
    faceplate(x,y,z,l,w,.052,'shade')
    faceplate(x,y,z+.031,l*.923,w*.855,.044,'body')
    for j in sides:
        for k in sides:
            box('Hinge',(x+k*l*.378,y+j*w*.383,z+.068),(.057,.042,.024),'metal',.004)
        box('Mark',(x-.16*l,y+.13*w*j,z+.061),(.279*l,.052*w,.015),'light',0)
    box('Latch',(x+.25*l,y,z+.06),(.112*l,w*.396,.027),'dark',.004)

def fieldLens(x,y,z,r,spinning=False):
    for factor,lev,h,key in [(1,-.055,.23,'shade'),(.87,.092,.081,'metal'),(.76,.144,.038,'black')]:
        cyl('Well',(x,y,z+r*lev),r*factor,r*h,key,'Z',24,.009)
    if spinning:group('Dish',(x,y,z))
    for d,e,t,paint in [(.96,.048,.042,'metal'),(.78,.148,.027,'glow'),(.52,.17,.084,'body'),(.36,.225,.046,'glow')]:
        ring('Shield coil',(x,y,z+r*e),r*d,r*t,paint,n=24,m=5)
    for i in range(8):
        a=tau*i/8
        box('Phase block',(x+.66*r*cos(a),y+.66*r*sin(a),z+.207*r),(.235*r,.235*r,.158*r),
            'light' if i%2 else 'shade',.005,(0,0,a))
        if i%2==0:
            box('Index',(x+.663*r*cos(a),y+.663*r*sin(a),z+.29*r),(.132*r,.047*r,.012*r),'glow',0,(0,0,a))
    ball('Field core',(x,y,z+.17*r),(.31*r,.31*r,.26*r),'glass',n=16,rings=6)
    ring('Charge',(x,y,z+.403*r),r*.13,r*.035,'glow',n=16,m=5)
    if spinning:group()

def battery(x,y,z,index,scale=1):
    def pos(a,b,c):return x+scale*a,y+scale*b,z+scale*c
    group('Bank_%02d'%index,(x,y,z))
    if faction=='AX':
        ball('Lobe',pos(0,0,.073),(.34*scale,.24*scale,.218*scale),'shade',n=16,rings=9)
        ball('Corona',pos(-.25,0,.135),(.16*scale,.13*scale,.13*scale),'glow',n=12,rings=7)
        for s in sides:
            air.spline([(*pos(a,s*b,c),d*scale,e*scale) for a,b,c,d,e in [
                (.42,.03,.02,.026,.034),(.08,.147,.19,.125,.14),(-.25,.121,.22,.082,.078),
                (-.49,.094,.187,.053,.06),(-.69,.047,.167,.008,.016)]],'light',9,3)
        marker('Fire_%02d'%index,pos(-.704,0,.167))
    else:
        for r,d,h,paint in [(.287,.035,.124,'shade'),(.232,.113,.061,'black'),(.225,.148,.031,'metal')]:
            cyl('Base',pos(0,0,d),r*scale,h*scale,paint,'Z',12,.005)
        hull('Prism',[(x+a*scale,b*scale,z+c*scale,z+d*scale,y) for a,b,c,d in
            [(-.226,.18,.169,.281),(-.081,.274,.139,.411),(.194,.237,.154,.377),(.305,.163,.216,.317)]],'body',.014)
        box('Dorsal optic',pos(.045,0,.406),(.16*scale,.135*scale,.051*scale),'dark',.008)
        box('Glass',pos(-.036,0,.417),(.01*scale,.11*scale,.023*scale),'glow',.001)
        for s in sides:
            beam('Chevron',pos(.151,.223*s,.329),pos(-.044,.25*s,.323),.044*scale,.056*scale,'accent',.005)
            offset=.116*s
            beam('Lobe',pos(-.147,offset,.236),pos(-.622,offset,.242),.109*scale,.113*scale,'dark',.014)
            beam('Trace',pos(-.27,offset,.294),pos(-.51,offset,.299),.032*scale,.012*scale,'glow',.001)
            box('Terminal',pos(-.624,offset,.242),(.142*scale,.121*scale,.132*scale),'metal',.01)
            box('Prism',pos(-.699,offset,.242),(.012*scale,.071*scale,.081*scale),'glow',0)
        marker('Fire_%02d'%index,pos(-.715,0,.242))
    group()

def ventral(x,y,z,r):
    for offset,diameter,mat in [(0,1,'shade'),(-.066,.82,'black'),(-.102,.48,'glass')]:
        cyl('Lift well',(x,y,z+offset*r),diameter*r,.14*r,mat,'Z',14,.009)
    for d,paint in [(.82,'metal'),(.64,'glow')]:
        ring('Lift arc',(x,y,z-.148*r),d*r,r*.065,paint,'Z',18,5)
    for i in range(6):
        a=tau*i/6
        box('Flap',(x+.58*r*cos(a),y+.58*r*sin(a),z-.162*r),(.57*r,.094*r,.11*r),'shade',0,(0,0,a))

def engine(x,y,z,r,roundExit=False):
    if roundExit:
        air.turbine(y,z,r,x)
    else:
        air.turbine(y,z,r,x,1 if faction=='US' else 2)
    for i in range(3):
        fraction=(i+.5)/3
        box('Strobe',(x-.38*r,y+(fraction-.5)*.63*r,z+.98*r),(.08*r,.095*r,.039*r),'glow',0)

def bridge(x,z,w,style):
    root=x
    if style=='US':w*=.92
    hull('Tower base',[(x-.795,w*.83,z-.079,z+.061),(x-.49,w,z-.125,z+.322),
           (x+.44,w,z-.125,z+.33),(x+.67,w*.63,z-.074,z+.177)],'body',.021)
    faceplate(x+.052,0,z+.34,1.04,w*1.59,.26,'shade')
    hull('Observation tier',[(x-.58,w*.52,z+.406,z+.509),(x-.369,w*1.04,z+.382,z+.534),
          (x+.168,w*1.04,z+.365,z+.537),(x+.486,w*.72,z+.374,z+.49)],'glass',.006,.125)
    register(x-.586,0,z+.454,1,6,w*.14,'glow','Y')
    for s in sides:
        register(x-.12,w*1.045*s,z+.452,s,5,.091)
        for k in range(3):
            u=-.36+.123*k
            beam('Window rail',(x+u,w*1.05*s,z+.384),(x+u-.04,w*1.05*s,z+.545),.02,.02,'metal',.002)
        beam('Cove',(x-.56,.53*s*w,z+.418),(x-.361,w*1.044*s,z+.418),.023,.016,'glow',0)
        beam('Cove',(x-.56,.53*s*w,z+.526),(x-.361,w*1.044*s,z+.526),.035,.029,'metal',.003)
        balcony(x-.025,s*w,z+.187,.77,s)
    hull('Bridge roof',[(x-.613,w*.55,z+.51,z+.557),(x-.35,w*1.09,z+.521,z+.636),
           (x+.19,w*1.09,z+.51,z+.641),(x+.44,w*.8,z+.476,z+.593)],'light',.015)
    faceplate(x+.063,0,z+.654,.532,.567,.066,'body')
    if style=='RU':
        cyl('Crown',(x+.033,0,z+.704),.241,.142,'shade','Z',12)
        ball('Signal blister',(x+.023,0,z+.746),(.18,.186,.195),'metal',n=14,rings=7)
    else:
        hull('Mast',[(x-.13,.133,z+.672,z+.739),(x+.1,.13,z+.665,z+.963),
             (x+.219,.092,z+.664,z+.959)],'shade',.013)
        box('Cabin stripe',(x+.165,0,z+.971),(.109,.168,.028),'accent',.005)
    for s in sides:
        px=x+.14
        y=s*.216
        cyl('Socket',(px,y,z+.711),.056,.14,'dark','Z',8,.006)
        rod('Spire',(px,y,z+.745),(px+.079,y,z+1.096),.022,'metal',8,.01)
        cyl('Light',(px+.079,y,z+1.095),.015,.037,'red',n=8,bevel=0)
        box('Crest',(x-.12,s*w*.71,z+.64),(.29,.083,.037),'accent',.006)

def carriage(x,y,z,l,w,h,s):
    outline=[(-.51,.31,.17),(-.442,.93,.74),(-.317,1,1),(.37,1,1),(.488,.78,.74)]
    hull('Shield carriage',[(x+l*u,w*v,z-h*t*.54,z+h*t*.46,y) for u,v,t in outline],'shade',.022)
    hull('Upper chine',[(x+l*u,w*v*1.04,z+h*t*.12,z+h*t*.55,y) for u,v,t in outline],'body',.025)
    hull('Lower chine',[(x+l*u,w*v*.98,z-h*t*.59,z-h*t*.25,y) for u,v,t in outline],'body',.017)
    for i in range(5):
        a=x+l*(-.265+.136*i)
        faceplate(a,y,z+h*.557,l*.126,w*1.55,.043,'light' if i==1 and faction=='US' else 'body')
        box('Side servo',(a,y+s*w,z-h*.06),(l*.107,.056,h*.187),'black',.006)
        box('Side aperture',(a,y+s*(w+.035),z-h*.043),(l*.069,.027,.025),'glow' if i in [0,3] else 'metal',0)
        for k in sides:
            box('Cleat',(a+l*.046*k,y+s*w*.97,z+h*.247),(.034,.042,h*.256),'metal',.004)
    beam('Stripe',(x-l*.225,y+s*w*1.033,z+h*.264),(x+l*.255,y+s*w*1.033,z+h*.264),.023,.052,'accent',.003)
    faceplate(x+.139*l,y,z+h*.599,l*.085,w*1.46,.066,'accent')
    radiator(x+.27*l,y,z+h*.579,.127*l,1.27*w,6)
    ventral(x-l*.217,y,z-h*.599,w*.77)
    ventral(x+l*.24,y,z-h*.596,w*.77)

def centerframe(front,rear,half,cap):
    hull('Ventral deck',[(front+.38,.24,.56,.88),(-2.86,.86*half,.32,.98),
          (-1,half,.16,.98),(1.82,half,.19,1.24),(rear,.71*half,.47,1.03)],'shade',.038)
    hull('Armored spine',[(front,.24,.71,.923),(front+.6,.72*half,.52,1.227),
          (-2.49,.91*half,.51,cap),(-.6,half,.43,cap),(2.62,half,.45,cap),
          (rear,.77*half,.58,1.195)],'body',.041)
    hull('Keel',[(-2.67,.186,.38,.71),(-1.57,.392,.089,.56),(1.91,.43,.053,.64),
          (3.026,.316,.172,.819)],'dark',.023)
    for s in sides:
        beam('Keel rail',(-1.45,s*.287,.091),(1.95,s*.287,.06),.071,.071,'metal',.007)
        hull('Underdeck',[(front+.45,.065,.683,.76,.48*half*s),(-2.4,.13,.53,.78,.88*half*s),
            (-.5,.17,.5,.79,half*s),(2.66,.151,.51,.76,half*s),(rear-.13,.131,.682,.82,.8*half*s)],'dark',.017)
        for i in range(6):
            x=i*.529-.32
            faceplate(x,s*half*.676,cap+.012,.479,.131,.06,'body')
            box('Running light',(x,s*half*.686,cap+.044),(.131,.026,.011),'glow' if i%3==0 else 'metal',0)
        for x in [-1.3,.45,2.13]:ventral(x,s*.56*half,.239,.225)
    for i in range(14):
        box('Ventral rib',(-1.16+i*.214,0,.075),(.082,.524,.064),'metal',.006)
    register(front-.009,0,.825,1,4,.071,'glow','Y')
    faceplate(2.043,0,cap+.013,1.123,.866,.11,'dark')
    fieldLens(2.03,0,cap+.073,.511,True)

def highwater():
    centerframe(-4.34,4.127,.829,1.432)
    bridge(.537,1.431,.647,'US')
    for s in sides:
        y=s*1.01
        hull('Bow runner',[(-5.01,.25,.759,1.079,y),(-4.73,.4,.497,1.284,y),(-4.211,.443,.46,1.347,y),
             (-2.792,.446,.468,1.347,y),(-1.62,.415,.503,1.304,.98*y),(-.846,.298,.66,1.274,.77*y)],'body',.026)
        hull('Bow rub strip',[(-5.033,.253,.832,.973,y),(-4.72,.411,.778,.939,y),(-2.487,.455,.74,.92,y),
             (-1.46,.401,.774,.916,.98*y)],'dark',.007)
        register(-5.045,y,.91,s,4,.096,'glow','Y')
        faceplate(-4.127,y,1.365,.91,.609,.064,'body')
        faceplate(-4.16,y,1.404,.824,.151,.027,'accent')
        faceplate(-4.567,y,1.401,.071,.504,.043,'accent')
        balcony(-3.304,s*1.443,.843,1.441,s)
        catwalk(-1.034,s*2.065,.924,.782,s)
        service(-2.527,s*1.062,1.343,.491,.444)
        service(1.385,s*1.724,1.443,1.091,.537)
        for j in range(3):
            x=-4.561+.132*j
            beam('Warning bar',(x-.061,s*1.458,.704),(x,s*1.458,.595),.023,.046,'light',0)
        beam('Keeper',(-4.623,s*1.389,.689),(-4.204,s*1.433,.687),.111,.151,'shade',.009)
        ventral(-3.68,y,.463,.317)
        hull('Wing',[(-2.27,.207,.71,1.114,.854*s),(-1.54,.774,.493,1.272,1.21*s),
            (2.71,.901,.531,1.259,1.197*s),(3.64,.59,.783,1.13,s)],'shade',.029)
        carriage(1.22,s*1.723,.939,6.027,.52,.858,s)
        fieldLens(.37,s*1.728,1.445,.387)
        for i in range(3):
            radiator(-1.337+i*.523,s*.761,1.427,.451,.297,5)
        for j,(x,v,z,r) in enumerate([(-3.207,1.011,1.351,1.09),(-1.943,.354,1.429,.974),(-.425,1.726,1.434,1.132)]):
            battery(x,v*s,z,j*2+(1 if s<0 else 2),r)
        engine(4.883,s*1.685,.982,.44,True)
        engine(4.629,s*.452,.836,.351)
        hull('Drive mount',[(2.947,.392,.437,1.362,1.654*s),(4.662,.421,.617,1.386,1.685*s)],'dark')
        hull('Drive mount',[(3.232,.399,.367,1.223,.462*s),(4.537,.397,.514,1.16,.452*s)],'body')
        side('Finned spine',[(2.423,1.295),(3.116,1.81),(3.643,1.828),(4.328,1.194)],s*1.276,s*1.381,'body')
        side('Insignia',[(2.976,1.65),(3.142,1.764),(3.617,1.785),(3.731,1.65)],s*1.379,s*1.399,'accent',.004)
        radiator(3.36,s*.442,1.277,.96,.536,6)
    faceplate(-.849,0,1.486,1.114,.837,.11,'shade')
    for i in range(3):
        faceplate(-1.185+i*.333,0,1.559,.277,.717,.093,'body')
        faceplate(-1.185+i*.333,0,1.62,.242,.176,.041,'accent')

def zarya():
    centerframe(-4.767,4.405,.752,1.435)
    bridge(1.06,1.441,.591,'RU')
    hull('Prow',[(-5.022,.659,.51,1.156),(-4.762,1.29,.288,1.313),
           (-3.452,1.297,.276,1.319),(-2.283,.856,.458,1.337)],'shade',.027)
    hull('Lower jaw',[(-5.062,.682,.461,.774),(-4.776,1.313,.242,.783),
          (-3.593,1.333,.261,.849),(-2.64,1.024,.367,.75)],'body',.034)
    hull('Jaw',[(-5.071,.682,.907,1.231),(-4.775,1.304,.869,1.464),
        (-3.522,1.319,.867,1.46),(-2.865,1.093,.922,1.432)],'body',.021)
    register(-5.025,0,.827,1,11,.103,'glow','Y')
    for s in sides:
        faceplate(-4.261,.755*s,1.486,.174,.654,.06,'accent')
        faceplate(-4.441,.755*s,1.479,.064,.644,.042,'light')
        beam('Rim',(-5.08,.657*s,1.049),(-4.79,1.303*s,1.09),.053,.152,'accent',.003)
        beam('Recess',(-4.97,.816*s,.853),(-4.79,1.303*s,.81),.061,.052,'glow',.003)
        balcony(-4.11,1.306*s,.822,1.22,s)
        catwalk(-3.836,s*1.207,.573,1.089,s)
        service(-2.857,s*.763,1.472,.446,.502)
        for j in range(4):
            beam('Guide',(-2.714+j*.112,.998*s,1.293),(-2.487+j*.112,1.233*s,1.117),.044,.031,'accent',.005)
        hull('Upper deck',[(-3.156,.252,1.189,1.402,.62*s),(-2.12,.473,1.217,1.543,.64*s),
             (-.422,.46,1.213,1.544,.742*s),(.87,.26,1.112,1.35,.85*s)],'body',.016)
        hull('Shoulder',[(-3.61,.13,.696,1.03,1.02*s),(-1.542,.438,.514,1.246,1.413*s),
            (2.722,.423,.42,1.322,1.406*s),(4.157,.377,.52,1.256,1.002*s)],'body',.031)
        for i in range(5):
            xx=-2.39+i*.592
            beam('Girder',(xx,.665*s,.819),(xx+.641,1.813*s,.915),.349,.603,'dark',.017)
            beam('Girder flange',(xx,.771*s,1.236),(xx+.641,1.8*s,1.29),.082,.075,'metal',.004)
        for i in range(8):
            xx=-.681+i*.287
            box('Flank armor',(xx,s*1.543,1.069),(.251,.623,.571),'body',.022,(0,-.224,0))
            box('Flank stripe',(xx+.034,s*1.544,1.362),(.072,.599,.042),'accent' if i in [1,2,3] else 'shade',.005)
        y=s*1.722
        for x,r,l,m in [(.341,.396,4.5,'shade'),(-1.69,.428,.682,'body'),(-1.878,.442,.106,'accent'),
              (-2.031,.371,.152,'metal'),(-2.118,.315,.057,'black'),(-2.162,.213,.045,'glass')]:
            cyl('Gondola',(x,y,.775),r,l,m,'X',16,.014)
        ring('Ring of light',(-2.194,y,.775),.153,.026,'glow','X',20,6)
        for i in range(3):
            u=-1.136+i*.684
            cyl('Collar',(u,y,.771),.433,.114,'metal','X',16,.009)
            balcony(u+.305,y+s*.392,.794,.44,s)
        cyl('Drive trunk',(2.78,s*1.548,1.072),.603,2.631,'body','X',18,.032)
        for x,paint in [(1.763,'dark'),(1.901,'accent'),(2.936,'shade'),(3.314,'metal'),(3.867,'dark')]:
            cyl('Main band',(x,s*1.548,1.072),.648,.098,paint,'X',18,.012)
        for i in range(4):
            a=i*.52-.621
            v=1.548+.615*cos(a)
            h=1.072+.615*sin(a)
            beam('Duct',(2.061,v*s,h),(3.717,v*s,h),.069,.066,'dark',.007)
        engine(4.521,s*1.548,1.072,.539,True)
        for j in [0,1]:
            u=s*.349
            h=.571+j*.661
            hull('Main drive',[(3.201,.311,h-.332,h+.342,u),(4.58,.316,h-.298,h+.272,u)],'shade')
            engine(4.806,u,h,.28,True)
        fieldLens(2.436,s*1.536,1.683,.447)
        radiator(3.373,s*.312,1.529,.917,.446,6)
        side('Dagger',[(2.77,1.417),(3.483,2.106),(3.896,2.083),(4.112,1.418)],s*.842,s*1.007,'body')
        side('Ribbon',[(3.236,1.859),(3.364,1.988),(3.946,1.972),(3.976,1.843)],s*1.001,s*1.033,'accent',.007)
        for j,(x,v,z,r) in enumerate([(-3.593,.756,1.456,1.176),(-2.125,.457,1.545,.989),(-.46,.911,1.54,1.023)]):
            battery(x,v*s,z,j*2+(1 if s<0 else 2),r)
    radiator(-4.273,0,1.48,.83,.476,6)
    hull('Central roof',[(-1.612,.246,1.361,1.598),(-.926,.412,1.342,1.637),(.237,.362,1.391,1.637)],'shade')
    radiator(-.613,0,1.653,1.298,.512,9)

def wing(s,rows):
    for j in range(len(rows)-1):
        left,right=rows[j:j+2]
        pair=[left,right]
        air.foil(s,pair,'body',.016)
        for offset,stretch,color in [(.027,.049,'shade'),(.431,.042,'accent'),(.832,.157,'shade')]:
            part=[]
            for y,a,b,z,h in pair:
                low=a+(b-a)*offset
                part.append((y,low,low+(b-a)*stretch,z+h*.435,.35*h))
            air.foil(s,part,color,.008)
        for ratio in [.135,.72]:
            pts=[(a+(b-a)*ratio,y*s,z+h*.566) for y,a,b,z,h in pair]
            beam('Seam',*pts,.021,.028,'metal',.003)

def horizon():
    centerframe(-4.982,4.568,.775,1.472)
    bridge(-.196,1.455,.589,'CN')
    for s in sides:
        wing(s,[(.39,-4.497,4.174,.897,.837),(.94,-3.426,3.851,.968,.73),
              (1.61,-2.015,3.102,.945,.591),(2.314,.325,3.856,.849,.253)])
        y=1.323*s
        hull('Gondola',[(-2.663,.138,.822,1.114,y),(-1.884,.417,.38,1.434,y),
               (.121,.519,.338,1.434,y),(1.784,.44,.367,1.314,y),(3.502,.393,.626,1.273,y)],'shade',.014)
        hull('Dorsal armor',[(-2.102,.238,1.254,1.414,y),(-1.278,.406,1.286,1.464,y),
            (.763,.391,1.22,1.454,y),(2.55,.32,1.176,1.361,y)],'body',.017)
        balcony(-.557,s*1.788,1.231,1.59,s)
        hull('Flight prism',[(-3.64,.122,.821,1.227,.593*s),(-2.679,.302,.941,1.496,.863*s),
             (-1.041,.168,1.09,1.407,.726*s)],'body',.019)
        beam('Crowline',(-3.613,.668*s,1.146),(-2.812,1.091*s,1.377),.069,.059,'accent',.006)
        hull('Shroud',[(-1.06,.053,.982,1.127,1.836*s),(.012,.092,.934,1.199,2.013*s),
              (1.965,.134,.864,1.188,2.195*s),(3.476,.036,.803,.963,2.258*s)],'body',.009)
        for j in range(3):
            xx=.264+.333*j
            box('Reactor',(xx,s*(2.079+.034*j),1.188),(.212,.061,.036),'glow',.003,(0,0,.086*s))
        for x in [-1.364,.36,1.98]:
            ventral(x,y,.462,.335)
        faceplate(.816,y,1.486,.954,.827,.243,'shade')
        fieldLens(.816,y,1.627,.366)
        radiator(1.662,y,1.422,.719,.467,4)
        for j,(x,v,z,r) in enumerate([(-3.22,.328,1.439,.928),(-2.281,.844,1.68,.96),(-.952,1.359,1.687,1.077)]):
            faceplate(x,v*s,z-.099,.698,.61,.211,'shade')
            battery(x,v*s,z,j*2+(1 if s<0 else 2),r)
        catwalk(.488,s*2.227,.794,1.343,s)
        air.foil(s,[(1.609,-1.344,-1.129,1.544,.039),(1.996,-.167,.07,1.343,.034),
          (2.282,.699,.967,1.087,.033)],'accent')
        air.foil(s,[(1.609,-1.597,-1.485,1.558,.04),(1.996,-.412,-.292,1.36,.037),
          (2.262,.476,.603,1.076,.041)],'light')
        radiator(2.004,s*1.921,1.274,.681,.377,6)
        service(1.729,s*.694,1.57,.741,.352)
        engine(3.589,y,.937,.291)
        hull('Spindle',[(2.397,.211,1.282,1.54,.642*s),(3.321,.253,1.017,1.68,.688*s),(4.871,.039,1.221,1.404,.645*s)],'body',.022)
        beam('Signal repeater',(2.966,.679*s,1.656),(4.47,.697*s,1.445),.066,.048,'accent',.003)
        for j in range(4):
            x=2.567+.176*j
            box('Vanework',(x,s*1.311,1.29),(.094,.37,.082),'dark',.011,(0,.324,0))
        engine(4.83,.386*s,.968,.268)
        for j in range(8):
            xx=-.796+j*.312
            box('Lateral rib',(xx,s*.972,1.344),(.116,.347,.114),'metal',.008,(0,.14,.411*s))
    radiator(1.071,0,1.503,.661,.851,6)
    hull('Nose visor',[(-5.013,.227,.786,.944),(-4.426,.485,.79,.962),(-4.093,.494,.82,1.02)],'glass',.009)
    register(-5.025,0,.868,1,5,.062,'glow','Y')
    hull('Ribbon',[(-4.882,.122,.914,1.057),(-4.215,.113,1.12,1.392),(-3.412,.061,1.227,1.452)],'accent',.01)
    for i in range(3):
        faceplate(2.912+i*.36,0,1.441-.05*i,.313,.663,.118,'body')

def hoshizora():
    centerframe(-4.658,4.299,.797,1.474)
    bridge(.171,1.458,.639,'JP')
    hull('Glass bow',[(-5.144,.135,.828,.88),(-4.491,.485,.669,1.139),(-3.729,.581,.573,1.268)],'glass',.011)
    hull('Dorsal bow',[(-5.147,.151,.85,.992),(-4.444,.518,.986,1.271),(-3.103,.64,1.02,1.469)],'body',.013)
    hull('Foredeck',[(-3.743,.576,1.21,1.342),(-3.407,.683,1.238,1.481),(-2.12,.834,1.281,1.52),(-1.341,.756,1.38,1.497)],'light',.013)
    for s in sides:
        beam('Bow trim',(-5.125,.14*s,.883),(-4.462,.529*s,.988),.042,.035,'accent',.003)
        y=s*1.653
        air.skin('Nacelle',[(-4.174,.038,.956,1.054,.976*s),(-3.577,.236,.618,1.325,1.263*s),
                  (-2.551,.416,.436,1.459,1.482*s),(-1.17,.476,.39,1.427,y),
                  (.19,.433,.41,1.339,y),(1.872,.497,.51,1.424,y),
                  (3.473,.404,.737,1.329,y),(4.156,.262,.821,1.216,y)],'body')
        air.skin('Sweep',[(-4.195,.042,.942,1.021,.977*s),(-3.512,.16,.917,1.071,1.384*s),
                 (-1.96,.175,.894,1.098,1.841*s),(-.111,.125,.951,1.107,1.988*s),
                 (1.763,.127,.955,1.076,2.037*s),(3.671,.061,.971,1.024,1.982*s)],'accent')
        beam('Spur',(-3.878,1.141*s,1.217),(-2.627,1.45*s,1.456),.096,.072,'accent',.01)
        faceplate(-2.056,1.54*s,1.406,.741,.611,.138,'body')
        faceplate(-.852,y,1.412,.819,.62,.124,'shade')
        radiator(.029,y,1.377,.711,.523,5)
        fieldLens(1.598,y,1.427,.478)
        for j,(x,v,z,r) in enumerate([(-3.026,.334,1.476,.94),(-2.061,1.536,1.474,1.041),(-.872,1.676,1.467,1.068)]):
            battery(x,v*s,z,j*2+(1 if s<0 else 2),r)
        for j in range(6):
            xx=-1.516+j*.369
            box('Luminous slit',(xx,(2.117-.022*max(0,xx+.711))*s,1.015),(.172,.021,.023),'glow',.001)
        hull('Collar',[(-2.227,.077,.769,.984,1.83*s),(-1.488,.147,.714,1.068,1.974*s),
             (-.71,.124,.689,1.047,2.022*s),(.127,.085,.803,1.017,1.985*s)],'shade',.011)
        catwalk(-.814,s*2.041,.913,1.527,s)
        for j in range(2):
            xx=.724+j*1.037
            balcony(xx,s*2.102,.811,.796,s)
            box('Outer panel',(xx,s*2.064,.647),(.872,.072,.168),'shade',.013)
            for k in range(4):
                box('Slot',(xx-.241+.161*k,s*2.103,.649),(.041,.022,.108),'dark',0,(0,.43,0))
        service(.739,y,1.392,.494,.449)
        radiator(-3.131,s*1.329,1.399,.496,.275,5)
        for x in [-2.127,1.765]:
            wing(s,[(.45,x-.687,x+.941,.822,.393),(1.24,x-.243,x+.912,.93,.29),
                  (1.656,x+.092,x+.893,.904,.228)])
            ventral(x,y,.517,.331)
        for j in range(3):
            xx=2.386+j*.228
            xz=[(xx-.102,1.253),(xx+.399,1.503),(xx+.43,1.221)]
            side('Spur',xz,s*1.397,s*1.906,'shade' if j==2 else 'body',.01)
        air.foil(s,[(.389,1.71,3.868,1.138,.237),(1.27,2.963,4.032,1.639,.159),
            (1.941,3.672,4.31,1.938,.08),(2.302,4.184,4.534,2.106,.042)],'body')
        air.foil(s,[(1.63,3.33,3.455,1.847,.069),(2.322,4.164,4.321,2.131,.042)],'accent',.007)
        beam('Fin light',(4.157,2.291*s,2.125),(4.473,2.319*s,2.129),.047,.049,'glow')
        engine(4.256,1.654*s,1.029,.239)
        engine(4.731,.413*s,.986,.377,True)
        hull('Core housing',[(2.646,.382,.673,1.39,.389*s),(4.632,.353,.619,1.326,.411*s)],'body')
        balcony(1.386,.806*s,1.226,1.177,s)
        radiator(3.196,.392*s,1.426,.846,.505,6)
        for j in range(4):
            xx=-.731-j*.344
            faceplate(xx,s*.623,1.535,.289,.259,.078,'body')
        beam('Inner runner',(-2.077,.769*s,1.481),(-.72,.752*s,1.519),.037,.051,'accent',.006)
    cyl('Roundel',(-1.63,0,1.521),.372,.039,'accent','Z',28,.004)
    ring('Roundel',(-1.63,0,1.547),.307,.016,'light','Z',24,5)
    radiator(-.921,0,1.503,.499,.546,5)
    faceplate(1.27,0,1.523,.387,.813,.083,'accent')

def observation_strip(skin,start,end,at,count):
    panel=skin.panel
    panel('Gallery recess','black',start,end,at-.031,at+.031,.008)
    for sideSign in sides:
        edge=at+.033*sideSign
        panel('Window reveal','metal',start,end,edge-.005,edge+.005,.023)
    step=(end-start)/(count+.4)
    for index in range(count):
        u=start+(.32+index)*step
        if index%6==5:
            panel('Bulkhead','shade',u,u+.51*step,at-.029,at+.029,.024,.005)
        else:
            key='glow' if index%7 in (1,2,5) else 'glass'
            panel('Viewport',key,u,u+.68*step,at-.012,at+.012,.012,.006)


def shell_intake(skin,start,end,center,half,count):
    panel=skin.panel
    panel('Vent surround','shade',start,end,center-half,center+half,.017)
    step=(end-start)/(count+1)
    panel('Air gap','black',start+step*.46,end-step*.46,
          center-half*.83,center+half*.83,.022,.014)
    for direction in sides:
        edge=center+direction*half*.91
        panel('Rolled coaming','metal',start,end,edge-.009,edge+.009,.042,.011)
    for index in range(count):
        u=start+step*(index+.74)
        panel('Inset vane','body',u,u+step*.47,center-half*.8,center+half*.8,.034,.018)
        panel('Vane edge','light',u,u+step*.123,center-half*.72,center+half*.72,.037,.032)


def inspection_row(skin,start,end,center,count):
    panel=skin.panel
    step=(end-start)/count
    panel('Service trench','dark',start,end,center-.057,center+.057,.007)
    for index in range(count):
        u=start+(index+.06)*step
        panel('Access plate','body' if index%3 else 'shade',
              u,u+step*.88,center-.049,center+.049,.019,.004)
        panel('Hinge','metal',u+step*.12,u+step*.29,center-.036,center-.01,.026,.014)
        panel('Latch','dark',u+step*.59,u+step*.77,center+.009,center+.036,.023,.017)
        if index%3==1:
            panel('Strip light','glow',u+step*.22,u+step*.51,center+.026,center+.034,.023,.017)


def vesper():
    from infantry import ShellPanels
    air.spline([(-4.894,0,.976,.029,.041),(-4.411,0,1.046,.401,.357),(-3.662,0,1.017,.719,.519),
            (-1.367,0,.813,1.061,.784),(.428,0,1.019,1.055,.966),
            (2.181,0,1.024,.612,.621),(4.072,0,1.042,.732,.732),(4.682,0,1.036,.498,.477)],'shade',24,5)
    core=ShellPanels(24)
    shell_intake(core,.31,.436,0,.041,9)
    shell_intake(core,.763,.892,0,.076,8)
    for s in sides:
        core.side=s
        inspection_row(core,.651,.853,.179,7)
        observation_strip(core,.63,.839,.28,19)
        def strand(rows,color='body',n=12,detail=4):
            air.spline([(x,y*s,z,w,h) for x,y,z,w,h in rows],color,n,detail)
            return ShellPanels(n,s)
        prow=strand([(-4.996,.016,1.04,.011,.019),(-4.122,.401,1.23,.323,.331),(-3.318,.746,1.173,.421,.481),
                (-1.442,1.437,.91,.767,.683),(-.116,1.376,.912,.714,.574),
                (.827,1.575,.895,.315,.312),(1.591,1.892,.941,.027,.031)],'body',18,5)
        observation_strip(prow,.24,.454,.288,14)
        inspection_row(prow,.332,.674,.123,8)
        cheek=strand([(-3.761,.668,1.05,.081,.089),(-2.515,1.189,1.166,.37,.361),
                (-1.319,1.883,1.04,.363,.388),(-.46,2.036,.965,.185,.232),
                (.229,2.013,.912,.058,.091)],'shade')
        observation_strip(cheek,.284,.734,.23,18)
        shell_intake(cheek,.367,.658,.133,.066,8)
        strand([(-2.969,.523,.853,.041,.073),(-1.712,1.255,.637,.409,.319),
                (-.402,1.41,.557,.438,.274),(.945,1.464,.602,.036,.049)],'dark')
        for i in range(4):
            x=-2.303+i*.582
            strand([(x-.37,.235,.429,.093,.118),(x-.029,.667,.587,.264,.184),
                    (x,.963,.989,.205,.218),(x+.262,.756,1.368,.139,.128),
                    (x+.417,.343,1.68,.024,.021)],'metal',10,3)
        ball('Pupil',(-4.194,s*.492,1.247),(.428,.27,.229),'glass',(0,-.1,.38*s),16,8)
        ball('Iris',(-4.337,s*.588,1.266),(.229,.181,.136),'glow',(0,-.1,.38*s),14,7)
        strand([(-4.389,.091,1.173,.017,.032),(-3.726,.279,1.616,.235,.132),
                (-2.917,.325,1.591,.274,.19),(-1.873,.66,1.696,.143,.118),
                (-.729,.838,1.891,.043,.037)],'body')
        strand([(-3.462,.712,1.38,.041,.046),(-2.767,1.042,1.618,.311,.187),
                (-2.111,1.28,1.684,.294,.189),(-1.22,1.481,1.498,.051,.031)],'metal')
        strand([(-3.138,.836,1.257,.077,.083),(-2.238,1.136,1.486,.189,.188),
                (-.874,1.554,1.421,.339,.227),(-.177,1.686,1.276,.069,.104)],'body')
        strand([(-4.873,.091,1.139,.019,.031),(-4.089,.359,1.533,.125,.091),
                (-3.354,.763,1.621,.112,.103),(-2.573,1.292,1.471,.029,.031)],'light')
        for j,(x,v,z,r) in enumerate([(-3.231,.349,1.731,1.021),(-2.493,1.092,1.732,1.02),(-.866,1.559,1.607,1.082)]):
            battery(x,v*s,z,j*2+(1 if s<0 else 2),r)
        # Broad aft petals diverge from the core, leaving open channels.
        petal=strand([(-1.826,1.407,1.063,.127,.13),(-.221,1.604,1.08,.591,.554),
                (1.264,1.983,1.277,.521,.598),(2.713,2.256,1.301,.409,.473),
                (3.873,2.312,1.538,.268,.292),(4.618,2.075,1.932,.035,.042)],'body',18,5)
        observation_strip(petal,.231,.777,.21,32)
        inspection_row(petal,.243,.773,.106,11)
        inspection_row(petal,.292,.71,-.135,8)
        deck=strand([(-.573,1.636,1.38,.041,.057),(.418,1.741,1.65,.379,.192),
                (1.72,2.093,1.818,.361,.16),(3.121,2.312,1.793,.292,.173),
                (4.495,2.119,1.933,.027,.041)],'signal',14,5)
        deck.panel('Cable channel','dark',.185,.85,-.04,.04,.011)
        for sideSign in sides:
            edge=sideSign*.043
            deck.panel('Raised shoulder','light',.18,.855,edge-.008,edge+.008,.028)
        for index in range(7):
            u=.201+.092*index
            deck.panel('Duct lining','glass',u,u+.079,-.025,.025,.015,.008)
            deck.panel('Conduit stay','metal',u+.07,u+.083,-.035,.035,.023,.009)
            if index in (0,3,6):
                deck.panel('Running light','glow',u+.007,u+.029,-.008,.008,.019,.012)
        for u in (.235,.52):
            shell_intake(deck,u,u+.19,.125,.059,6)
        strand([(-.207,2.069,.882,.053,.052),(1.338,2.401,1.096,.148,.185),
                (2.887,2.591,1.318,.135,.183),(4.519,2.14,1.892,.024,.029)],'light')
        strand([(-2.381,.888,1.47,.042,.061),(-1.837,.715,1.651,.213,.152),
                (-.617,.639,1.746,.257,.187),(.299,.689,1.876,.268,.187),
                (1.943,.419,1.536,.143,.18),(3.578,.341,1.656,.071,.076)],'metal')
        strand([(-2.233,.835,1.563,.041,.033),(-1.674,.676,1.807,.171,.099),
                (-.443,.728,1.899,.162,.097),(.511,.714,2.015,.119,.083),
                (1.649,.462,1.713,.016,.027)],'signal')
        for j in range(3):
            x=.58+.719*j
            strand([(x-.533,.137,1.482,.068,.081),(x,.312,1.73-.114*j,.263,.175),
                    (x+.72,.391,1.85-.111*j,.212,.176),(x+1.227,.281,1.906-.077*j,.016,.027)],
                   'light' if j==1 else 'body')
            ball('Vesicle',(x+.159,s*.433,1.879-.11*j),(.157,.091,.065),'glow',n=14,rings=7)
    ball('Scepter',(-.147,0,1.918),(.719,.592,.443),'glass',n=20,rings=10)
    ball('Chalice',(-.155,0,2.06),(.511,.43,.344),'glow',n=20,rings=10)
    group('Dish',(-.148,0,2.043))
    for r,z,paint in [(.581,2.077,'metal'),(.524,2.164,'glow'),(.511,2.239,'shade')]:
        ring('Torus',(-.148,0,z),r,.035,paint,'Z',32,6)
    for i in range(6):
        a=tau*i/6
        air.spline([(-.147+cos(a+t)*r,sin(a+t)*r,z,w,w*.73) for r,t,z,w in
          [(.581,-.27,2.002,.047),(.615,.041,2.155,.067),(.49,.28,2.386,.073),(.263,.49,2.56,.009)]],'light',8,3)
    group()
    for i in range(8):
        a=tau*i/8
        air.spline([(x,r*cos(a),1.037+r*sin(a),w,w*.694) for x,r,w in
              [(2.812,.442,.114),(3.808,.646,.361),(4.421,.631,.249),(5.016,.514,.029)]],'body' if i%2 else 'metal',9)
    for rad,paint in [(.459,'glow'),(.312,'dark'),(.201,'glow')]:
        ring('Impulse',(4.712,0,1.04),rad,.072,paint,'X',24,7)
    ball('Pulse',(4.731,0,1.037),(.078,.151,.155),'glow',n=14,rings=7)

def export():
    global faction
    selection=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    sys.argv=[sys.argv[0],'--','SKIP']
    from build import assemble,out,units
    roster={unit['id']:unit for unit in units}
    for faction,name in names.items():
        uid=faction+'-11'
        if selection and uid not in selection:continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version=0
        forms.reset(faction)
        globals()[name.lower()]()
        assert len([label for label in forms.markers if label.startswith('Fire_')])==6
        groups=assemble(roster.get(uid,dict(id=uid,name=name)))
        tris=sum(len(face.vertices)-2 for obj in groups.values() for face in obj.data.polygons)
        print('UNIT',uid,tris,list(groups),flush=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'Blender'/(uid+'.blend')),compress=True,copy=True)
        bpy.ops.export_scene.gltf(filepath=str(out/'GLB'/(uid+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
        print('READY',uid,flush=True)

if __name__=='__main__':
    export()

