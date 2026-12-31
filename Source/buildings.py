"""Industrial arcology kit for the 3050 RTS. Run as a Blender background script."""
import sys
from pathlib import Path
source=Path(__file__).resolve().parent
sys.path.insert(0,str(source))
requested=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
sys.argv=[sys.argv[0],'--','SKIP']
import build as assembly
import forms as f
import architecture
from forms import *

both=(-1,1)

def block(x,y,z,a,b,h,key='body',bev=.045,angle=0):
    box('Cladding',(x,y,z),(a,b,h),key,bev,(0,0,angle))

def floor(x,y,z0,z1,a,b,key='body',taper=1,cut=.23):
    rows=[]
    for z,ratio in [(z0,1),(z1,taper)]:
        u=a*ratio/2
        v=b*ratio/2
        d=min(u,v)*cut
        rows.append([(x+i,y+j,z) for i,j in [(-u+d,-v),(u-d,-v),(u,-v+d),(u,v-d),(u-d,v),(-u+d,v),(-u,v-d),(-u,-v+d)]])
    loft('Terrace',rows,key,min(.038,.13*(z1-z0)))

def roundel(x,y,z,r,h,key,n=12):
    cyl('Hub',(x,y,z+h/2),r,h,key,'Z',n,.025)

def vent(x,y,z,r):
    roundel(x,y,z,r,.084,'shade')
    roundel(x,y,z+.082,r*.83,.037,'black')
    roundel(x,y,z+.12,r*.23,.03,'metal')
    for i in range(8):
        a=tau*i/8
        block(x+.53*r*cos(a),y+.53*r*sin(a),z+.128,r*.495,.11*r,.046,'metal',.008,a+.21)

def fin(x,y,z,h,key='glow'):
    rod('Spire',(x,y,z),(x,y,z+h),.061,'metal',8,.025)
    roundel(x,y,z,.106,h*.31,'shade',8)
    roundel(x,y,z+h-.078,.062,.141,key,8)

def vents(x,y,z,a,b,n):
    block(x,y,z,a,b,.11,'dark',.027)
    for i in range(n):block(x+(i+.5-n/2)*a/n,y,z+.069,a*.51/n,b*.87,.051,'metal',.008)

def door(x,y,z,w,h):
    floor(x,y,z,z+h*1.094,.39,w*1.28,'shade',.998)
    block(x-.205,y,z+.5*h,.12,w,h,'black')
    for i in range(6):
        block(x-.26,y,z+h*(i+.5)/6,.055,w*.972,h*.139,'metal' if i!=4 else 'accent',.009)
    for s in both:
        block(x-.223,y+s*w*.58,z+.57*h,.109,.061,h*.52,'glow',.01)
        block(x-.253,y+s*w*.592,z+.146*h,.152,.147,h*.29,'safety',.015)
    block(x-.17,y,z+1.082*h,.512,w*1.18,.138,'body')
    block(x-.434,y,z+1.08*h,.024,.44*w,.061,'glow',.008)

def base(r):
    roundel(0,0,0,r,.23,'dark')
    roundel(0,0,.209,r*.953,.121,'metal')
    roundel(0,0,.314,r*.903,.075,'shade')
    for i in range(8):
        a=tau*(i+.5)/8
        x=r*.886*cos(a)
        y=r*.886*sin(a)
        block(x,y,.382,.166,.24*r,.081,'accent',.01,a)
        block(x,y,.431,.073,.157*r,.018,'glow',.004,a)

def bridge(x,y,z,a,b,h):
    floor(x,y,z,z+.28*h,.94*a,.94*b,'shade',1.045)
    floor(x,y,z+.255*h,z+.76*h,a,b,'glass',.96)
    floor(x,y,z+.704*h,z+.789*h,.971*a,.971*b,'glow')
    floor(x,y,z+.773*h,z+h,1.036*a,1.036*b,'body',.911)
    for s in both:
        for i in [-.295,0,.295]:
            block(x+s*.494*a,y+b*i,z+.53*h,.087,.073,.581*h,'dark',.013)
            block(x+a*i,y+s*.494*b,z+.53*h,.073,.087,.581*h,'dark',.013)

