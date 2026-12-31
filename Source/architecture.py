"""Exterior finish kit. All coordinates use the local axes of buildings.py."""
from math import cos, sin, pi, tau, hypot, ceil
from forms import box, beam, rod, ring, cyl, group
import forms as f

sides=(-1,1)

def plate(x,y,z,width,depth,height,key='body',edge=0,angle=0):
    box('Cladding',(x,y,z),(width,depth,height),key,edge,(0,0,angle))

def radial(angle,d,t,z):
    return d*cos(angle)-t*sin(angle), d*sin(angle)+t*cos(angle), z

def slat(angle,d,t,z,depth,width,height,key,edge=0):
    plate(*radial(angle,d,t,z),depth,width,height,key,edge,angle)

def pipe(points,width=.025,key='metal',nodes=False):
    for p,q in zip(points,points[1:]):
        rod('Conduit',p,q,width,key,8)
    if nodes:
        for p in points[1:-1]:
            f.ball('Elbow',p,(width*1.09,)*3,key,n=8,rings=4)

def rail(p,q,height=.36,spacing=.55,color='metal'):
    x,y,z=p
    dx,dy=q[0]-x,q[1]-y
    count=ceil(hypot(dx,dy)/spacing)
    for h in (.5*height,height):
        rod('Rail',(x,y,z+h),(x+dx,y+dy,z+h),.015,color,6)
    for j in range(count+1):
        a=x+j*dx/count
        b=y+j*dy/count
        plate(a,b,z+.036,.062,.062,.074,'shade')
        rod('Post',(a,b,z+.044),(a,b,z+height+.012),.021,color,6)

def ladder(x,y,start,end,axis=0):
    for side in sides:
        u=x-.154*side*sin(axis)
        v=y+.154*side*cos(axis)
        plate(u,v,(start+end)*.5,.038,.026,end-start,'metal',0,axis)
        for h in (start+.061,end-.071):
            plate(u-.051*cos(axis),v-.051*sin(axis),h,.12,.053,.047,'iron',0,axis)
    steps=max(2,round((end-start)/.164))
    for j in range(steps):
        plate(x,y,start+(end-start)*(j+.5)/steps,.025,.287,.025,'tread',0,axis)

def screen(x,y,z,width,depth,count=7):
    for i in range(count):
        plate(x+width*((i+.5)/count-.5),y,z,.013,depth,.016,'metal')
    for j in range(3):
        plate(x,y+(j-1)*depth*.401,z+.008,width,.017,.013,'iron')

def walkway(x,y,z,width,depth,angle=0):
    plate(x,y,z,width,depth,.071,'dark',.011,angle)
    n=ceil(width/.082)
    for i in range(n):
        u=(i+.5-n*.5)*width/n
        plate(x+u*cos(angle),y+u*sin(angle),z+.04,.047,depth*.957,.027,'tread',0,angle)

def paving(radius):
    # Distinct concrete sections replace the visual effect of a continuous glossy disc.
    for i in range(12):
        angle=pi*(i+.5)/6
        key=['concrete','aggregate','concrete','shade'][i%4]
        slat(angle,radius*.963,0,.132,.027,radius*.438,.161,key)
        for side in sides:
            slat(angle,radius*.956,side*.217*radius,.143,.045,.064,.201,'iron')
            slat(angle,radius*.915,side*.185*radius,.331,.069,.061,.028,'tread')
        if i%3==0:
            for j in range(5):
                slat(angle,radius*.967,(j-2)*.076,.133,.032,.044,.111,'black')

