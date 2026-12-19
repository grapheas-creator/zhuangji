"""Author motions once in Y-up model axes for Blender, GLB and WebGL.
Positive X pitches down, Y turns toward character left, Z tilts toward right.
"""
from math import pi, sin, cos, sqrt, asin, atan2, degrees, radians
import numpy as np

FPS=30
DURATION={'idle':216,'hello':116,'laugh':100,'startled':87,'shy':128}


def ease(t):
    t=max(0,min(t,1))
    return t*t*(3-2*t)


def window(t,start,peak,hold,end):
    return ease((t-start)/(peak-start))*ease((end-t)/(end-hold))


def euler(m):
    return tuple(map(degrees,(atan2(-m[1,2],m[2,2]),asin(m[0,2]),atan2(-m[0,1],m[0,0]))))


def roll_wrist(rot,side,amount):
    """Turn the palm toward the muzzle without shifting the fingertips or
    corkscrewing the cuff. Share the roll with the forearm about its own axis."""
    def spin(angle,axis):
        x,y,z=axis/np.linalg.norm(axis)
        skew=np.array([[0.,-z,y],[z,0.,-x],[-y,x,0.]])
        return np.eye(3)+sin(radians(angle))*skew+(1-cos(radians(angle)))*(skew@skew)
    def base(name):
        x,_,z=map(radians,rot[name])
        return np.array([[cos(z),-sin(z),0.],
           [cos(x)*sin(z),cos(x)*cos(z),-sin(x)],[sin(x)*sin(z),sin(x)*cos(z),cos(x)]])
    s=1 if side=='.R' else -1
    twist=spin(.59*s*amount,(-46*s,-55,3))
    turn=spin(s*amount,(-.485*s,-.8745,0))
    rot['Forearm'+side]=euler(base('Forearm'+side)@twist)
    rot['Hand'+side]=euler(twist.T@base('Hand'+side)@turn)


def step(rot,points,shift):
    """Two-link solve with a fixed ankle, respecting each pre-sculpted stance."""
    def norm(v):
        return sqrt(v@v)
    def unit(v):
        return v/norm(v)
    def between(a,b):
        x,y,z=np.cross(a,b)
        skew=np.array([[0.,-z,y],[z,0.,-x],[-y,x,0.]])
        return np.eye(3)+skew+skew@skew/(1+a@b)
    legs=[]
    move=np.array(shift)
    for side in ('.L','.R'):
        hip,knee,ankle=[np.asarray(points[k+side]) for k in ('Thigh','Shin','Foot')]
        a,b=knee-hip,ankle-knee
        reach=norm(a)+norm(b)
        x,y,z=hip-ankle+move
        # With one foot placed forward we have to lower the hip slightly as
        # weight shifts to the back foot. Never stretch the planted leg.
        move[1]+=min(0,sqrt(reach*reach-x*x-z*z)-y)
        legs.append((side,a,b))
    rot['Shift']=tuple(move)
    for side,a,b in legs:
        target=a+b-move
        axis=unit(target)
        bend=a-(a@(a+b))/((a+b)@(a+b))*(a+b)
        pole=unit(bend-(bend@axis)*axis)
        along=(a@a-b@b+target@target)/(2*norm(target))
        upper=along*axis+sqrt(max(0,a@a-along*along))*pole
        thigh=between(unit(a),unit(upper))
        shin=between(unit(b),unit(target-upper))
        rot['Thigh'+side]=euler(thigh)
        rot['Shin'+side]=euler(thigh.T@shin)
        rot['Foot'+side]=euler(shin.T)