def utility_wall(x,y,z,w,h,kind):
    block(x,y,z,.235,w,h,'shade',.055)
    if kind=='windows':
        block(x+.128,y,z,.068,w*.906,h*.757,'glass',.014)
        block(x+.17,y,z+h*.301,.043,w*.884,.057,'glow',.006)
        for j in range(5):
            block(x+.179,y+(j-2)*w*.169,z,.09,.064,h*.898,'metal',.012)
        block(x+.074,y,z+h*.489,.359,w*1.024,.116,'body',.014)
    elif kind=='intake':
        block(x+.121,y,z,.078,w*.859,h*.856,'black',.014)
        for j in range(6):
            box('Heat exchanger',(x+.181,y,z+(j-2.5)*h*.136),(.089,w*.856,.064),'metal',.013,(0,.264,0))
        for s in both:
            block(x+.161,y+s*w*.449,z,.061,.061,h*.909,'light',.009)
        block(x+.202,y,z+h*.486,.093,.534*w,.067,'accent',.008)
    else:
        for s in both:
            block(x+.123,y+s*w*.237,z,.137,w*.438,h*.867,'body')
            block(x+.202,y+s*w*.237,z+h*.199,.046,w*.403,.085,'accent',.005)
            block(x+.201,y+s*w*.108,z-h*.11,.041,.063,h*.199,'shade',.01)
        block(x+.227,y,z+h*.43,.076,w*.376,.065,'glow',.008)

def trim_roof(x,y,z,w,d):
    block(x,y,z,w,d,.082,'metal',.015)
    block(x,y,z+.047,w*.866,d*.796,.054,'light',.009)
    block(x+.16*w,y,z+.08,w*.167,d*.29,.016,'shade',.002)
    for s in both:block(x-.24*w,y+s*d*.203,z+.076,.052,d*.217,.03,'accent',.002)

def rooftop_units(x,y,z,width):
    block(x,y,z+.138,width,.588,.324,'shade',.045)
    vents(x,y,z+.298,width*.918,.462,7)
    block(x,y-.29,z+.15,width*.806,.058,.086,'accent',.014)