def towerBase(prism):
    for i in range(8):
        angle=tau*i/8
        if i%2:
            # The façades are laminated concrete with a narrow brass reveal.
            d=1.483
            slat(angle,d,0,.761,.104,.407,.679,'iron',.015)
            slat(angle,d+.055,0,.765,.018,.326,.539,'aggregate')
            for side in sides:
                slat(angle,d+.066,0,.771+side*.162,.034,.351,.019,'tread')
                slat(angle,d+.072,.144*side,.75,.022,.032,.532,'shade')
            slat(angle,d+.079,0,.767,.024,.174,.082,'black')
            for j in range(4):
                slat(angle,d+.095,(j-1.5)*.039,.765,.015,.019,.061,'safety')
            slat(angle,1.593,0,.488,.326,.398,.218,'concrete',.028)
            for row in range(3):
                slat(angle,1.524+row*.087,0,.611,.044,.323,.051,'tread')
            for j in sides:
                beam('Sill',radial(angle,1.672,j*.202,.498),radial(angle,1.488,j*.202,.949),.084,.075,'tread')
        else:
            slat(angle,1.292,0,.836,.215,.847,.493,'metal',.039)
            slat(angle,1.411,0,.854,.043,.741,.32,'black')
            for j in range(9):
                slat(angle,1.436,(j-4)*.076,.856,.031,.024,.277,'tread')
            for j in sides:
                slat(angle,1.407,j*.402,.806,.065,.093,.507,'body',.009)
                slat(angle,1.45,j*.401,.997,.04,.072,.057,'safety')
            for k in range(3):
                slat(angle,1.555+k*.099,0,.404,.07,.727,.036,'tread')
            if i in (0,4):
                rail(radial(angle,1.765,-.336,.414),radial(angle,1.765,.336,.414),.348,.4,'safety')
            else:
                for j in sides:
                    pipe([radial(angle,d,j*t,h) for d,t,h in [(1.69,.083,.389),(1.69,.122,.502),(1.57,.217,.529),(1.49,.317,.552),(1.375,.38,.783)]],.031,'copper',True)
        for j in sides:
            slat(angle,.971,j*.229,1.439,.084,.263,.239,'iron')
            slat(angle,1.019,j*.229,1.435,.025,.164,.171,'metal')
            slat(angle,1.039,j*.229,1.43,.028,.116,.054,'accent')
    for i in range(20):
        slat(i*pi/10,1.052,0,1.687,.06,.281,.104,'shade' if i%5 else 'safety')
    if prism:
        ring('Glazed cornice',(0,0,1.28),1.061,.049,'silver','Z',32,6)

def towerPanels(prism):
    group('Turret')
    if prism:
        # Dark ceramic scallops and fine meridians give the dome a ribbed shell.
        for i in range(9):
            y=(i-4)*.121
            if i==4:continue
            w=(1-(y/.698)**2)**.5
            arch=[(.136+.799*w*cos(j*pi/16),y,2.248+.714*w*sin(j*pi/16)) for j in range(1,16)]
            pipe(arch,.011,'copper' if i in (1,7) else 'metal')
        for side in sides:
            y=side*.91
            for j in range(6):
                x=-.385+j*.143
                h=.432+j*.019
                plate(x,y,2.302,.118,.067,h,'shade',.009)
                plate(x,side*.947,2.341,.078,.021,.268,'iron')
                plate(x,side*.966,2.473,.045,.021,.034,'mint')
            for x in (-.427,.39):
                plate(x,side*.935,2.26,.076,.13,.687,'metal',.014)
                for z in (2.055,2.498):
                    cyl('Stud',(x,side*1.012,z),.033,.034,'tread','Y',6,0)
            for j in range(6):
                x=-.375+j*.138
                z=2.733+.147*(x+.375)
                plate(x,side*.638,z,.099,.264,.055,'metal',.009)
                plate(x,side*.638,z+.028,.042,.19,.017,'tread')
            for j in range(5):
                t=j/5
                x=-1.338+t*.86
                pole=side*(.532+.332*t)
                beam('Glazed inlay',(x,pole,2.184-.161*t),(x+.08,pole+.032*side,2.317+.141*t),.077,.079,'tread',.006)
    else:
        for side in sides:
            y=side*.736
            # Roof panels and gratings are visible at the normal overhead camera angle.
            plate(-.674,y,2.938,.436,.761,.044,'iron',.012)
            plate(-.674,y,2.961,.381,.682,.041,'tread',.006)
            for j in range(5):
                plate(-.681,y+.106*(j-2),2.986,.251,.056,.017,'shade')
            screen(.478,y,3.006,.581,.518,9)
            for i in range(3):
                plate(-.223,y+.137*(i-1),2.988,.131,.067,.025,'concrete')
            for k in sides:
                plate(-.113,y+k*.417,2.943,1.328,.049,.087,'iron',.008)
                plate(-.113,y+k*.422,2.993,.914,.028,.019,'metal')
            for x in (-.673,.539):
                plate(x,side*1.323,2.325,.186,.058,.673,'iron',.012)
                plate(x,side*1.366,2.334,.132,.051,.536,'metal',.009)
                for z in (2.119,2.569):
                    cyl('Latch',(x,side*1.399,z),.039,.025,'shade','Y',6,0)
            for x in (-.461,.301):
                plate(x,side*1.318,2.334,.187,.051,.369,'shade',.008)
                for k in range(5):
                    plate(x,side*1.353,2.216+k*.058,.151,.036,.019,'tread')
            for h in (1.996,2.692):
                plate(-.062,side*1.325,h,1.329,.033,.052,'tread')
            for k in sides:
                plate(-1.228,y+k*.432,2.406,.064,.073,.967,'iron',.009)
                plate(-1.23,y,2.407+k*.44,.062,.897,.067,'metal',.006)
                for j in sides:plate(-1.27,y+k*.436,2.399+j*.378,.033,.05,.074,'safety')
                plate(-1.304,y+.408*k,2.892,.142,.089,.114,'tread',.011)
            for j in range(5):
                plate(-1.25,y+(j-2)*.134,2.933,.13,.066,.018,'safety',0,.29)
            plate(-1.222,y,2.906,.197,.793,.041,'shade',.006)
        plate(.321,0,2.682,1.016,.286,.085,'dark',.016)
        for j in range(8):plate(-.095+j*.108,0,2.736,.05,.224,.051,'metal')
    group()

