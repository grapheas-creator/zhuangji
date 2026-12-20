// 留在封套上的星纹、实体唱片的唱片标和表演时的星轨彼此独立。
window.WCNocturneStage=(()=>{
  'use strict';
  const tau=Math.PI*2;
  function make(root,sleeve){
    const stamp=new THREE.Group(),disk=new THREE.Group();
    const normal=new THREE.Vector3(.059,.166,.984).normalize();
    stamp.position.set(-.0179,.983,.1139).addScaledVector(normal,.0048);
    stamp.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    disk.add(stamp);
    sleeve.add(disk);
    const flat=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
    function ring(parent,r,w,color){
      const m=new THREE.Mesh(new THREE.RingGeometry(r-w,r,80),flat(color));
      parent.add(m);
      return m;
    }
    ring(stamp,.024,.023,0xbb6783);
    ring(stamp,.023,.0017,0xffdb9b).position.z=.0003;
    ring(stamp,.009,.004,0x642449).position.z=.0004;
    ring(stamp,.003,.002,0xf1c789).position.z=.00045;
    const speck=new THREE.Shape();
    for(let i=0;i<8;i++){
      const r=i%2===0 ? .0052 : .0014;
      speck[i?'lineTo':'moveTo'](r*Math.cos(i*tau/8),r*Math.sin(i*tau/8)*1.22);
    }
    const jewel=new THREE.Mesh(new THREE.ShapeGeometry(speck),flat(0xffedbc));
    jewel.position.set(.004,.015,.0004);stamp.add(jewel);

    const aura=new THREE.Group();
    root.add(aura);
    const rim=ring(aura,.331,.003,0xffc989);
    rim.rotation.x=-Math.PI/2;rim.position.y=.003;
    const path=ring(aura,.319,.0016,0x96385a);
    path.rotation.x=-Math.PI/2;path.position.y=.003;
    // A single draw call for all the orbiting four-point lights.
    const count=54,geo=new THREE.BufferGeometry(),xyz=new Float32Array(count*3);
    const intensities=new Float32Array(count);
    const pos=new THREE.BufferAttribute(xyz,3),power=new THREE.BufferAttribute(intensities,1);
    geo.setAttribute('position',pos);geo.setAttribute('power',power);
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{density:{value:Math.min(2,window.devicePixelRatio||1)}},
      vertexShader:`attribute float power;
        uniform float density;
        varying float alpha;
        void main(){
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=max(1.,(2.7+13.2*power)*density);
          alpha=clamp(power*1.32,0.,1.);
        }`,
      fragmentShader:`varying float alpha;
        void main(){
          vec2 d=abs((gl_PointCoord-.5)*2.);
          float s=sqrt(d.x*1.18)+sqrt(d.y*.91);
          float star=1.-smoothstep(.77,1.,s);
          float halo=1.-smoothstep(.1,.94,length(d));
          gl_FragColor=vec4(mix(vec3(1.,.58,.46),vec3(1.,.945,.733),star),(star+.3*halo)*alpha);
        }`
    });
    const spark=new THREE.Points(geo,material);
    spark.frustumCulled=false;root.add(spark);
    const focus=new THREE.Vector3();
    function update(a,t,transform){
      disk.position.copy(transform.t);disk.quaternion.copy(transform.r);
      disk.visible=a.vinyl>.44;
      spark.visible=a.glow>0;
      if(!spark.visible)return;
      focus.copy(stamp.position).applyQuaternion(transform.r).add(transform.t);
      focus.applyQuaternion(sleeve.quaternion).add(sleeve.position);
      for(let i=0;i<count;i++){
        const j=3*i,phase=i*2.39996;
        const ring=i<18;
        const angle=phase+t*(ring?2.29:.79);
        const r=ring ? .10+.023*Math.sin(phase*3):.31+.076*Math.sin(phase);
        const intensity=ring?a.part:a.glow;
        if(ring){
          xyz[j]=focus.x+Math.sin(angle)*r;
          xyz[j+1]=focus.y+Math.cos(angle)*r*.52+Math.sin(angle)*.034;
          xyz[j+2]=focus.z+Math.cos(angle)*.10;
        }else{
          const y=(i*.42966+t*.128)%1;
          xyz[j]=Math.sin(angle)*r;
          xyz[j+1]=.012+y*1.47;
          xyz[j+2]=Math.cos(angle)*r;
        }
        intensities[i]=Math.min(1,intensity)*(.58+.42*Math.sin(phase*2+t*5.236));
      }
      pos.needsUpdate=power.needsUpdate=true;
    }
    return {update};
  }
  return {make};
})();