def dress(uid):
    if uid=='B1':
        utility_wall(3.318,0,1.397,2.851,.675,'windows')
        utility_wall(3.526,0,.774,1.497,.456,'intake')
        utility_wall(2.629,0,2.382,2.834,.531,'windows')
        utility_wall(1.817,0,4.689,1.624,.572,'intake')
        utility_wall(-2.296,0,2.386,2.382,.502,'windows')
        for s in both:
            utility_wall(3.24,s*2.139,1.389,.796,1.179,'intake')
            utility_wall(2.277,s*2.948,1.143,.898,.793,'hatch')
            roof_y=1.304*s
            trim_roof(-1.475,roof_y,3.872,.619,.506)
            for k in both:
                block(.17+k*1.187,s*3.782,1.177,1.05,.129,.696,'metal')
                block(.17+k*1.187,s*3.866,1.177,.88,.048,.492,'glass')
                block(.17+k*1.187,s*3.894,1.33,.675,.034,.047,'glow')
                block(.17+k*1.187,s*3.899,1.178,.071,.042,.449,'shade')
            beam('Buttress',(-1.391,s*3.814,.464),(-.604,s*3.773,1.722),.172,.192,'body')
            block(.04,3.815*s,1.167,.578,.158,1.135,'accent')
            block(.04,3.91*s,1.177,.113,.043,.775,'glow')
            for i in range(3): block(-2.748,s*(2.02+i*.112),2.592,.492,.039,.021,'white',.002)
            vents(.58,s*.869,6.266,.569,.214,4)
        block(1.38,0,6.298,.346,.883,.125,'shade')
        for i in range(3):block(1.377,(i-1)*.221,6.371,.179,.109,.034,'glow',.009)
    elif uid=='B2':
        utility_wall(2.332,0,.96,1.745,.692,'windows')
        for s in both:
            block(0,s*2.374,.927,1.487,.212,.887,'shade')
            for i in range(5):block(-.524+.262*i,s*2.503,.951,.161,.067,.523,'glass')
            block(0,s*2.512,1.304,1.374,.047,.073,'glow')
    elif uid=='B3':
        for s in both:
            block(.353,s*1.76,3.46,.614,.232,.129,'shade')
            for i in range(3):block(-.014+.294*i,s*1.984,3.605,.123,.154,.041,'black',.004,.231)
            block(s*2.388,0,.453,.164,2.75,.09,'dark')
            for i in range(8):block(s*2.388,.341*(i-3.5),.514,.171,.13,.034,'safety',.005,.367)
    elif uid in ('B4','B5'):
        group('Turret')
        if uid=='B4':
            for s in both:
                utility_wall(.991,.737*s,2.363,.766,.666,'intake')
                for j in range(3):block(-.26+j*.138,1.319*s,2.398,.062,.074,.54,'accent',.01)
        else:
            utility_wall(.813,0,2.361,.582,.473,'intake')
            for s in both:
                for j in range(3):block(.03+j*.151,s*.894,2.296,.064,.057,.344,'shade',.009)
        group()
    elif uid=='B6':
        utility_wall(1.791,0,.866,1.405,.61,'intake')
        group('Dish')
        p=Vector((0,0,3.402))
        mat=Euler((0,-.816,0)).to_matrix()
        for j in range(8):
            a=j*tau/8
            pts=[p+mat@Vector((r*cos(a),r*sin(a),r*r*.169-.154)) for r in [.212,.861,1.524,2.071]]
            for i in range(3):rod('Reinforcement',pts[i],pts[i+1],.045,'shade',7)
        group()
    elif uid in ('B7','B12'):
        r=2.302 if uid=='B12' else 2.54
        for i in range(4):
            a=i*tau/4
            block(r*cos(a),r*sin(a),.655,.43,1.061,.495,'shade',.027,a)
            for j in range(3):
                block((r+.226)*cos(a),(r+.226)*sin(a),.517+.131*j,.057,.778,.041,'metal' if j!=1 else 'glow',.007,a)
        if uid=='B12':
            for j in range(3):
                a=(j+.5)*tau/3
                vent(1.788*cos(a),1.788*sin(a),1.182,.462)
    elif uid=='B8':
        for s in both:
            for k in both:
                for j in range(3):
                    x=s*3.4+k*(2.692+.03*j)
                    y=-1.214-.322*j
                    block(x,y,.178,.267,.146,.014,'safety',.002,k*.244)
                for j in range(2):
                    block(s*(1.071+4.686*j),k*2.681,.18,.661,.173,.018,'dark',.005)
                    block(s*(1.071+4.686*j),k*2.681,.191,.379,.079,.015,'glow',.002)
        utility_wall(.493,3.329,.842,.589,.832,'hatch')
        vents(-.269,3.329,2.887,.766,.57,5)
    elif uid=='B9':
        for s in both:
            y=1.058*s
            utility_wall(2.027,y,1.208,1.298,.604,'windows')
            utility_wall(2.036,y,.582,1.005,.347,'intake')
            trim_roof(-.029,y,2.154,.496,1.008)
            for j in range(2):block(-1.053+.238*j,y,2.209,.123,.667,.034,'white',.005)
            block(-1.599,s*1.917,1.098,.219,.164,1.456,'shade')
            block(-1.593,s*2.019,1.346,.098,.06,.652,'glow',.008)
            block(.016,s*1.996,.605,2.621,.132,.211,'shade')
            for i in range(3):block(-.793+i*.788,s*2.073,.602,.31,.046,.066,'accent',.005)
        rooftop_units(1.742,0,1.921,.551)
        vents(.878,0,2.667,.557,.612,4)
    elif uid in ('B10','B11'):
        high=uid=='B11'
        y=2.461 if high else 2.134
        utility_wall(2.916,0,2.218,2.831,.548,'windows')
        utility_wall(2.988,0,1.059,1.267,1.273,'hatch')
        for s in both:
            utility_wall(2.984,s*1.228,1.056,.894,1.204,'intake')
            utility_wall(2.415,s*y,1.291,.878,1.335,'intake')
            trim_roof(-.036,s*y,2.429,.778,1.044)
            for i in range(3):
                x=-1.32+1.387*i
                block(x,s*(y+.764),1.544,.831,.054,.056,'glow',.004)
                block(x,s*(y+.766),1.487,.096,.068,.284,'shade',.009)
                block(x,s*(y+.743),.856,.858,.067,.424,'metal')
                for j in range(3):block(x,s*(y+.795),.754+j*.105,.688,.052,.057,'dark',.007)
                block(x,s*(y+.748),1.907,.561,.066,.147,'accent',.013)
            for j in range(4):
                block(-2.462,y*s,-.149*j+1.271,.108,.584,.068,'metal',.01)
            block(-2.469,y*s,1.827,.16,.53,.143,'safety',.024)
            if high:
                block(.182,s*1.684,4.846,2.425,.151,.047,'glow',.009)
                rooftop_units(2.297,s*1.119,3.001,.653)
            else:
                vents(.641,s*1.112,3.011,.517,1.062,4)
    elif uid=='B13':
        for s in both:
            block(0,s*2.821,.726,2.662,.142,.366,'shade')
            for i in range(4):
                block(-.949+.628*i,s*2.91,.747,.356,.065,.112,'mint',.014)
            for k in both:
                for j in range(4):block(1.965*s,(.16+.298*j)*k,.511,.276,.115,.026,'safety',.004,.372*s)