def stack(x,y,z,height):
    for r,start,depth,color in [(.152,0,.14,'dark'),(.109,.1,height-.1,'tread'),(.133,height-.103,.088,'metal'),(.082,height-.013,.022,'black')]:
        cyl('Chimney',(x,y,z+start+depth*.5),r,depth,color,'Z',10,0)
    for j in range(3):
        cyl('Flange',(x,y,z+.16+j*height*.24),.122,.032,'iron','Z',12,0)

def roofCabin(x,y,z,w=.85):
    plate(x,y,z+.189,w,.454,.401,'aggregate',.024)
    plate(x,y,z+.397,w+.03,.502,.058,'tread',.008)
    plate(x,y,z+.436,w-.132,.347,.054,'black')
    screen(x,y,z+.47,w-.15,.333)
    for sign in sides:
        plate(x,y+.231*sign,z+.23,w*.87,.028,.161,'iron')
        for j in range(6):
            plate(x+w*.124*(j-2.5),y+.251*sign,z+.231,.05,.036,.129,'metal')
        plate(x-w*.362,y+.25*sign,z+.096,.126,.021,.058,'safety')

def fanCage(x,y,z,radius):
    ring('Outer ring',(x,y,z),radius,.022,'metal','Z',18,5)
    ring('Dust cover',(x,y,z+.019),.62*radius,.014,'tread','Z',16,4)
    for i in range(6):
        a=i*pi/6
        plate(x,y,z+.019,radius*2,.018,.018,'metal',0,a)
    cyl('Logo',(x,y,z+.027),radius*.217,.036,'aggregate','Z',10,0)