def sample(clip,frame,look,points):
    pose=look in ('vr','lamp')
    n=DURATION[clip]
    t=frame/FPS
    u=frame/n
    # Each action returns to the same neutral pose. A fast lid closure and
    # slower reopening help distinguish a blink from a rhythmic squash.
    rot={}
    shape={}
    def setbone(k,x=0,y=0,z=0):
        rot[k]=(x,y,z)

    def cue(a,b,c,d):
        return window(t,a,b,c,d)
    def blink(*times):
        return max(cue(p-.093,p,p+.028,p+.165) for p in times)
    def lag(d=0):
        return sin((t-d)*2*pi/3.6)
    fade=window(u,0,.19,.82,1) if clip!='idle' else 1
    breath=lag()*fade
    roll=turn=nod=wave=flex=drop=lift=flutter=tight=happy=surprise=0
    slow=sin(2*pi*u)
    sway=.011*slow
    bob=touch=giggle=recoil=0
    ear=0
    gaze=0
    left=right=0
    jaw=.84 if pose else 0.
    smile=oh=pout=0.
    if clip=='idle':
        gaze=cue(.28,.45,1.43,1.82)*.7-cue(3.83,3.99,5.16,5.41)*.74
        turn=5.3*cue(.43,1.04,1.54,2.33)-6.2*cue(4.,4.53,5.,5.97)
        roll=-2.23*slow-2*cue(4.18,4.7,5.2,5.98)
        nod=1.63*breath-1.93*cue(1,1.6,2.06,2.6)
        left=right=blink(1.78,3.71,6.28,6.58)
        ear=cue(.05,.24,.26,.61)-.36*cue(.54,.66,.70,.94)
        ear-=.71*cue(4.25,4.39,4.5,4.82)
        sway+=.009*cue(.64,1.37,2.15,3.3)
        bob=.19*slow**2
        smile=.61*cue(2.37,2.99,3.58,4.42)
    if clip=='hello':
        # Eyes find the viewer before the shoulders open. Lift from the
        # shoulder and sweep through the elbow. The wrist waves last.
        gaze=-.83*cue(.025,.15,.42,.95)
        wave=cue(.19,.86,2.61,3.56)
        flex=cue(.24,1.,2.52,3.33)
        flutter=sin(2*pi*(t-1.13)/.66)*cue(.77,1.19,2.33,2.89)
        roll=6.4*cue(.23,1.04,2.07,3.26)-1.28*cue(2.69,3.02,3.07,3.47)
        turn=-8.4*cue(.105,.57,.64,1.58)+4.26*cue(1.57,2.34,2.53,3.32)
        nod=-4.36*wave+6.12*cue(.91,1.27,1.33,1.78)+3.11*cue(2.42,2.73,2.8,3.25)
        left=max(blink(.35,2.83),cue(1.12,1.28,1.83,2.08))
        right=blink(.35,2.83)
        sway+=.027*cue(.18,.92,2.18,3.58)-.011*cue(2.63,2.94,3.17,3.58)
        bob=.54*cue(.06,.26,.34,.7)+.27*cue(2.47,2.82,2.91,3.42)
        lift=wave
        happy=wave
        jaw=max(jaw*(1-.64*flex),.88*cue(.55,.98,1.38,1.74),.68*cue(1.65,1.94,2.23,2.78))
        smile=.79*cue(2.71,2.87,3.2,3.56)
        ear=cue(.36,.6,.69,1.02)-.66*cue(1.32,1.48,1.54,1.86)
    if clip=='laugh':
        happy=cue(.13,.49,2.4,3.19)
        bounce=sin((t-.42)*2*pi/.53)*cue(.37,.86,1.67,2.42)
        left=max(cue(.34,.56,2.03,2.43),blink(2.82))
        right=max(cue(.44,.65,1.96,2.36),blink(2.82))
        nod=6.44*happy+4.2*bounce-6.93*cue(1.89,2.42,2.55,3.12)
        roll=-9.13*cue(.16,.89,1.48,2.83)
        turn=6.5*cue(.02,.76,1.6,2.75)
        lift=happy+.26*bounce
        jaw=jaw*(1-happy)+happy*(.87+.12*bounce)
        ear=-.72*bounce
        tight=happy
        giggle=cue(.19,.84,1.76,2.81)
        sway-=.019*cue(.3,1.,1.55,2.36)
        bob=(.49+.36*bounce)*cue(.26,.66,1.78,2.5)
    if clip=='startled':
        gaze=.84*cue(.02,.13,.49,.89)-.52*cue(1.38,1.54,1.85,2.16)
        turn=10*cue(.1,.38,.64,1.17)-5.68*cue(1.5,1.9,1.98,2.53)
        surprise=cue(.19,.36,1.26,1.63)
        left=right=blink(.14,1.69,1.97)
        lift=.53*cue(.29,.52,1.25,2.31)
        nod=-8*cue(.23,.4,.58,1.17)+4.9*cue(1.31,1.96,2.06,2.71)
        roll=4.35*cue(.31,.63,1.12,1.74)-4*cue(1.74,2.26,2.31,2.8)
        oh=cue(.27,.53,1.35,1.91)
        jaw*=1-cue(.08,.35,1.82,2.37)
        ear=cue(.12,.28,.38,.64)-.31*cue(.48,.56,.61,.86)
        tight=-surprise
        recoil=cue(.18,.39,.51,1.48)
        bob=.77*cue(.12,.24,.28,.53)+.49*cue(.56,.79,.91,1.4)
        sway-=.023*recoil
    if clip=='shy':
        drop=cue(.16,.81,2.43,3.25)
        gaze=-.92*cue(.13,.36,1.36,1.76)+.78*cue(1.89,2.04,2.47,2.95)
        nod=6.3*drop+2.1*cue(1.27,1.63,1.84,2.35)-3.31*cue(2.84,3.17,3.42,3.88)
        turn=-9.7*cue(.27,.99,1.31,2.51)+6.89*cue(1.81,2.45,2.73,3.66)
        roll=-7.2*drop
        left=right=max(blink(.48,2.57),.9*cue(1.42,1.6,1.74,1.94))
        jaw*=1-cue(.07,.48,3.04,3.89)
        pout=.94*cue(.22,.71,2.37,2.93)
        smile=.94*cue(2.94,3.15,3.61,4.01)
        tight=drop
        sway-=.024*cue(.4,1.27,2.59,3.72)
        bob=.51*cue(.45,.97,2.06,3.6)
        touch=cue(.33,1.16,2.4,3.61)
        ear=cue(2.86,3.13,3.17,3.62)

    # The right controller is held up for a photo. The wink is a pose key
    # which opens for the next expression.
    if look=='vr':
        wink=1-window(u,0,.095,.891,1)
        left=max(left,wink)
    closed=max(left,right)
    step(rot,points,(sway,-.011*bob-.002*slow**2-.0018*(sway/.03)**2,.008*giggle-.013*recoil))
    shape.update({'Blink.L':left,'Blink.R':right,'Ah':jaw,'Oh':oh,'Pout':pout,
        'Wide':surprise*(1-closed),'Worried':drop*(1-ease((closed-.18)/.68)),'BrowSad':drop*.68,
        'BrowUp':.66*surprise+.53*happy,'Look.L':max(0,gaze)*(1-closed),
        'Look.R':max(0,-gaze)*(1-closed),'Smile':smile*(1-jaw)})
    setbone('Spine',.79*breath+1.7*drop-2*surprise,turn*.06,.73*slow+2.9*wave-2.1*touch)
    setbone('Chest',-.68*breath+.75*nod*.28-2*surprise+1.52*giggle,turn*.12,roll*.13)
    setbone('Neck',nod*.25,turn*.27,roll*.24)
    setbone('Head',nod*.72,turn*.65,roll*.67)
    setbone('Tuft',-1.03*nod+.5*breath,0,3.3*ear)
    setbone('Mane',-.35*nod+.53*breath,-turn*.3,-.43*roll)
    setbone('Bell',.43*nod+.41*breath,1.13*turn,-roll*.63)
    for side,s in (('.L',1),('.R',-1)):
        lead=ear*(1 if s<0 else -.38)
        setbone('Ear'+side,lead*10-9*drop-8*surprise+2*happy,lead*-2.3,
                s*(1.78*breath-32*drop+10*surprise+6*lead-4*happy))
        setbone('EarTip'+side,lead*10-6*drop,0,s*(-12*drop+5*lead+1.15*breath))
        setbone('Lock'+side,-.4*nod+.3*breath,.14*turn,-.56*roll-.4*breath)
        setbone('Ribbon'+side,.61*breath+1.4*lift,1.94*slow,s*1.7*slow)
        setbone('RibbonTip'+side,1.9*breath,1.1*slow,s*1.8*slow)
        setbone('Shoulder'+side,-.7*lift,0,s*(1.8*lift-.8*drop+.51*breath))
        if pose:
            # Grip and prop use the same parent. The lamp hangs vertically
            # from the hand, while its swing arrives just after the wrist.
            if look=='lamp':
                if s<0:
                    setbone('UpperArmFestival.R',-1.6*wave,0,-3.4*lift)
                    setbone('ForearmFestival.R',1.26*wave,0,-2.51*lift)
                    setbone('HandFestival.R',0,0,2.34*flutter)
                    setbone('Lantern',.66*breath,1.86*turn,7.94*lift-2.45*flutter-roll*.13+1.85*slow)
                else:
                    setbone('UpperArmFestival.L',-2.28*tight,0,3.47*lift)
                    setbone('ForearmFestival.L',-8.2*lift,0,2*wave)
            else:
                setbone('UpperArmArcade'+side,-3.73*lift,0,s*(5.7*lift+2*wave))
                setbone('ForearmArcade'+side,-5.3*lift,1.2*turn,s*(5.21*wave-2.13*drop))
                setbone('HandArcade'+side,2.56*lift,1.96*turn,flutter*(14 if s<0 else -6))
        else:
            if s<0:
                hang=1-wave-giggle-touch-surprise
                setbone('UpperArm.R',-41*wave-60*giggle-41*touch-16*surprise-7*hang,0,
                        -6.3*wave+28*giggle+25*touch-14*surprise+(9.5+1.39*breath)*hang)
                setbone('Forearm.R',-111*flex-90*giggle-75*touch-35*surprise-8*hang,0,
                        (33-6*flutter)*flex+73.5*giggle+84*touch+5*hang)
                setbone('Hand.R',-21*flex-4*giggle-34*touch,0,18*flutter+giggle+18*touch-6*hang)
            else:
                setbone('UpperArm.L',-6-5*tight-16*surprise,0,
                        -9.4-1.2*breath+2.4*lift+5*wave+19*surprise+1.5*drop)
                setbone('Forearm.L',-9-7.5*lift-16*surprise-15*drop,0,-3-4*drop-5*giggle)
                setbone('Hand.L',3+.87*breath-6*lift,0,6-9*lift+11*surprise)
            if s<0:roll_wrist(rot,side,120*giggle+86*touch+36*hang)
            else:roll_wrist(rot,side,36+6*drop-17*surprise-9*lift)
            # Relax the two outside fingers first. Only the greeting hand
            # opens into a fan. Keep the thumb close to the side of the paw.
            fan=wave if s<0 else 0
            clench=drop+happy*(1-wave)
            setbone('Digit1'+side,3*clench, -s*5*clench, s*(6*clench-6*fan-4*surprise))
            setbone('Pad1'+side,5*clench,0,s*4*clench)
            for i in range(2,5):
                curl=(i-1)*1.69+(.92*breath-.46*slow)*(1-fan)
                curl+=(4+i)*clench-7*surprise-6*fan
                spread=s*(i-3)*(4.2*fan+6.1*surprise)
                setbone('Digit'+str(i)+side,.875*curl,s*.485*curl,spread)
                setbone('Pad'+str(i)+side,.62*curl,s*.35*curl)
    # Start at the pelvis and delay each following joint along the brush.
    for i in range(8):
        tt=t-i*.061
        sweep=sin(tt*2*pi/(n/FPS/2))*fade if clip!='idle' else sin(4*pi*u-i*.091*slow**2)
        amp=1.54 if pose else 4.42
        setbone('Tail'+str(i+1),.67*sweep+.47*lift,amp*sweep,(-.99 if pose else 1.54)*sweep)
    return rot,shape