def hq():
    base(4.96)
    floor(0,0,.29,1.19,7.38,6.78,'shade',.903,.39)
    floor(0,0,1.16,1.94,6.75,6.14,'body',.97,.38)
    for s in both:
        floor(.09,s*2.95,.35,1.77,4.73,1.77,'dark',.937)
        bridge(.09,s*2.95,1.74,4.38,1.61,.817)
        block(-.04,s*2.95,2.54,1.17,1.461,.117,'accent')
        for k in both:
            vent(.09+k*1.31,s*2.95,2.552,.432)
            floor(2.69*k,s*2.13,.296,2.371,1.594,1.315,'body',.735)
            floor(2.69*k,s*2.13,2.33,2.564,1.184,1.04,'accent')
            block(2.69*k,s*2.13,2.569,.603,.139,.052,'glow')
        fin(1.81,s*2.57,2.49,1.703,'red')
    door(-3.47,0,.326,2.352,1.411)
    for i in range(5):
        block(-4.57+.198*i,0,.039+.036*i,.234,2.497,.078+.072*i,'metal')
    floor(.17,0,1.761,2.86,5.292,4.462,'shade',.878)
    bridge(.121,0,2.796,4.852,4.169,1.068)
    floor(.444,0,3.809,4.136,3.361,3.238,'accent',.918)
    floor(.599,0,4.113,5.119,2.633,2.53,'body',.845)
    bridge(.534,0,5.049,3.03,2.88,.997)
    floor(.529,0,6.036,6.271,2.472,2.3,'accent',.932)
    for s in both:
        floor(1.17,s*1.496,3.81,5.13,.972,.527,'metal',.691)
        fin(1.159,s*.785,6.19,1.532 if s>0 else 1.086,'red')
        for i in range(2):
            beam('Chevron',(-.451+i*.444,0,6.297),(.021+i*.444,.606*s,6.297),.197,.05,'white')
    for i in range(3):block(-.707,0,4.343+i*.248,.129,1.099-i*.177,.093,'accent')