def command():
    for side in sides:
        rail((-1.723,side*3.614,2.536),(1.613,side*3.614,2.536))
        rail((-.451,side*.968,6.251),(1.443,side*.968,6.251),.288)
        for j in sides:
            fanCage(.09+j*1.31,side*2.95,2.719,.377)
            x=2.69*j
            plate(x,side*2.198,2.615,1.031,.701,.094,'shade',.032)
            plate(x,side*2.141,2.684,.782,.457,.062,'dark',.013)
            screen(x,side*2.141,2.722,.751,.357)
            rail((x-.383,side*2.531,2.561),(x+.383,side*2.531,2.561),.261)
        for j in range(3):
            x=.143+j*.471
            plate(x,side*1.318,4.52,.271,.197,.733,'iron',.031)
            plate(x,side*1.425,4.61,.064,.051,.464,'tread')
        for k in range(2):
            pipe([(1.813+.136*k,side*1.283,3.867),(1.813+.136*k,side*1.283,4.181),
                  (1.764,side*1.208,4.276+k*.133),(1.41,side*1.163,4.276+k*.133)],.062,'copper',True)
        rail((-2.821,side*1.719,2.564),(-2.821,side*2.463,2.564),.271)
        rail((-4.383,side*1.171,.26),(-3.86,side*1.171,.26),.393,.62,'safety')
        for j in range(4):
            y=side*(.491+j*.23)
            plate(-3.748,y,1.992,.375,.113,.179,'shade',.021)
        plate(-.72,side*1.494,3.91,.615,.524,.121,'iron',.011)
        screen(-.72,side*1.494,3.981,.533,.477)
        for z in (3.061,3.435,5.29,5.73):
            width=3.58 if z<4 else 2.641
            depth=2.032 if z<4 else 1.417
            plate(.131 if z<4 else .535,side*depth,z,width,.044,.027,'metal')
    ladder(2.031,.58,3.889,5.05)
    roofCabin(2.009,-.495,3.858,.635)
    roofCabin(1.891,0,3.858,.451)
    stack(2.169,.896,3.858,.793)
    stack(2.175,1.246,3.858,.521)
    for sign in sides:
        x=1.159
        for z,span in [(6.623,.443),(6.816,.353),(7.124,.269)]:
            plate(x,.785*sign,z,.049,span,.038,'metal')
        for j in sides:
            rod('Tension cable',(x+j*.241,.785*sign,6.249),(x,.785*sign,6.893),.013,'iron',6)

def laboratory():
    for j in range(12):
        a=(j+.5)*tau/12
        meridian=[radial(a,1.731*cos(k*.152),0,1.934+1.797*sin(k*.152)) for k in range(10)]
        pipe(meridian,.015,'metal')
        slat(a,1.914,0,1.963,.173,.498,.056,'tread')
        for side in sides:
            slat(a,1.929,side*.154,1.998,.13,.036,.026,'white')
        if j in (0,5,6,11):
            p=radial(a,2.201,-.444,1.949)
            q=radial(a,2.201,.444,1.949)
            rail(p,q,.266)
    for j in [-1,1,2,4]:
        a=tau*j/6
        x,y=2.522*cos(a),2.522*sin(a)
        fanCage(x,y,2.743,.397)
        for k in sides:
            plate(x+.491*k,y,1.47,.104,.107,1.47,'tread')
            for h in (.862,1.441,2.11):
                plate(x+.491*k,y,h,.157,.242,.059,'iron')

def depot():
    for sign in sides:
        for j in range(3):
            x=1.028*sign
            y=1.105*(j-1)
            levels=2 if j==2 or (j==1 and sign==1) else 1
            for level in range(levels):
                z=.418+level*.96
                for k in sides:
                    plate(sign*2.025,y+k*.258,z+.463,.031,.026,.703,'tread')
                    for height in (.166,.738):
                        plate(sign*2.038,y+k*.258,z+height,.043,.067,.053,'iron')
                    for rib in range(8):
                        plate(x+.146*(rib-3.5),y+k*.492,z+.415,.027,.029,.624,'shade')
                for k in range(9):
                    plate(x+.135*(k-4),y,z+.923,.048,.895,.023,'shade')
                plate(x-.337,y,z+.937,.337,.301,.029,'aggregate')
                for i in range(3):
                    plate(x-.337+.074*(i-1),y,z+.956,.033,.223,.019,'white')
        ladder(.766,sign*2.021,.381,3.049)
        for height in (1.004,1.526,2.071,2.518):
            plate(.36,sign*2.048,height,.666,.48,.043,'iron')
        rail((.36+sign*.169,-1.753,3.383),(.36+sign*.169,1.753,3.383),.217,.437,'iron')
        for j in range(6):
            plate(.36,sign*(.155+.298*j),3.396,.271,.146,.022,'tread')
        pipe([(-.973,sign*1.973,.404),(-.973,sign*1.973,.686),(.003,sign*1.991,2.446),(.112,sign*1.991,2.642)],.026,'metal')