def take(look,clip,points):
    """Lag free ends behind the supporting joints, keeping every loop closed."""
    n=DURATION[clip]
    raw=[sample(clip,i,look,points) for i in range(n+1)]
    delay={'Mane':3.1,'Tuft':2.4,'Bell':1.75,'Lock.L':2.25,'Lock.R':2.95,
           'EarTip.L':1.96,'EarTip.R':1.36,'Ear.L':.87,'Ribbon.L':2.7,
           'Ribbon.R':2.12,'RibbonTip.L':4.87,'RibbonTip.R':4.38}
    for i in range(n+1):
        pose,face=raw[i]
        result=pose.copy()
        def past(name,lag):
            # Return the free ends to the shared pose at each clip boundary.
            t=i-lag*ease(i/10)*ease((n-i)/10)
            j=int(t)
            x=raw[j][0][name]
            y=raw[min(n,j+1)][0][name]
            return tuple(a+(t-j)*(b-a) for a,b in zip(x,y))
        for k,d in delay.items():
            result[k]=past(k,d)
        if look=='lamp':
            # The handle follows the paw, the suspended lamp swings through
            # vertical. Subtract the shoulder's roll at the grip first.
            roll=sum(pose[k][2] for k in ('Spine','Chest','Shoulder.R','UpperArmFestival.R',
                       'ForearmFestival.R','HandFestival.R'))
            a,b,_=pose['Lantern']
            swing=1.3*sin(4*pi*i/n)+1.12*(past('HandFestival.R',4)[2]-pose['HandFestival.R'][2])
            swing+=.7*(past('UpperArmFestival.R',5)[2]-pose['UpperArmFestival.R'][2])
            result['Lantern']=(a,b,-roll+swing)
        yield result,face