def lab():
    base(3.467)
    roundel(0,0,.316,2.44,1.302,'body',16)
    roundel(0,0,1.544,2.52,.232,'accent',16)
    roundel(0,0,1.748,2.324,.202,'shade',16)
    ball('Observatory',(0,0,1.885),(1.717,1.717,1.822),'glass',n=32,rings=16)
    for k in range(3):
        a=k*pi/3
        for j in range(10):
            pts=[]
            for i in [j,j+1]:
                t=i*pi/10
                pts.append((1.738*cos(a)*cos(t),1.738*sin(a)*cos(t),1.942+1.799*sin(t)))
            rod('Meridian',*pts,.055,'body',8)
    for z,r in [(2.015,1.714),(2.947,1.417)]:ring('Equator',(0,0,z),r,.056,'glow','Z',32,6)
    roundel(0,0,3.619,.527,.183,'light')
    roundel(0,0,3.79,.372,.071,'glow')
    for i in [-1,1,2,4]:
        a=tau*i/6
        x,y=2.522*cos(a),2.522*sin(a)
        for r,z,h,key in [(.659,.329,.503,'shade'),(.601,.823,1.44,'glass'),(.675,2.256,.16,'accent'),(.59,2.398,.231,'body'),(.31,2.611,.088,'glow')]:
            roundel(x,y,z,r,h,key)
        for s in both:
            block(x+s*.399,y,1.56,.158,.809,1.55,'body')
            ring('Band',(x,y,1.537+.352*s),.591,.047,'glow','Z',16,5)
    door(-2.362,0,.359,1.51,1.027)

def cargo(x,y,z,mat):
    block(x,y,z+.469,1.886,.976,.915,mat,.074)
    for s in both:
        block(x+.711*s,y,z+.465,.135,1.031,.943,'shade',.023)
        block(x+.952*s,y,z+.47,.047,.786,.618,'dark',.009)
        block(x+.984*s,y,z+.643,.027,.391,.061,'safety',.005)
    for i in range(4):block(x-.427+.287*i,y,z+.934,.088,.853,.041,'metal',.004)
    for s in both:block(x,y+.493*s,z+.476,.922,.054,.161,'white',.007)

def depot():
    floor(0,0,0,.287,5.412,4.939,'shade',1,.44)
    floor(0,0,.265,.421,5.221,4.797,'metal',1,.44)
    for sign in both:
        for i in range(3):
            cargo(sign*1.028,1.105*(i-1),.418,['accent','body','safety'][(i+sign)%3])
            if i==2 or (i==1 and sign==1): cargo(sign*1.028,1.105*(i-1),1.378,'accent' if sign==1 else 'body')
        floor(.36,2.048*sign,.307,3.354,.644,.437,'shade',.82)
        block(.36,2.048*sign,2.926,.743,.526,.668,'safety')
        block(.36,2.048*sign,3.411,.468,.246,.186,'glow')
        beam('Brace',(-.481,sign*2.113,.451),(.36,sign*2.113,2.222),.156,.153,'metal')
    block(.36,0,3.244,.483,4.121,.299,'safety')
    block(.36,-.766,3.123,.713,.628,.579,'shade')
    for i in both:rod('Hoist',(.36+i*.187,-.766,3.03),(.36+i*.187,-.766,1.835),.034,'black')
    block(.36,-.766,1.859,.711,.554,.159,'safety')

def defender(prism):
    base(1.958)
    for z,r,h,key in [(.314,1.477,.32,'body'),(.622,1.27,.424,'shade'),(1.017,1.301,.151,'accent'),(1.178,1.06,.135,'glow'),(1.283,.957,.444,'dark')]:
        roundel(0,0,z,r,h,key,8)
    for i in range(4):
        a=(i+.5)*pi/2
        block(1.217*cos(a),1.217*sin(a),.779,.551,.52,.85,'body',.084,a)
    group('Turret',(0,0,1.604))
    roundel(0,0,1.553,1.066,.269,'metal')
    if prism:
        ball('Core',(.136,0,2.248),(.79,.698,.717),'glass')
        for s in both:
            hull('Crescent',[(-1.484,.119,2.101,2.351,.373*s),(-.45,.239,1.779,2.701,.651*s),(.431,.257,1.676,2.834,.651*s),(.913,.17,1.949,2.674,.444*s)],'body')
            beam('Stripe',(-1.379,.43*s,2.356),(-.231,.663*s,2.717),.163,.086,'accent')
            beam('Plasma',(-1.484,.344*s,2.203),(-.494,.402*s,2.229),.055,.106,'glow')
        ring('Portal',(-.801,0,2.219),.511,.1,'accent','X')
        ring('Portal',(-1.181,0,2.219),.409,.052,'glow','X')
        ball('Spark',(-1.203,0,2.219),(.296,.215,.215),'glow')
        marker('Fire_C',(-1.544,0,2.219))
    else:
        floor(0,0,1.669,2.66,.998,.782,'shade')
        for s in both:
            hull('Cell bank',[(-1.162,.495,1.921,2.908,.738*s),(-.806,.573,1.769,2.931,.738*s),(.672,.576,1.769,2.93,.738*s),(1.022,.493,1.879,2.793,.738*s)],'body')
            block(-.238,s*.741,2.942,.556,1.049,.078,'accent')
            block(-1.182,s*.738,2.419,.078,.931,.919,'dark')
            for a in both:
                for b in both:
                    y=s*.738+a*.216
                    z=2.411+b*.216
                    cyl('Socket',(-1.26,y,z),.189,.155,'shade','X',8)
                    cyl('Pulse',(-1.347,y,z),.126,.042,'gold','X',8)
            vents(.473,.738*s,2.928,.616,.621,4)
        cyl('Beacon',(-.567,0,2.48),.137,.252,'glow','X')
        marker('Fire_C',(-1.404,0,2.417))
    group()