def observatory():
    ladder(1.982,.883,.382,1.499)
    for side in sides:
        screen(.156,side*1.369,1.449,1.01,.381)
        rail((-.836,side*1.542,1.345),(.766,side*1.542,1.345),.287)
        for i in range(6):
            x=(i-2.5)*.308
            plate(x,side*1.764,.821,.281,.237,.648,'aggregate' if i%2 else 'shade',.018)
            for j in range(4):
                plate(x,side*1.888,.621+j*.111,.208,.037,.052,'tread')
        for i in range(2):
            pipe([(1.53,side*(.491+i*.153),1.323),(1.56,side*(.491+i*.153),1.592),
                  (.923,side*(.491+i*.153),1.634)],.043,'copper')
    ring('Ledger',(0,0,1.623),1.164,.044,'metal')
    for i in range(16):
        slat(i*tau/16,1.109,0,1.817,.078,.281,.269,'aggregate' if i%2 else 'metal',.013)

def uplink():
    for i in range(4):
        angle=i*pi/2
        for side in sides:
            for layer in range(3):
                slat(angle,2.076,side*(.632+layer*.212),1.404,.295,.156,.704,'aggregate',.019)
        rail(radial(angle,2.548,-.545,.982),radial(angle,2.548,.545,.982),.298)
        angle+=pi/4
        for j in range(5):
            slat(angle,2.49-j*.151,0,.877+.741*j,.796,.747,.097,'iron',.016)
            slat(angle,2.91-j*.151,0,.877+.741*j,.062,.378,.053,'safety' if j==1 else 'tread')
        for side in sides:
            pipe([radial(angle,2.711,side*.33,.769),radial(angle,2.528,side*.33,1.462),
                  radial(angle,1.981,side*.33,4.275)],.051,'copper')
    for i in range(16):
        angle=(i+.5)*tau/16
        slat(angle,1.59,0,2.48,.254,.37,.176,'metal',.011)
        slat(angle,1.41,0,3.24,.254,.37,.176,'iron',.011)
        slat(angle,1.24,0,4.006,.254,.37,.176,'metal',.011)

def airfield():
    ladder(-.712,3.33,.184,2.142,pi)
    screen(-.269,3.329,2.989,.701,.536)
    for side in sides:
        rail((-.761,3.343+side*.499,2.882),(.721,3.343+side*.499,2.882),.24)
        for ix in range(8):
            x=side*(.573+.792*ix)
            plate(x,0,.174,.018,6.151,.003,'dark')
        for j in range(9):plate(side*3.429,(j-4)*.681,.175,6.669,.023,.003,'dark')
        for j in range(3):
            for edge in sides:
                x=side*(1.856+j*1.637)
                y=3.466*edge
                plate(x,y,.184,1.21,.226,.024,'dark')
                screen(x,y,.205,1.147,.192,16)
                for k in range(4):
                    plate(x+.339*(k-1.5),edge*2.911,.183,.196,.189,.013,'white',0,.59*side*edge)
        for i in range(24):
            a=(i+.5)*tau/24
            x=side*3.4+2.561*cos(a)
            y=2.561*sin(a)
            plate(x,y,.184,.067,.298,.021,'dark',0,a)
            if not i%3:
                plate(x,y,.201,.048,.172,.016,'safety',0,a)
        for i in range(2):
            x=side*(1.182+.262*i)
            cyl('Apron light',(x,3.312,.333),.078,.311,'metal','Z',8,0)
            cyl('Beacon',(x,3.312,.512),.069,.086,'glow','Z',8,0)

