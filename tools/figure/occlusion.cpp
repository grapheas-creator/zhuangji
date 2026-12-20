// Bake the soft contact of overlapping fabrics into one byte per vertex.
// Linux: c++ -O3 -fopenmp occlusion.cpp -lembree4 -o occlusion
#include <embree4/rtcore.h>
#include <cstdint>
#include <algorithm>
#include <vector>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <array>
using namespace std;
struct V {float x,y,z;};
using Tri=array<unsigned,3>;
V operator*(V a,float s){return {a.x*s,a.y*s,a.z*s};}
V operator+(V a,V b){return {a.x+b.x,a.y+b.y,a.z+b.z};}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-b.y*a.z,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V a){return a*(1.f/sqrt(max(1e-12f,dot(a,a))));}
int main(int argc,char**argv){
 int n=argc>1?atoi(argv[1]):48;
 RTCDevice device=rtcNewDevice("threads=2");
 RTCScene scene=rtcNewScene(device);
 RTCGeometry geo=rtcNewGeometry(device,RTC_GEOMETRY_TYPE_TRIANGLE);
 unsigned vn=0,tn=0;
 if(fread(&vn,4,1,stdin)<1||fread(&tn,4,1,stdin)<1)return 2;
 V *p=(V*)rtcSetNewGeometryBuffer(geo,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,sizeof(V),vn);
 Tri *faces=(Tri*)rtcSetNewGeometryBuffer(geo,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,sizeof(Tri),tn);
 vector<V> normal(vn);vector<float> raw(vn),soft(vn);
 vector<unsigned char> out(vn);
 if(fread(p,sizeof(V),vn,stdin)!=vn||fread(normal.data(),sizeof(V),vn,stdin)!=vn||fread(faces,sizeof(Tri),tn,stdin)!=tn)return 3;
 rtcCommitGeometry(geo);rtcAttachGeometry(scene,geo);rtcCommitScene(scene);
 #pragma omp parallel for schedule(dynamic,512)
 for(int i=0;i<(int)vn;i++){
  const V a=unit(normal[i]),b=unit(cross(a,abs(a.y)<.85f?V{0,1,0}:V{0,0,1})),c=cross(a,b);
  const float phase=fmod(6.2831853f*float((i*334279117u)>>8)/16777216.f,6.2831853f);
  auto shade=[&](float sign){
   float sum=0;
   V s=p[i]+a*(.00057f*sign);
   for(int j=0;j<n;j++){
    float t=(j+.5f)/n,r=sqrt(t),phi=2.39996323f*j+phase;
    V d=(a*(sqrt(1-t)*sign)+b*(cos(phi)*r)+c*(sin(phi)*r));
    const float limit=.015f+.157f*pow(fmod(j*.6863846f+1.28f*phase,1.f),1.97f);
    RTCRay ray={s.x,s.y,s.z,.00062f,d.x,d.y,d.z,0,limit,~0u,0u,0u};
    rtcOccluded1(scene,&ray);
    if(ray.tfar<0)sum+=1;
   }
   return sum/n;
  };
  raw[i]=shade(1);
  if(raw[i]>.43f) raw[i]=min(raw[i],shade(-1)+.14f);
 }
 vector<int> count(vn);
 for(unsigned j=0;j<tn;j++)for(auto i:faces[j])count[i]+=2;
 for(int k=0;k<2;k++){
  fill(soft.begin(),soft.end(),0);
  for(unsigned j=0;j<tn;j++){
   const auto [a,b,c]=faces[j];
   soft[a]+=raw[b]+raw[c];soft[b]+=raw[a]+raw[c];soft[c]+=raw[b]+raw[a];
  }
  for(unsigned i=0;i<vn;i++)raw[i]=raw[i]*.42f+.58f*soft[i]/max(1,count[i]);
 }
 for(unsigned i=0;i<vn;i++)out[i]=uint8_t(min(255.f,max(0.f,round(255.f*raw[i]))));
 fwrite(out.data(),1,vn,stdout);
 rtcReleaseGeometry(geo);rtcReleaseScene(scene);rtcReleaseDevice(device);
}