def radar():
    base(2.954)
    floor(0,0,.323,1.352,4.089,3.836,'body',.818,.45)
    door(-1.86,0,.356,1.21,.824)
    for s in both:
        vents(.156,1.369*s,1.349,1.052,.413,6)
    for z,r,h,key in [(1.281,1.33,.33,'accent'),(1.599,1.11,.468,'shade'),(2.03,.879,.105,'glow'),(2.13,.551,.626,'metal')]:
        roundel(0,0,z,r,h,key)
    ball('Gimbal',(0,0,2.794),(.395,.395,.52),'shade')
    group('Dish',(0,0,2.767))
    loc=Vector((0,0,3.402))
    m=Euler((0,-.816,0)).to_matrix()
    def pt(r,a,z):return loc+m@Vector((r*cos(a),r*sin(a),z))
    for i in range(16):
        loops=[]
        for j in range(7):
            r=.107+j*.331
            z=r*r*.169
            loops.append([pt(r,a,z+d) for a,d in [(i*pi/8,0),((i+1)*pi/8,0),((i+1)*pi/8,-.136),(i*pi/8,-.136)]])
        loft('Petal',loops,'body' if i%4 else 'accent',.008)
        a=i*pi/8
        rod('Rim',pt(2.093,a,.741),pt(2.093,a+pi/8,.741),.061,'shade',7)
        if i%4==0:
            rod('Rib',pt(1.828,a,.561),pt(0,0,1.651),.041,'dark',8)
    rod('Sensor',pt(0,0,-.272),pt(0,0,1.62),.119,'metal',10)
    ball('Beacon',pt(0,0,1.671),(.198,.198,.198),'glow')
    group()

def orbital():
    base(3.472)
    for z,r,h,key in [(.343,2.749,.649,'body'),(.98,2.483,.227,'accent'),(1.187,2.268,.51,'dark'),(1.627,1.411,.234,'glow'),(1.839,1.149,.377,'metal')]:
        roundel(0,0,z,r,h,key)
    for i in range(4):
        a=i*pi/2+pi/4
        def at(r,z):return (r*cos(a),r*sin(a),z)
        beam('Column',at(2.552,.472),at(1.753,4.433),.585,.589,'body',.061)
        beam('Rail',at(2.806,.643),at(2.012,4.49),.193,.152,'accent',.024)
        block(*at(1.756,4.46),.79,.687,.381,'shade',.06,a)
        block(*at(1.756,4.704),.582,.483,.144,'glow',.017,a)
    for i in range(3):
        ring('Orbit',(0,0,2.488+i*.76),1.626-i*.179,.139,'accent','Z',32,6)
        ring('Radiance',(0,0,2.591+i*.76),1.57-i*.179,.047,'glow','Z',32,5)
    rod('Signal',(0,0,2.033),(0,0,5.126),.46,'glow',8,.026)
    ball('Nexus',(0,0,3.306),(.762,.762,.762),'glow')