def quarters():
    ladder(2.095,0,.322,2.201)
    screen(.878,0,2.772,.507,.556)
    for side in sides:
        screen(.829,side*1.058,2.249,.926,.978,10)
        rail((-1.296,side*1.846,2.123),(1.263,side*1.846,2.123),.294)
        walkway(.052,side*1.687,2.15,2.48,.224)
        for j in range(4):
            x=-.94+j*.61
            plate(x,side*2.073,1.468,.549,.175,.059,'metal')
            for k in range(3):
                plate(x,side*2.096,1.19+k*.082,.496,.034,.015,'tread')
        for j in range(2):
            stack(1.316-j*.304,side*.389,2.627,.566-j*.084)
            pipe([(-1.376,side*(.364+.166*j),2.072),(-1.291,side*(.364+.166*j),2.241),
                  (-.523,side*(.364+.166*j),2.241),(-.391,side*(.364+.166*j),2.139)],.031,'tread')

def industrial(high):
    for side in sides:
        y=side*(2.461 if high else 2.134)
        for end in sides:
            fanCage(end*1.202,y,2.535,.498)
            for j in range(2):
                x=end*(1.997+.204*j)
                plate(x,y,2.417,.164,.935,.061,'dark')
                for k in range(7):
                    plate(x,y+.123*(k-3),2.453,.166,.061,.033,'tread')
        rail((-1.986,y+.598*side,2.398),(2.216,y+.598*side,2.398),.286,.619)
        for j in range(4):
            x=-2.014+j*1.387
            plate(x,y+.674*side,1.233,.173,.157,1.921,'aggregate',.02)
            plate(x,y+.769*side,1.217,.073,.077,1.724,'iron')
            for k in range(3):plate(x,y+.806*side,.516+.641*k,.139,.022,.046,'safety' if k==0 else 'tread')
        for j in range(3):
            x=-1.32+1.387*j
            plate(x,y+.739*side,1.698,1.021,.141,.071,'shade')
            for k in sides:
                plate(x+k*.31,y+.787*side,1.494,.039,.062,.301,'metal')
        if high:
            for end in sides:
                x=.196+end*1.517
                for k in range(4):
                    z=2.814+.484*k
                    v=side*(2.071-.092*k)
                    plate(x,v,z,.679,.622,.097,'iron',.011)
                    plate(x,v+.327*side,z,.357,.051,.066,'safety')
                plate(x,side*1.663,4.944,.718,.268,.102,'tread',.012)
                pipe([(x+end*.318,side*2.158,2.368),(x+end*.318,side*1.811,4.446),
                      (x,side*1.65,4.582)],.062,'tread')
                for i in range(4):
                    plate(x,side*(.192+i*.369),4.972,.56,.092,.035,'metal')
            for k in sides:
                pipe([(k*1.241+.196,side*1.804,4.617),(k*.721+.196,side*1.858,4.219),
                      (.196,side*1.858,4.078)],.031,'iron')
            walkway(.196,1.786*side,3.063,2.323,.367)
            rail((-.99,1.943*side,3.089),(1.376,1.943*side,3.089),.286)
            screen(2.297,side*1.119,3.403,.56,.433)
            stack(2.421,side*.457,3.025,.882)
        else:
            rail((-1.774,side*1.834,3.023),(.828,side*1.834,3.023),.301)
            screen(.641,side*1.112,3.117,.508,.992)
            for j in range(2):stack(-1.605+.351*j,side*1.514,3.018,.848-.143*j)
            pipe([(-1.621,side*1.235,3.028),(-1.617,side*1.243,3.171),
                  (-1.132,side*1.245,3.171),(-1.132,side*1.243,3.018)],.037,'tread')
    if not high:
        screen(1.796,0,3.975,.779,2.138,10)
        roofCabin(.621,0,3.024,.572)
    ladder(-2.369,1.68,.304,2.582,pi)
    plate(-2.342,0,2.716,.597,3.445,.102,'shade',.016)
    for j in range(10):
        plate(-2.534,.349*(j-4.5),2.779,.128,.209,.035,'safety' if j%2 else 'black')
    for j in range(3):
        plate(-2.542,.942*(j-1),2.635,.211,.531,.076,'iron')
        plate(-2.655,.942*(j-1),2.622,.041,.418,.045,'white')