def simplify(rows,epsilon):
    """Reduce nearly linear runs within a per-channel tolerance."""
    data=np.array(rows,float)
    if np.max(np.abs(data))<epsilon:return []
    last=len(rows)-1
    keep=[0,last]
    queue=[(0,last)]
    while queue:
        i,j=queue.pop()
        if j-i<2:continue
        steps=np.arange(1,j-i).reshape((-1,1))/(j-i)
        error=np.abs((data[i]+steps*(data[j]-data[i]))-data[i+1:j]).max(axis=1)
        p=int(error.argmax())
        if error[p]>epsilon:
            k=i+p+1
            keep.append(k)
            queue.extend(((i,k),(k,j)))
    digits=6 if epsilon<.0001 else 3
    return [[i,*[round(float(v),digits) for v in data[i]]] for i in sorted(keep)]


def tracks(bones):
    points={k:p for k,_,*p in bones}
    out={}
    for look in (('lamp','vr') if 'Lantern' in points else ('base',)):
        out[look]={}
        for clip,count in DURATION.items():
            series={}
            for pose,face in take(look,clip,points):
                for k,v in pose.items():
                    if k=='Shift' or k in points:series.setdefault(k,[]).append(v)
                for k,v in face.items():series.setdefault(k,[]).append((v,))
            curves={}
            for k,rows in series.items():
                if k=='Shift':epsilon=.00004
                elif k.startswith(('Foot','Shin','Thigh')):epsilon=.012
                elif k in points:epsilon=.055
                else:epsilon=.004
                # Check the actual loop before export. Residuals from sin(2*pi)
                # can round a finger angle to the other side of a 0.001° step.
                if not np.allclose(rows[0],rows[-1],atol=1e-9,rtol=0):
                    raise ValueError(f'{look} {clip} {k} does not close')
                track=simplify(rows,epsilon)
                if track:
                    track[-1][1:]=track[0][1:]
                    curves[k]=track
            out[look][clip]=dict(n=count,curves=curves)
    return out


if __name__=='__main__':
    import json,sys
    from pathlib import Path
    for file in sys.argv[1:]:
        path=Path(file)
        j=json.loads(path.read_text())
        j['moves']=tracks(j['bones'])
        j['fps']=FPS
        path.write_text(json.dumps(j,separators=(',',':')))