def strip():
    floor(0,0,0,.147,14,8,'dark',1,.151)
    floor(0,0,.138,.172,13.94,7.91,'shade',1,.15)
    for s in both:
        x=s*3.4
        roundel(x,0,.162,2.58,.018,'metal',32)
        for i in range(32):
            a=tau*i/32
            block(x+2.388*cos(a),2.388*sin(a),.183,.111,.43,.006,'white' if i%4 else 'glow',0,a)
        for k in both:
            block(x+.66*k,0,.184,.273,2.45,.008,'white',0)
            block(x+1.738*k,0,.184,.293,.213,.008,'safety',0)
        block(x,0,.184,1.113,.297,.008,'white',0)
        for i in range(24):
            block(-6.186+i*.538,s*3.72,.197,.346,.131,.04,'glow' if i%3==0 else 'accent',.004)
        for i in range(7):
            block(s*6.484,(i-3)*.636,.182,.218,.426,.008,'safety',0)
        block(0,3.149*s,.183,11.97,.083,.006,'white',0)
    for i in range(11):block(0,(i-5)*.471,.186,.074,.268,.012,'safety',0)
    floor(0,3.343,.178,2.189,1.213,.95,'body',.84)
    floor(0,3.343,1.378,1.868,1.204,.954,'accent',.95)
    bridge(0,3.343,2.087,1.943,1.193,.801)
    fin(.579,3.347,2.829,1.036,'red')

def barracks():
    floor(0,0,0,.321,4.599,4.379,'metal',1,.392)
    for s in both:
        y=s*1.058
        hull('Dormitory',[(-2.052,.915,.317,1.802,y),(-1.579,1.017,.31,2.147,y),(1.451,1.013,.318,2.15,y),(2.035,.943,.31,1.827,y)],'body',.057,.239)
        door(-2.03,y,.317,1.027,1.135)
        block(.046,1.988*s,1.207,2.876,.196,.334,'glass')
        for i in range(5):
            block(-1.24+i*.61,2.077*s,1.259,.071,.084,.536,'shade')
        block(-.832,y,2.141,.797,1.482,.098,'accent')
        vents(.829,y,2.146,1.011,1.047,6)
    floor(.564,0,1.608,2.636,2.142,1.184,'shade',.871)
    block(.564,0,2.643,1.876,.977,.076,'accent')
    for s in both:beam('Rank',(-.007,0,2.702),(.363,s*.334,2.702),.162,.054,'white')
    fin(1.17,0,2.623,1.089,'red')

def factory(high):
    r=4.5 if high else 4
    floor(0,0,0,.31,1.553*r,1.44*r,'shade',1,.394)
    floor(.371,0,.283,2.781,5.302,4.292,'body',.934)
    door(-2.209,0,.31,2.942,2.025)
    floor(.381,0,2.712,3.036,4.981,4.071,'shade')
    for s in both:
        y=s*(2.461 if high else 2.134)
        floor(.064,y,.281,2.24,4.949,1.408,'shade',.94)
        floor(.13,y,2.189,2.404,4.761,1.345,'accent')
        for i in range(3):
            block(-1.32+1.387*i,y+s*.592,1.318,1.183,.245,1.441,'body',.075)
            block(-1.32+1.387*i,y+s*.734,1.483,.879,.093,.203,'glass')
        for i in both:
            vent(i*1.202,y,2.372,.546)
        block(-2.341,y,1.572,.148,.822,.184,'glow')
        if high:
            for k in both:
                x=.196+k*1.517
                beam('Gantry',(x,y,.741),(x,y*.704,4.671),.592,.516,'body',.052)
                beam('Track',(x,y+s*.236,1.474),(x,y*.704+s*.246,4.666),.154,.137,'glow',.014)
                block(x,0,4.707,.635,4.064,.446,'accent')
                block(x,0,4.917,.392,3.16,.102,'glow')
            block(.196,y*.679,4.694,3.032,.387,.273,'metal')
    if high:
        floor(.196,0,3.013,3.366,3.306,3.149,'accent')
        ring('Core',(.196,0,3.573),1.066,.118,'glow')
        ball('Emitter',(.196,0,4.058),(.891,.891,.961),'glow')
        ring('Core',(.196,0,4.695),.935,.118,'body')
    else:
        bridge(1.791,0,3.004,1.533,3.64,.917)
        vents(1.796,0,3.893,.84,2.278,4)
        for i in range(3):
            for s in both:
                beam('Chevron',(-1.689+.728*i,0,3.065),(-1.056+.728*i,s*1.393,3.065),.329,.094,'accent')
    for i in range(9):block(-2.788,(i-4)*.384,.322,.316,.171,.034,'safety',.006,.32)