def powerPlant():
    for i in range(3):
        angle=i*tau/3
        x,y=1.191*cos(angle),1.191*sin(angle)
        fanCage(x,y,4.849-.052,.611)
        for j in range(6):
            a=j*tau/6
            u=x+.809*cos(a)
            v=y+.809*sin(a)
            plate(u,v,4.521,.13,.18,.357,'iron',.014,a)
            for k in range(3):
                plate(u,v,2.11+k*.811,.146,.252,.172,'aggregate',.014,a)
            for k in range(2):
                plate(u,v,2.538+k*.811,.099,.159,.575,'tread',.018,a)
            plate(u,v,1.67,.276,.247,.479,'aggregate',.027,a)
        for side in sides:
            for j in range(2):
                t=side*(.33+j*.202)
                pipe([radial(angle,2.235,t,1.14),radial(angle,2.235,t,1.722),
                      radial(angle,2.083,t,1.953),radial(angle,2.083,t,3.887),
                      radial(angle,1.891,t,4.149),radial(angle,1.788,t,4.352)],.061,'copper' if j else 'metal')
                for h in (2.219,3.672):
                    slat(angle,2.076,t,h,.159,.213,.074,'shade',.012)
        for h in (1.91,4.013):
            ring('Tie band',(x,y,h),.806,.028,'tread','Z',20,4)
        a=angle+pi/3
        fanCage(1.788*cos(a),1.788*sin(a),1.347,.427)

def workshop():
    for side in sides:
        y=side*2.364
        rail((-.798,side*2.731,1.207),(.798,side*2.731,1.207),.28,.397)
        for end in sides:
            x=end*1.083
            plate(end*.532,y,1.218,.342,.554,.064,'iron',.009)
            screen(end*.532,y,1.257,.284,.496,5)
            pipe([(x,y+side*.284,1.223),(x+end*.072,y+side*.24,1.652),
                  (x+.383*end,y+side*.202,2.259),(x+.49*end,y+side*.138,2.236),
                  (x+.539*end,y-.192*side,2.151),(x+.242*end,y-.562*side,2.687)],.032,'iron',True)
            for j in range(2):
                cyl('Cap',(x+.409*end,y+side*(.167+.041*j),2.132),.136-.06*j,.048,
                    'tread' if j else 'metal','Y',10,0)
            for j in range(3):
                u=(.311+j*.46)*end
                plate(u,side*1.936,.785,.426,.196,.563,'iron',.015)
                for k in range(4):
                    plate(u,side*1.832,.631+k*.11,.342,.065,.04,'aggregate')
            plate(end*1.534,side*2.76,.722,.26,.196,.679,'shade',.019)
            for j in range(5):plate(end*1.534,side*2.861,.507+.1*j,.187,.026,.053,'safety' if j%2 else 'dark')
            walkway(end*1.276,side*1.365,.514,1.135,.329)
        for i in range(6):
            a=side*pi/2+(i-2.5)*.392
            slat(a,1.659,0,.513,.067,.482,.026,'tread')
            slat(a,1.618,.195,.516,.176,.035,.033,'white')

def detail(uid):
    f.palette.update(body='acada4',light='dad9cc',shade='474d50',accent='2f6283',glow='75bdd0',glass='233948',safety='d39236',
                     gold='cc782b',iron='393b3d',tread='796f5c',copper='9b6242',concrete='878682',aggregate='636363',black='15191c',dark='25292d')
    group()
    pad={'B1':4.96,'B2':3.467,'B4':1.958,'B5':1.958,'B6':2.954,'B7':3.472,'B12':2.955,'B13':3.44}
    if uid in pad:paving(pad[uid])
    if uid=='B1':command()
    if uid=='B2':laboratory()
    if uid=='B3':depot()
    if uid=='B6':observatory()
    if uid=='B7':uplink()
    if uid=='B8':airfield()
    if uid=='B9':quarters()
    if uid in ('B10','B11'):industrial(uid=='B11')
    if uid=='B12':powerPlant()
    if uid=='B13':workshop()
    if uid in ('B4','B5'):
        if uid=='B4':f.palette.update(body='938b7a',glow='74969b')
        else:f.palette.update(body='b9c3c5',glow='55b6c2',glass='234156')
        towerBase(uid=='B5')
        towerPanels(uid=='B5')
