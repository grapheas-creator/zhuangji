/* 两条音轨随距离收束。判定坐标只读音频时钟，缩放窗口也不改变落点。 */
window.WCBeatField=(canvas,page,game,speed,calm)=>{
  'use strict';
  const c=canvas.getContext('2d');
  const travel=page.mode.travel/speed;
  const colors=['#ff72a0','#4fe6eb'],light=['#ffdac9','#bcffef'];
  const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
  let W,H,unit,line,road,plate;
  const sparks=[],flash=[-20,-20];
  const x=(pos,y)=>W*(.5+pos*(.36+.56*y/line));
  const y=f=>line*(.48*f+.52*f*f);
  function poly(pts,fill,stroke,width=1){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function stroke(x1,y1,x2,y2,color,width=1){
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function facet(cx,cy,w,h,fill,edge,z=1){
    const a=cx-w/2,b=cx+w/2,u=cy-h/2,v=cy+h/2;
    poly([a,cy,a+h*.47,u,b-h*.47,u,b,cy,b-h*.5,v,a+h*.5,v],fill,edge,z);
  }
  function fade(y1,y2,...stops){
    const g=c.createLinearGradient(0,y1,0,y2);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function resize(){
    const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2.25);
    W=rect.width;H=rect.height;
    canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
    c.setTransform(ratio,0,0,ratio,0,0);
    unit=Math.min(H/475,W/368);line=H-Math.min(H*.19,84*unit);
    road=fade(0,line,'#37295230','#251f41de','#171a39fa');
    plate=fade(line,H,'#322947','#141729');
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);resize();
  function track(t,now,held){
    c.fillStyle=plate;c.fillRect(0,line,W,H-line);
    const l=x(-.5,line),r=x(.5,line),m=W/2;
    poly([x(-.5,0),0,x(.5,0),0,r,line,l,line],road);
    const first=Math.floor(t/WCBeat.beat);
    for(let beat=first;beat<first+Math.ceil(travel/WCBeat.beat)+1;beat++){
      const f=1-(beat*WCBeat.beat-t)/travel;
      if(f<0||f>1)continue;
      const low=y(f);
      stroke(x(-.5,low),low,x(.5,low),low,beat%4?'#eecbff30':'#ffe8d56b',unit*(beat%4?1:1.8));
    }
    for(let h=0;h<2;h++){
      const s=h?1:-1,color=colors[h], edge=x(s*.5,line),top=x(s*.5,0);
      const power=held[h]?1:clamp(1-(now-flash[h])/.27);
      poly([top,0,top+s*12*unit,0,edge+s*20*unit,line,edge,line],
        fade(0,line,color+'00',color+'12',color+'66'));
      poly([top,0,m,0,m,line,edge,line],
        fade(0,line,color+'00',color+'0b',color+'21'));
      const ink=fade(0,line,color+'21',color+'a0',light[h]);
      stroke(top,0,edge,line,ink,2*unit);
      stroke(top+s*5*unit,0,edge+s*8*unit,line,ink,.65*unit);
      for(let i=0;i<13;i++){
        const yy=y(((i+t*.6)%13+13)%13/13);
        const p=x(s*.5,yy)+s*13*unit;
        c.fillStyle=light[h]+'88';c.fillRect(p,yy,1.5*unit,6*unit);
      }
      if(power){
        c.save();c.globalAlpha=power*.55;
        poly([x(s*.5,line*.45),line*.45,m,line*.45,m,line,edge,line],
          fade(line*.45,line,color+'00',color+'66',light[h]));c.restore();
      }
      const cx=x(s*.25,line), w=W*.423;
      c.save();c.translate(0,held[h]?2*unit:0);
      facet(cx,line+5*unit,w,27*unit,'#261c38',color,1.8*unit);
      facet(cx,line+4*unit,w-9*unit,19*unit,power>.5?color:color+'26',color+'90',unit);
      stroke(cx-w*.39,line,cx+w*.39,line,light[h],2*unit);
      poly([cx,line-9*unit,cx+10*unit,line,cx,line+10*unit,cx-10*unit,line],color,'#fffdf7',1.7*unit);
      c.restore();
    }
    stroke(m,0,m,line,'#ffffff44',1.2*unit);
    stroke(l-8*unit,line,r+8*unit,line,'#fff8e5',1.7*unit);
  }
  function note(n,t){
    if(n.state==='done')return;
    const h=n.hand, side=h?.25:-.25, color=colors[h];
    const f=Math.min(1.04,1-(n.at-t)/travel);
    if(f<0)return;
    const low=n.state==='held'?line:y(f),cx=x(side,low);
    const scale=.47+.53*f, w=W*.36*scale, z=unit*scale;
    c.save();c.globalAlpha=clamp(f*7);
    if(n.hold){
      const tail=y(clamp(1-(n.end-t)/travel));
      const beam=n.state==='held'?'#fffbd9':color;
      poly([x(side-.116,tail),tail,x(side+.116,tail),tail,x(side+.116,low),low,x(side-.116,low),low],
        fade(tail,Math.max(low,tail+.1),beam+'40',color+'92',beam+'ca'),light[h],z*1.7);
      for(const k of [-.068,.068])stroke(x(side+k,tail),tail,x(side+k,low),low,'#fff8dcca',1.3*z);
      if(tail>1)facet(x(side,tail),tail,(x(.2,tail)-W*.5)*1.5,11*z,light[h],color,1.7*z);
    }
    if(n.both&&!h){
      stroke(cx,low,W-cx,low,'#ffcf67',6*z);
      stroke(cx,low,W-cx,low,'#fff7c7',2*z);
      poly([W*.5,low-7*z,W*.5+7*z,low,W*.5,low+7*z,W*.5-7*z,low],'#ffcf61','#fff5d2',z);
    }
    const accent=n.both?'#ffce5e':color;
    facet(cx,low+4*z,w,22*z,'#0e1124a0');
    facet(cx,low+2*z,w,22*z,accent,accent,3*z);
    facet(cx,low,w,20*z,fade(low-10*z,low+10*z,'#fffdfa',light[h],color),'#fff7ec',2*z);
    stroke(cx-w*.39,low-4*z,cx+w*.39,low-4*z,'#fff',2*z);
    const core=n.both?'#d37941':h?'#188597':'#d4467b';
    if(n.hold){
      for(const d of [-5,2]){
        const yy=low+d*z;
        poly([cx-9*z,yy+2*z,cx,yy-4*z,cx+9*z,yy+2*z,cx+9*z,yy+5*z,cx,yy-z,cx-9*z,yy+5*z],core);
      }
    }else{
      for(let i=-1;i<=1;i++){
        const xx=cx+i*9*z,yy=low+(i===0?-3:0)*z;
        c.beginPath();c.arc(xx,yy,(i?1.7:2.7)*z,0,tau);c.fillStyle=core;c.fill();
      }
    }
    c.restore();
  }
  function hit(hand,grade){
    if(grade==='miss'||grade==='empty')return;
    flash[hand]=performance.now()/1000;
    if(!calm)sparks.push({hand,grade,born:flash[hand]});
  }
  function draw(t,held){
    if(!W||!H)return;
    const now=performance.now()/1000;
    c.clearRect(0,0,W,H);track(t,now,held);
    let end=game.first;
    while(end<game.notes.length&&game.notes[end].at<=t+travel)end++;
    for(let i=end-1;i>=game.first;i--)note(game.notes[i],t);
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i],life=(now-s.born)/.4;
      if(life>=1){sparks.splice(i,1);continue;}
      c.save();c.translate(x(s.hand?.25:-.25,line),line);
      c.globalAlpha=1-life;
      const tone=s.grade==='perfect'?'#ffe596':light[s.hand];
      c.strokeStyle=tone;c.lineWidth=unit*2.5;
      c.beginPath();c.ellipse(0,0,W*(.08+.19*life),unit*(9+23*life),0,0,tau);c.stroke();
      for(let k=0;k<10;k++){
        const xx=Math.cos(k*2.4)*W*.19*life,yy=(-52-(k%4)*40)*life*unit+60*life*life*unit;
        const a=unit*(k%3?3:6)*(1-.5*life);
        poly([xx-a,yy,xx,yy-a*1.6,xx+a,yy,xx,yy+a*1.6],k%2?tone:colors[s.hand]);
      }
      c.restore();
    }
  }
  return {draw,hit,close:()=>observer.disconnect()};
};