def reactor():
    base(2.955)
    roundel(0,0,.304,2.483,.714,'shade')
    roundel(0,0,1.012,2.396,.206,'accent')
    for i in range(3):
        a=i*tau/3
        x,y=1.191*cos(a),1.191*sin(a)
        for z,r,h,key in [(1.193,.907,.366,'body'),(1.538,.727,2.781,'glow'),(4.248,.851,.282,'accent'),(4.516,.811,.212,'body')]:
            roundel(x,y,z,r,h,key)
        vent(x,y,4.698,.666)
        for j in range(6):
            b=j*tau/6
            block(x+.72*cos(b),y+.72*sin(b),2.926,.137,.194,2.89,'shade',.022,b)
        for j in range(3):ring('Ring',(x,y,2.112+j*.811),.737,.063,'metal','Z',16,6)

def service():
    base(3.44)
    roundel(0,0,.378,2.512,.124,'metal',16)
    for a in [0,pi/2]:block(0,0,.51+.001*a,2.628,.773,.033,'mint',.006,a)
    for s in both:
        y=s*2.364
        floor(0,y,.342,1.161,3.568,.992,'body',.894)
        block(0,y,1.157,2.889,.847,.12,'accent')
        for k in both:
            x=k*1.083
            roundel(x,y,1.185,.336,.185,'dark')
            beam('Lift',(x,y,1.319),(x+.409*k,y,2.132),.236,.221,'safety')
            cyl('Joint',(x+.409*k,y,2.132),.192,.315,'shade','Y')
            beam('Lift',(x+.409*k,y,2.132),(x+.177*k,y*.739,2.671),.201,.189,'body')
            block(x+.177*k,y*.739,2.669,.328,.278,.221,'mint')
        block(0,y,1.229,.526,.136,.048,'mint')
        block(0,y,1.231,.136,.526,.048,'mint')

entries=[('Command Center',hq),('Research Lab',lab),('Supply Depot',depot),('Rocket Defense',lambda:defender(False)),('Laser Defense',lambda:defender(True)),('Radar',radar),('Orbital Uplink',orbital),('Airstrip',strip),('Barracks',barracks),('Vehicle Factory',lambda:factory(False)),('Advanced Factory',lambda:factory(True)),('Power Reactor',reactor),('Service Bay',service)]
for i,(name,make) in enumerate(entries,1):
    uid='B'+str(i)
    if requested and uid not in requested:continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    f.reset('US')
    f.palette.update(body='cbd4d7',light='f8f7f1',shade='394755',accent='2169d6',glow='40e1ff',glass='123756',safety='ed961d')
    make()
    dress(uid)
    architecture.detail(uid)
    groups=assembly.assemble({'id':uid,'name':name})
    coords=[o.matrix_world@p.co for o in groups.values() for p in o.data.vertices]
    dims=[round(max(p[j] for p in coords)-min(p[j] for p in coords),2) for j in range(3)]
    radius=max(hypot(p.x,p.y) for p in coords)
    print('STRUCTURE',uid,name,dims,'R',round(radius,2),'height origin',round(min(p.z for p in coords),3),'TRIS',sum(len(o.data.loop_triangles) for o in groups.values()),list(groups),flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(assembly.out/'Blender'/(uid+'.blend')),compress=True,copy=True)
    bpy.ops.export_scene.gltf(filepath=str(assembly.out/'GLB'/(uid+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)

