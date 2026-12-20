// 「夜曲」互动姿态。坐标单位为米，局部 +Z 朝向观众，L/R 按角色自身区分。
// 每只手从肩部解两段逆运动学。袖子用双四元数蒙皮，手腕、袖口和扣子共用手的刚体变换。
window.WCNocturneMotion=(()=>{
  'use strict';
  const groups=[
    {title:'互动',items:{phones:'扶耳机',offer:'递唱片',hide:'躲猫猫',cheer:'打气'}},
    {title:'舞台',items:{turn:'回眸',bow:'谢幕',orbit:'星轨',steps:'小舞步'}},
    {title:'神态',items:{hello:'挥手',laugh:'浅笑',startled:'垂眸',shy:'听歌'}}
  ];
  const durations={phones:3.8,offer:4.6,hide:4.8,cheer:3.5,turn:4.6,bow:3.6,orbit:6,steps:4.8,concert:24,
    hello:4.2,laugh:3.3,startled:3.2,shy:12};
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const ramp=(a,b,t)=>ease((t-a)/(b-a));
  const {sin,cos,PI}=Math;
  function binding(name,code,x,y,z){
    // 0 静止，1 躯干，2 头，3 垂发，4 腰，5 披风，6/7 脚，
    // 8 封套，9 唱片，10..15 为两侧上臂、前臂和手，16 为耳机线。
    const rigid=a=>[a,a,0];
    switch(name){
      case 'FoldedArms':{
        if(code>=166)return rigid(code===166?12:15);
        const j=code<83?10:13,i=code%83;
        if(i<13)return [1,j,ramp(1,13,i)];
        if(i<47)return [j,j+1,ramp(21,45,i)];
        return [j+1,j+2,ramp(48,68,i)];
      }
      case 'Treasure':return rigid(code===168?9:8);
      case 'Head':case 'Fringe':case 'Hood':return rigid(2);
      case 'Side_L':case 'Side_R':case 'LongHair':return [3,2,ramp(.94,1.27,y)];
      case 'Headphones':return code===169?[4,16,ramp(.65,.9,y)]:rigid(1);
      case 'Cape':case 'Panel_L':case 'Panel_R':case 'Mantle':
        return [5,1,ramp(.28,1.025,y)];
      case 'LeftFoot':return rigid(6);
      case 'RightFoot':return rigid(7);
      case 'Pocket':return rigid(4);
      case 'Skirt':return [0,4,ramp(.1,.72,y)];
      default:return rigid(1);
    }
  }
  // Element transforms are (unit quaternion, translation). Composition a*b applies b first.
  const v=(...a)=>new THREE.Vector3(...a);
  const q=(x=0,y=0,z=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
  const rigid=(r=q(),t=v())=>({r,t});
  const pivot=(o,r,t=v())=>rigid(r,t.add(o).sub(o.clone().applyQuaternion(r)));
  const map=(T,p)=>p.clone().applyQuaternion(T.r).add(T.t);
  const mul=(a,b)=>rigid(a.r.clone().multiply(b.r),map(a,b.t));
  const pose=(o,p,r)=>pivot(o,r,p.clone().sub(o));
  // Bind axes from Palm.R in the Blender source. The palm may flex toward
  // the forearm more than it can bend sideways across the thumb.
  function wristGuide(){
    const length=v(.04573,.00801,.00854).normalize();
    const back=length.clone().cross(v(0,1,0)).normalize();
    const side=back.clone().cross(length);
    const soft=(x,from,extra)=>{
      if(Math.abs(x)<=from)return x;
      return Math.sign(x)*(from+extra*Math.tanh((Math.abs(x)-from)/extra));
    };
    return (rotation,forearm,freedom)=>{
      const axis=forearm.clone().applyQuaternion(rotation.clone().invert());
      const away=soft(Math.asin(Math.max(-1,Math.min(1,side.dot(axis)))),.19,.123);
      const bend=soft(Math.atan2(back.dot(axis),length.dot(axis)),.42,.184);
      const allowed=length.clone().multiplyScalar(cos(away)*cos(bend))
        .addScaledVector(side,sin(away)).addScaledVector(back,cos(away)*sin(bend));
      const adjust=new THREE.Quaternion().setFromUnitVectors(allowed,axis);
      return rotation.clone().multiply(q().slerp(adjust,freedom));
    };
  }
  function arm(left){
    const s=left?v(.095,1.05,.017):v(-.116,1.048,.020);
    const e=left?v(.069,.872,.130):v(-.148,.850,.080);
    const w=left?v(-.076,.939,.148):v(-.018,.857,.185);
    const upper=e.clone().sub(s),lower=w.clone().sub(e);
    const a=upper.length(),b=lower.length(),u0=upper.clone().normalize(),l0=lower.clone().normalize();
    const guide=left?null:wristGuide();
    function solve(parent,wrist,swivel,joints,pronation=0,freedom=0){
      const target=map(wrist,w);
      const axis=target.clone().sub(s);
      const d=axis.length();
      axis.normalize();
      // Project the rest elbow into the plane normal to the line from shoulder to wrist.
      const pole=upper.clone().addScaledVector(axis,-upper.dot(axis)).normalize();
      pole.applyAxisAngle(axis,swivel);
      const along=(d*d+a*a-b*b)/(2*Math.max(.001,d));
      const radius=Math.sqrt(Math.max(0,a*a-along*along));
      const elbow=s.clone().addScaledVector(axis,along).addScaledVector(pole,radius);
      const shoulderR=new THREE.Quaternion().setFromUnitVectors(u0,elbow.clone().sub(s).normalize());
      const direction=target.clone().sub(elbow).normalize();
      const elbowR=new THREE.Quaternion().setFromUnitVectors(l0,direction);
      if(pronation)elbowR.multiply(new THREE.Quaternion().setFromAxisAngle(l0,pronation));
      if(guide&&freedom)wrist=pose(w,target,guide(wrist.r,direction,freedom));
      const j=left?10:13;
      joints[j]=mul(parent,pivot(s,shoulderR));
      joints[j+1]=mul(parent,pose(e,elbow,elbowR));
      joints[j+2]=mul(parent,wrist);
    }
    return {w,solve};
  }
  const defaults={
    tilt:0,nod:0,look:0,lean:0,bow:0,yaw:0,spin:0,drop:0,twist:0,
    lift:0,reach:0,slide:0,pitch:0,roll:0,show:0,
    release:0,handX:0,handY:0,handZ:0,handRoll:0,handYaw:0,handPitch:0,elbow:0,
    palm:0,open:0,spread:0,press:0,curl:0,fist:0,
    vinyl:0,part:0,orbit:0,glow:0,smile:0,blush:0,blink:0,down:0,glance:0,shape:0,
    wind:0,stepL:0,stepR:0,shift:0,dolly:0,pan:0,raise:0,rollIn:0
  };
  // A release is one continuous reach around the other sleeve. Coordinates
  // are the right wrist in millimetres, before moving the chest. Keep the
  // fingers open on the outbound arc, then let their pads land on the cup.
  //          x    y    z   roll  pitch   yaw   elbow  open
  const letGo=[
    [-18, 857, 185,     0,    0,    0,     0,   0],
    [-20, 853, 197,  -.04,    0, -.04,  -.02, .21],
    [-39, 843, 231,  -.06, -.02, -.04,  -.09, .51],
    [-82, 850, 257,   .12, -.04,  .04,  -.19, .57]
  ];
  const toCup=[...letGo,
    [-131,885, 266,   .44, -.07,  .12,  -.28, .57],
    [-156,938, 244,   .78, -.13,  .14,  -.32, .59],
    [-150,991, 208,   .97, -.21,  .11,  -.28, .64],
    [-124,1023,169,  1.04, -.33, .055,  -.21, .69],
    [-99,1035,150.5,  1.05, -.38,  .04,  -.16, .70],
    [-88,1038,145.9,1.04, -.39, .035, -.135, .70]
  ];
  const toFist=[...letGo,
    [-147,886, 268,   .46, -.03,  .13, -.28, .41],
    [-194,959, 254,  1.12,   .0,  .18, -.31, .13],
    [-210,1047,246,  1.65,   .0,  .23, -.31,   0]
  ];
  const toWave=[...letGo,
    [-144,887, 263,   .45,  .19, -.19, -.26, .54],
    [-199,950, 261,   .84,  .51, -.26, -.31, .60],
    [-228,1030,256,  1.28,  .48, -.17, -.31, .69],
    [-237,1115,254,  1.64,  .17, -.18, -.28, .87],
    [-232,1160,255,  1.72,   .0, -.18, -.27, .95]
  ];
  function pathAt(path,t){
    const u=clamp(t)*(path.length-1),i=Math.min(path.length-2,Math.floor(u));
    const s=u-i,a=path[i],b=path[i+1],p=path[i-1],n=path[i+2];
    // Cubic Hermite. Both ends settle into a hold with zero velocity.
    return a.map((start,k)=>{
      const end=b[k],enter=p?(end-p[k])/2:0,leave=n?(n[k]-start)/2:0;
      return start+(end-start)*ease(s)+s*(1-s)*((1-s)*enter-s*leave);
    });
  }
  function reach(a,path,u){
    const [x,y,z,roll,pitch,yaw,elbow,open]=pathAt(path,u);
    a.release=ramp(0,.24,u);
    a.handX=(x+18)*.001;
    a.handY=(y-857)*.001;
    a.handZ=(z-185)*.001;
    a.handRoll=roll;
    a.handPitch=pitch;
    a.handYaw=yaw;
    a.elbow=elbow;
    a.open=open;
  }
  // Authored in seconds. The ten-bar concert uses the same gestures with musical entrances.
  function cue(key,t,a){
    const rise=(i,j)=>ramp(i,j,t),pulse=(i,j,k,l)=>rise(i,j)-rise(k,l);
    const add=(weight,values)=>{for(const k in values)a[k]+=weight*values[k];};
    const beat=t=>sin(2*PI*t/.6);
    if(key==='phones'){
      const returning=t>2.38;
      const u=clamp(returning?(3.77-t)/1.39:(t-.05)/1.37);
      reach(a,toCup,u);
      const settle=returning?sin(PI*u)**2:0;
      const brush=pulse(1.36,1.82,1.91,2.4);
      const h=pulse(.47,1.47,2.21,3.47);
      add(h,{tilt:.165,nod:.05,lean:.035,glance:.61,down:.54,blush:.21,smile:.53});
      add(pulse(.12,.69,2.98,3.67),{slide:.027,lift:-.018,roll:-.09,reach:.015});
      add(pulse(1.19,1.6,1.86,2.3),{blink:.99,tilt:.064,glow:.52});
      add(settle,{handX:-.014,handY:-.011,handZ:.008,handRoll:.075,elbow:-.047});
      add(brush,{handX:.002,handY:.003,handZ:.00015});
      a.spread=.17*ramp(.06,.48,u);
      a.press=-.106*ramp(.61,.98,u)-.021*brush;
      add(h,{pan:.053,dolly:.26,raise:.123});
    }else if(key==='offer'){
      const reach=pulse(.47,1.43,3.23,4.36);
      add(pulse(.01,.31,.42,.75),{lift:-.009,tilt:-.05,nod:.11,down:.82});
      add(reach,{dolly:.56,pan:.39,raise:.242,rollIn:.092,slide:.026,lift:.085,reach:.126,pitch:-.24,roll:.17,bow:.107,tilt:-.10,nod:-.23,
        look:-.075,smile:.74,glow:.56,blush:.64});
      add(pulse(1.76,2.32,2.54,3.12),{lift:.013,tilt:-.115,nod:.045,smile:.22});
      add(pulse(3.3,3.56,3.63,3.87),{blink:1});
    }else if(key==='hide'){
      add(pulse(.16,.85,3.46,4.62),{dolly:.32,raise:.172,lift:.162,reach:.109,slide:.006,pitch:.085,roll:.14,
        tilt:.13,bow:-.035,nod:.18,glance:.65,blush:1,shape:.55});
      add(pulse(.19,.5,.9,1.31),{blink:1});
      add(pulse(1.22,1.92,2.31,2.83),{slide:-.045,look:-.27,tilt:-.327,glance:-1.47,lift:-.031,lean:-.043});
      add(pulse(2.45,2.99,3.25,3.62),{look:.13,tilt:.047,slide:.007,smile:.53});
      add(pulse(3.6,4.0,4.08,4.75),{smile:.9,blink:.86});
      // Ease the grip over the other sleeve as the jacket comes up to her chin.
      const lifted=clamp(a.lift/.162);
      a.handZ+=ramp(0,.12,lifted)*(.005-.0028*ramp(.17,.33,lifted))*(1-ramp(.89,1,lifted));
    }else if(key==='cheer'){
      const h=pulse(.12,.95,2.51,3.35);
      const lift=pulse(.96,1.17,1.26,1.53)+pulse(1.58,1.88,2.08,2.45);
      const u=clamp(Math.min((t-.05)/.91,(3.45-t)/.99));
      reach(a,toFist,u);
      a.fist=ramp(.53,.98,u);
      add(h,{tilt:-.18,nod:-.09,glow:.57,lean:-.04,smile:.88,blush:.59,slide:.018,roll:-.046});
      add(lift,{tilt:.15,nod:.08,blink:.87,glow:.37,lean:.086,lift:.018,
        handX:-.022,handY:.086,handRoll:.23});
    }else if(key==='turn'){
      const turn=pulse(.3,1.77,2.8,4.24);
      add(turn,{spin:-1.71,yaw:.19,lean:.039,tilt:-.105,twist:.15});
      add(pulse(1.25,1.94,2.78,3.61),{pan:.172,dolly:.125,raise:.055});
      add(pulse(.05,.49,.74,1.23),{look:-.43,glance:.8,nod:.07});
      add(pulse(1.22,1.97,2.92,3.72),{look:.89,glance:-.82,nod:.04,smile:.49,blush:.36});
      add(pulse(.29,.68,1.01,1.47)+pulse(3.35,3.69,3.88,4.24),{stepR:1});
      add(pulse(.92,1.28,1.45,1.83)+pulse(2.74,3.01,3.25,3.67),{stepL:1});
      add(pulse(.64,1.28,1.6,2.34)-pulse(3.02,3.77,3.92,4.52),{wind:.37,roll:.056});
    }else if(key==='bow'){
      add(pulse(.05,.29,.33,.58),{bow:-.04,lift:.022,nod:-.055});
      add(pulse(.36,1.32,1.98,3.31),{bow:.385,nod:.246,drop:.029,pitch:-.073,lift:.009,reach:.024,down:.98,tilt:.015});
      add(pulse(.41,.98,2.32,2.91),{blink:1,smile:.51});
      add(pulse(2.35,3.02,3.19,3.59),{tilt:-.118,smile:.78,blush:.62});
    }else if(key==='orbit'){
      add(pulse(.06,.86,5.02,5.91),{glow:.98,reach:.077,lift:-.025,slide:.012,pitch:-.032,pan:.124,dolly:.09,raise:.045,
        roll:.178,down:.48,look:.092,tilt:.07,lean:.06});
      add(pulse(.54,1.65,4.18,5.35),{vinyl:1,tilt:-.17,nod:-.052,look:.21,glance:-.88,down:-.46,
        smile:.92,blush:.58,lean:-.027});
      add(pulse(1.38,2.12,3.75,4.49),{part:1});
      a.orbit+=rise(1.52,4.37)*2*PI;
      add(pulse(.62,.85,.9,1.05)+pulse(4.41,4.7,4.78,5.),{blink:1});
    }else if(key==='steps'){
      const w=pulse(0,.52,4.29,4.8),beatPhase=t*PI/1.2,side=sin(beatPhase),lift=sin(beatPhase*2);
      add(w,{lean:side*.104,tilt:sin(beatPhase-.42)*.204,yaw:side*.36,twist:sin(beatPhase+.54)*.19,
        shift:-.035*side,nod:lift*.085,roll:lift*.079,wind:-.132*side,drop:.022*Math.abs(lift),
        stepL:Math.max(0,side)*1.55,stepR:Math.max(0,-side)*1.55,smile:.89,
        glow:.55+.34*lift,blush:.67,look:-side*.213,lift:.022*lift});
      add(pulse(.72,1.03,1.19,1.38)+pulse(2.96,3.23,3.6,3.96),{blink:1});
    }else if(key==='hello'){
      add(pulse(0,.34,.4,.87),{nod:.137,tilt:.05,down:.64});
      const h=pulse(.45,1.19,3.14,3.94);
      const u=clamp(Math.min((t-.09)/1.24,(4.16-t)/1.19));
      const wave=sin((t-1.12)*2*PI/.91)*pulse(1.08,1.41,2.83,3.12);
      reach(a,toWave,u);
      add(h,{nod:-.062,look:.173,tilt:-.156,lean:.047,smile:.65,glow:.32,blush:.56});
      add(ramp(.32,1,u),{palm:-2.52,spread:.94});
      add(wave,{handRoll:.31,handX:-.041,handZ:.013,tilt:.055,open:.041});
      // The little finger folds first as the wave trails off.
      add(pulse(2.56,2.9,3.03,3.52),{curl:.22});
      add(pulse(.68,1.22,3.14,3.92),{pan:.085,dolly:.23,raise:.104});
      add(pulse(2.43,2.71,2.83,3.21),{blink:.98});
    }else if(key==='laugh'){
      add(pulse(.12,1.39,2.13,3.24),{tilt:.171,nod:-.088,lean:.075,smile:.44,blush:.51,lift:.026});
    }else if(key==='startled'){
      add(pulse(.23,1.21,2.08,3.18),{nod:.225,look:-.155,tilt:-.09,down:.74,lift:.037,roll:-.059});
    }else if(key==='shy'){
      const amount=pulse(.08,.94,11.08,11.96),bar=sin(t*PI/1.2);
      add(amount,{lean:.052*bar,tilt:.104*sin((t-.16)*PI/1.2),nod:.059*beat(t),yaw:.115*bar,
        roll:.061*bar,lift:.009*beat(t),glow:.21+.13*beat(t),twist:.10*bar});
    }
  }
  function sample(key,t){
    const a={...defaults};
    if(key==='concert'){
      const u=ramp(0,.7,t)-ramp(22.95,24,t);
      a.show=u;
      a.glow=.64*u;
      a.lean=.037*sin(t*PI/1.2)*u;
      a.nod=.035*sin((t-.06)*PI/.3)*u;
      a.twist=.072*sin(t*PI/1.2)*u;
      for(const [k,at,bars] of [['phones',0,2],['turn',4.8,2],['offer',9.6,1.5],['orbit',13.2,3],['bow',20.4,1.5]]){
        const f=(t-at)/(2.4*bars);
        if(f>=0&&f<1)cue(k,f*durations[k],a);
      }
    }else cue(key,t,a);
    return a;
  }
  // The Blender bind pose is a closed grip. Rotate each phalanx toward its
  // relaxed direction and attach its base to the preceding joint's tip.
  function handRig(fingers){
    const phalanges=fingers.map(([x,y,z,u,w,h])=>{
      const base=v(x,y,z),tip=v(u,w,h);
      return {base,tip,axis:tip.clone().sub(base).normalize()};
    });
    // The rest pose cradles a sleeve. Let the four fingertips close first,
    // then settle the thumb against the outside of the index finger.
    const close=[
      [0.71,1.96,2.84],[0.87,2.05,3.02],[1,2.19,3.09],[1.04,2.24,3.1]
    ].flatMap((angles,i)=>angles.map(theta=>v(cos(theta),.113-.025*i,-sin(theta)).normalize()));
    close.push(v(13,20,-12).normalize(),v(7,3,-17).normalize(),v(12,-16,-5).normalize());
    const clench=phalanges.map(({axis},i)=>new THREE.Quaternion().setFromUnitVectors(axis,close[i]));
    return function animate(a,joints){
      const hand=joints[15];
      if(!a.open&&!a.press&&!a.spread&&!a.fist){
        for(let k=0;k<15;k++)joints[17+k]=hand;
        return;
      }
      for(let i=0;i<5;i++){
        let start=phalanges[i*3].base;
        const amount=clamp(a.open+(i===0?a.press:0)-a.curl*(i===4 ? .27 : .34+.22*i));
        for(let k=0;k<3;k++){
          const idx=3*i+k,{base,tip,axis}=phalanges[idx];
          const dir=i===4?v(1,.65+.38*a.spread-.23*k,-.30-.19*k):
            v(1,.105-.04*k+(.178-.126*i)*a.spread,-.064-.132*k);
          const r=q().slerp(new THREE.Quaternion().setFromUnitVectors(axis,dir.normalize()),amount);
          if(a.fist){
            r.slerp(clench[idx],i===4?ramp(.16,1,a.fist):a.fist);
            // The thumb moves out to clear the curling fingertip on both paths.
            if(i===4&&k===0)r.premultiply(q(0,0,.31*sin(PI*a.fist)));
          }
          const joint=pose(base,start,r);
          joints[17+idx]=mul(hand,joint);
          start=map(joint,tip);
        }
      }
    };
  }
  const bones=32;
  function make(fingers=[]){
    const animateHand=handRig(fingers);
    const real=[],dual=[],joints=Array.from({length:fingers.length?bones:17},()=>rigid());
    for(let i=0;i<joints.length;i++){
      real.push(new THREE.Vector4(0,0,0,1));
      dual.push(new THREE.Vector4());
    }
    const left=arm(true),right=arm(false);
    const disc=v(-.0176,.983,.114);
    function poseFrame(a){
      const up=pivot(v(0,.774,0),q(a.bow,a.yaw,a.lean),v(a.shift,-a.drop,-a.bow*.136));
      const collar=v(0,1.151,-.017);
      const head=pivot(collar,q(a.nod,a.look,a.tilt));
      joints[1]=up;
      joints[2]=mul(up,head);
      joints[3]=mul(up,pivot(collar,q(a.nod*.22,a.look*.23,a.tilt*.19),v(-a.wind*.065,0,.024*Math.abs(a.look))));
      joints[4]=pivot(v(0,.221,0),q(-a.bow*.2,a.twist,.13*a.lean),v(a.shift*.64,-a.drop*.88,0));
      joints[5]=pivot(v(0,.17,0),q(-a.bow*.091,a.twist+a.wind,.09*a.lean),v(a.shift*.49,.085*Math.abs(a.wind),0));
      joints[6]=pivot(v(.006,0,.002),q(.102*a.stepL,.33*a.stepL,0),v(0,.026*a.stepL,-.038*a.stepL));
      joints[7]=pivot(v(-.08,0,.01),q(.087*a.stepR,-.38*a.stepR,0),v(0,.022*a.stepR,.04*a.stepR));
      const sleeve=pivot(v(-.025,.948,.128),q(a.pitch,0,a.roll),v(a.slide,a.lift,a.reach));
      joints[8]=mul(up,sleeve);
      const vinyl=pivot(disc,q(.29*a.part,-.44*a.part,a.orbit),
        v(.051*a.vinyl+.266*a.part,.224*a.vinyl+.019*a.part,-.041*a.vinyl+.178*a.part));
      joints[9]=mul(joints[8],vinyl);
      left.solve(up,sleeve,.11*a.vinyl,joints);
      const w=right.w;
      const target=map(sleeve,w).lerp(w,a.release).add(v(a.handX,a.handY,a.handZ));
      const rot=sleeve.r.clone().slerp(q(),a.release).multiply(q(a.handPitch,a.handYaw,a.handRoll)).multiply(q(a.palm));
      // An interrupted gesture draws the hand forward before it returns to
      // the sleeve. Keep guiding the wrist while it is still clear of the cuff.
      const freedom=Math.max(a.release,ramp(.022,.064,a.handZ)*ramp(0,.032,a.handY));
      right.solve(up,pose(w,target,rot),a.elbow,joints,a.palm*.40+.56*a.fist,freedom);
      joints[16]=mul(up,rigid(q(),v(0,0,-.018*Math.min(1,a.reach*8))));
      if(fingers.length)animateHand(a,joints);
      for(let i=0;i<joints.length;i++){
        const {r,t}=joints[i];
        real[i].set(r.x,r.y,r.z,r.w);
        const d=new THREE.Quaternion(t.x*.5,t.y*.5,t.z*.5,0).multiply(r);
        dual[i].set(d.x,d.y,d.z,d.w);
      }
    }
    return {real,dual,poseFrame,joints};
  }
  return {groups,durations,binding,sample,make};
})();
