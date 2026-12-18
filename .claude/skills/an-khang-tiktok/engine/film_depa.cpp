// An Khang driving school: đề-pa & ghép ngang, background plate for the 48 s TikTok video.
// Rendered in C++ on the Stage/Film rasteriser from petergpt/cpp-3d-styles (MIT, see LICENSE-cpp-3d-styles),
// combining style #271/#612 (tilt-shift miniature: tilted focal plane, contact shadows, hard sun)
// and style #253 (lofted car body from one continuous section, paint that reflects a sky vault).
// Units: millimetres, +Y up, the car drives toward -Z. One frame = 1/30 s, same timeline as World3D.tsx.
//   usage: render <width> <height> <first frame> <count>   → raw RGB24 frames on stdout
#include "theatre.hpp"
#include <string>

// ---------------- timeline (must match MeoDePaGhepNgang.tsx) ----------------
constexpr int SEG[6]={156,426,461,141,191,160};
constexpr int TR=20;
int START[6];
constexpr float MM=1000;

// ---------------- helpers ----------------
inline float easeIO(float x){x=sat(x);return x<.5f?4*x*x*x:1-powf(-2*x+2,3)/2;}
inline float clampf(float x,float a,float b){return x<a?a:(x>b?b:x);}
inline float ramp(float t,float a,float b,float v0,float v1){return mix(v0,v1,sat((t-a)/(b-a)));}
inline float easeOutCubic(float x){x=sat(x);return 1-powf(1-x,3);}
inline float easeInQuad(float x){x=sat(x);return x*x;}
uint32_t mulberry(uint32_t &s){s+=0x6d2b79f5;uint32_t t=s;t=(t^(t>>15))*(1|t);t=(t+((t^(t>>7))*(61|t)))^t;return t^(t>>14);}
float rnd(uint32_t &s){return mulberry(s)/4294967296.f;}

// ---------------- zone B: slope ----------------
constexpr float BX=40;
inline float hB(float u){return u<10?0:u<26?(u-10)/16*3.4f:u<36?3.4f:u<52?3.4f*(1-(u-36)/16):0;}
struct CarPose{float x,y,z,yaw,pitch,travel;};
CarPose carB(float lf){
  float climb=mix(2.f,17.5f,easeOutCubic((lf-12)/58));
  float go=13.5f*easeInQuad((lf-212)/50);
  float u=climb+go;
  return {BX,hB(u),-u,0,atanf((hB(u+2.2f)-hB(u-2.2f))/4.4f),u};
}
// ---------------- zone C: parallel parking (poses from the 2D diagram, 0.02 m per px) ----------------
constexpr float CX=-40;
struct P2{float f,x,y,a;};
const P2 POSES[6]={{0,300,760,0},{50,300,205,0},{70,300,205,0},{120,380,330,-38},{150,430,400,-38},{200,488,440,0}};
CarPose carC(float lf){
  P2 p=POSES[5],q=POSES[5];float k=0;
  if(lf<=0){p=q=POSES[0];}
  else for(int i=1;i<6;i++)if(lf<=POSES[i].f){p=POSES[i-1];q=POSES[i];k=easeIO((lf-p.f)/(q.f-p.f));break;}
  float x=CX+(mix(p.x,q.x,k)-300)*.02f,z=(mix(p.y,q.y,k)-440)*.02f;
  // travel along the path (for wheel spin) ~ cumulative arc; approximate by frame for this zone
  float tr=0;for(int i=1;i<6;i++){float a=POSES[i-1].f,b=POSES[i].f;float seg=hypotf(POSES[i].x-POSES[i-1].x,POSES[i].y-POSES[i-1].y)*.02f;
    float s=i>=3?-1.f:1.f;tr+=s*seg*easeIO((clampf(lf,a,b)-a)/(b-a));}
  return {x,0,z,-mix(p.a,q.a,k)*pi/180,0,tr};
}
inline float carAz(float f){return -f*.17f;}

// ---------------- camera ----------------
struct Pose{V p,t;float off,tilt,blur;};
Pose poseA(float f){float z=carAz(f);return {{3.6f-f*.006f,3.4f,z+12.5f},{1.6f,.9f,z-4},-300,.35f,.00025f};}
Pose poseB(float lf){
  float zc=-clampf(carB(lf).travel,12,26);
  return {{BX+26,7.5f+hB(-zc)*.6f,zc+3},{BX,1.6f+hB(-zc)*.6f,zc-2},230,.55f,.00035f};
}
Pose poseC(float lf){float d=lf*.004f;return {{CX+3+d,24,15-d},{CX+1.4f,0,.4f},230,.9f,.0006f};}
Pose poseD(float lf){float a=.9f+lf*.0035f;return {{6+sinf(a)*58,30,-14+cosf(a)*58},{0,0,-14},0,.8f,.0005f};}
Pose blend(Pose A,Pose B,float k){
  Pose r{mix(A.p,B.p,k),mix(A.t,B.t,k),mix(A.off,B.off,k),mix(A.tilt,B.tilt,k),mix(A.blur,B.blur,k)};
  r.p.y+=sinf(pi*k)*14;return r;
}
constexpr int FLY=34;
Pose cameraAt(float f){
  auto zone=[&](int i,float g){
    if(i==0)return poseA(g);if(i==1)return poseB(g-START[1]);if(i==2)return poseC(g-START[2]);return poseD(g-START[3]);
  };
  for(int i=1;i<4;i++){
    float b=START[i]-6;
    if(f<b)return zone(i-1,f);
    if(f<b+FLY)return blend(zone(i-1,f),zone(i,f),easeIO((f-b)/FLY));
  }
  return zone(3,f);
}

// ---------------- palette (lit stock at middle exposure, 0..255) ----------------
const V GRASS1=rgb(0x7fa955),GRASS2=rgb(0x8db560),DIRT=rgb(0xa38f6a),ASPH=rgb(0x55585e),PAINTW=rgb(0xf2f0e6),PAINTY=rgb(0xf0bd2c);
const V YEL=rgb(0xf7b51f),GLASSC=rgb(0x1a2430),TYREC=rgb(0x1d1f23),RIM=rgb(0xc9ced6),SIGNB=rgb(0x1d4ed8),CONC=rgb(0xc9bda6);
const V LEAVES[4]={rgb(0x4d8a3c),rgb(0x3f7a38),rgb(0x6a9d43),rgb(0x5b8f3a)};
const V TRUNK=rgb(0x6e4c31),WALLC=rgb(0xefe2cc),ROOF=rgb(0xc0583a),HILL=rgb(0x7f9aa6);

// ---------------- sign bitmap ----------------
int SW=0,SH=0;vector<uint8_t> SIGNPX;
void loadSign(const char* path){
  FILE* f=fopen(path,"rb");if(!f)return;
  char m[3]={};int mx;if(fscanf(f,"%2s %d %d %d",m,&SW,&SH,&mx)!=4){fclose(f);return;}
  fgetc(f);SIGNPX.resize(SW*SH);if(fread(SIGNPX.data(),1,SW*SH,f)!=size_t(SW*SH))SIGNPX.clear();fclose(f);
}
float signAt(float u,float v){
  if(SIGNPX.empty())return 0;
  int x=clamp(int(u*(SW-1)),0,SW-1),y=clamp(int(v*(SH-1)),0,SH-1);return SIGNPX[y*SW+x]/255.f;
}

// ---------------- geometry builders ----------------
// tessellated horizontal patch (keeps triangles small so near ones survive the camera clip)
void patch(Film&s,float x0,float x1,float z0,float z1,float y,int nx,int nz,V c,Material m){
  s.grid(nx,nz,m,[&](float u,float v){V p(mix(x0,x1,u)*MM,y,mix(z0,z1,v)*MM);return Point(p,c,p.x,p.z);});
}
void pole(Film&s,V a,V b,float r,V c,Material m=METAL){s.pipe(a,b,r,r,c,m,8);}

void ground(Film&s,V focus){
  // fine grid around the camera target, coarse grid everywhere
  float cx=roundf(focus.x/MM/4)*4,cz=roundf(focus.z/MM/4)*4;
  patch(s,cx-90,cx+90,cz-90,cz+90,-12,90,90,GRASS1,GRASS);
  patch(s,-420,420,-520,320,-40,84,84,GRASS1,GRASS);
}

void mainRoad(Film&s){
  patch(s,-4.5f,4.5f,60,-220,8,4,140,ASPH,ROAD);
  for(int sd:{-1,1}){
    patch(s,sd*4.25f-.09f,sd*4.25f+.09f,60,-220,14,1,140,PAINTY,LINE);
    // kerb + verge
    float a=sd*4.5f,b=sd*6.1f;
    patch(s,min(a,b),max(a,b),60,-220,130,2,140,CONC,ARCH);
    s.grid(1,140,ARCH,CONC,200,1000,[&](float u,float v){return V(a*MM,mix(8.f,130.f,u),mix(60.f,-220.f,v)*MM);});
    patch(s,min(b,sd*7.4f),max(b,sd*7.4f),60,-220,-4,2,140,DIRT,GRASS);
  }
  for(int i=0;i<56;i++){float z=60-i*5.f;patch(s,-.08f,.08f,z,z-2.4f,14,1,2,PAINTW,LINE);}
}

void slopeCourse(Film&s){
  // top surface follows hB(u); side walls drop to the ground
  const float x0=BX-2.5f,x1=BX+2.5f;int N=144;
  s.grid(6,N,ROAD,[&](float a,float b){float u=mix(-8.f,64.f,b);return Point(V(mix(x0,x1,a)*MM,hB(u)*MM+20,-u*MM),ASPH,mix(x0,x1,a)*MM,-u*MM);});
  for(float xw:{x0,x1})s.grid(2,N,ARCH,[&](float a,float b){float u=mix(-8.f,64.f,b);float y=mix(-20.f,hB(u)*MM+20,a);return Point(V(xw*MM,y,-u*MM),CONC,u*MM,y);});
  // stop line, edge lines (draped on the slope)
  auto drape=[&](float xa,float xb,float ua,float ub,int n,V c){
    s.grid(2,n,LINE,[&](float a,float b){float u=mix(ua,ub,b);return Point(V(mix(xa,xb,a)*MM,hB(u)*MM+32,-u*MM),c,0,0);});
  };
  drape(x0+.15f,x1-.15f,19.75f,20.25f,3,PAINTW);
  drape(x0+.12f,x0+.26f,-6,62,120,PAINTY);drape(x1-.26f,x1-.12f,-6,62,120,PAINTY);
  // stop sign post with red/white board
  float yl=hB(20)*MM;
  pole(s,V((x1+.7f)*MM,yl,-20*MM),V((x1+.7f)*MM,yl+2600,-20*MM),45,rgb(0x9aa0a8));
  s.box(V((x1+.7f)*MM,yl+2750,-20*MM),V(60,700,1500),rgb(0xd8262b),MATTE);
  s.box(V((x1+.7f)*MM+35,yl+2750,-20*MM),V(10,420,1200),PAINTW,MATTE);
  // retaining rail along the outer edge
  for(int i=0;i<=24;i++){float u=-6+i*3.f;pole(s,V((x1+.35f)*MM,hB(u)*MM,-u*MM),V((x1+.35f)*MM,hB(u)*MM+700,-u*MM),35,rgb(0xd9dde2));}
  s.grid(1,N,METAL,[&](float a,float b){float u=mix(-6.f,66.f,b);return Point(V((x1+.35f)*MM,hB(u)*MM+mix(520.f,700.f,a),-u*MM),rgb(0xd9dde2),0,0);});
}

void parkingCourse(Film&s){
  patch(s,CX-2.5f,CX+2.5f,11,-13,10,4,24,ASPH,ROAD);
  patch(s,CX+2.5f,CX+5.1f,-3,3,10,3,6,rgb(0x5e6168),ROAD);
  patch(s,CX+5.03f,CX+5.17f,-3.07f,3.07f,18,1,6,PAINTY,LINE);
  patch(s,CX+2.5f,CX+5.17f,-3.07f,-2.93f,18,3,1,PAINTY,LINE);
  patch(s,CX+2.5f,CX+5.17f,2.93f,3.07f,18,3,1,PAINTY,LINE);
  patch(s,CX-2.46f,CX-2.34f,11,-13,18,1,24,PAINTW,LINE);
  for(int i=0;i<8;i++){float z=10-i*3.f;patch(s,CX+2.34f,CX+2.46f,z,z-1.4f,18,1,2,PAINTW,LINE);}
  // corner marker pole
  pole(s,V((CX+2.6f)*MM,0,-4.2f*MM),V((CX+2.6f)*MM,1800,-4.2f*MM),45,PAINTW);
  s.egg(V((CX+2.6f)*MM,1900,-4.2f*MM),V(200,200,200),rgb(0xe11d2e),MATTE,12,8);
}

bool inZone(float x,float z){
  return fabsf(x)<7.6f||(x>BX-9&&x<BX+34&&z>-50&&z<14)||(x>CX-9&&x<CX+9&&z>-16&&z<14);
}
struct Tree{float x,z,s;int kind;V c;};
vector<Tree> TREES;
void plantTrees(){
  uint32_t r=7;
  for(float z=20;z>-220;z-=5.5f)for(int sd:{-1,1}){
    float x=sd*(8.5f+rnd(r)*5);
    if(rnd(r)<.8f&&!inZone(x,z))TREES.push_back({x,z+rnd(r)*3,.8f+rnd(r)*.7f,rnd(r)<.55f?0:1,LEAVES[int(rnd(r)*4)&3]});
  }
  for(int i=0;i<300;i++){
    float x=-110+rnd(r)*220,z=40-rnd(r)*260;
    if(!inZone(x,z))TREES.push_back({x,z,.8f+rnd(r)*1.1f,rnd(r)<.5f?0:1,LEAVES[int(rnd(r)*4)&3]});
  }
}
void trees(Film&s,V eye){
  int id=0;
  for(auto&t:TREES){
    id++;
    V p(t.x*MM,0,t.z*MM);
    float d=len(p-eye)/MM;bool near=d<45;
    float sc=t.s*MM;V c=t.c*(.9f+.2f*noise(id,3));
    pole(s,p,p+Y*1.5f*sc,.17f*sc,TRUNK,BARK);
    if(t.kind==0){
      for(int k=0;k<3;k++){
        float b=(1.3f+k*.95f)*sc,r=(1.55f-.38f*k)*sc,h=(1.9f-.25f*k)*sc;
        s.lathe(p+Y*b,{V(r,0,0),V(r*.55f,h*.55f,0),V(1,h,0)},c*(1+.06f*k),LEAF,near?10:7,.06f*r,5);
      }
    }else{
      int n=near?3:2;
      for(int k=0;k<n;k++){
        V o=V(randpm(id,k,1)*.45f,0.f,randpm(id,k,2)*.45f)*sc;
        float r=(1.05f+.35f*noise(id,k))*sc;
        s.egg(p+Y*(2.3f+.5f*k)*sc+o,V(r,r*.92f,r),c*(.95f+.1f*k),LEAF,near?12:8,near?8:6);
      }
    }
  }
}
void houses(Film&s){
  for(int i=0;i<4;i++){
    float z=-30-33.f*i,x=17+(i%2)*2;
    Local h(s,pose(V(x*MM,0,z*MM),-pi/2));
    s.box(V(0,1600,0),V(5000,3200,6000),WALLC,ARCH);
    s.lathe(V(0,3200,0),{V(4300,0,0),V(1,1700,0)},ROOF,MATTE,4,0,12,1);
    for(int k=-1;k<=1;k++)s.box(V(k*1500.f,1500,3010),V(900,1100,40),GLASSC,GLASS);
    s.box(V(0,1100,3010),V(1000,2200,40),rgb(0x7a5236),MATTE);
  }
}
void hills(Film&s){
  uint32_t r=91;
  for(int i=0;i<10;i++){
    float x=-220+i*48+rnd(r)*20,z=-360-rnd(r)*60,h=26+rnd(r)*24;
    s.lathe(V(x*MM,-500,z*MM),{V(h*1.2f*MM,0,0),V(h*.7f*MM,h*.45f*MM,0),V(1,h*.8f*MM,0)},HILL*(.9f+.2f*noise(i,7)),MATTE,9,1500,4);
  }
}

// ---------------- the learner car (lofted body, style #253) ----------------
inline float cabOf(float z){return S(-1.05f,-.45f,z)*S(1.6f,1.0f,z);}
inline float hipOf(float z){return .80f-.12f*S(1.4f,2.25f,-z)-.03f*S(1.6f,2.25f,z);}
V bodyPoint(float z,float r){
  float cab=cabOf(z),hh=hipOf(z),R=hh+.58f*cab+.015f*(1-cab);
  float B=.9f*(1-.05f*S(1.7f,2.25f,fabsf(z))),G=.70f*B;
  V k[8]={V(0,R),V(.45f*G,R-.012f),V(G,R-.06f*cab-.004f),V(mix(G,B,.65f),hh+.02f),V(B,hh-.06f),V(B*1.01f,.52f),V(.98f*B,.33f),V(.9f*B,.27f)};
  float a=fabsf(r)*7;int i=clamp(int(a),0,6);float f=a-i;
  V q=spline(k[max(i-1,0)],k[i],k[i+1],k[min(i+2,7)],f);
  float e=sqrtf(pos(1-powf(fabsf(z)/2.27f,10)));
  V c(0,.5f,0);q=c+(q-c)*V(e,mix(.35f,1.f,e),1);
  return V((r<0?-1:1)*q.x,q.y,z);
}
void car(Film&s,CarPose cp,float t){
  Local L(s,pose(V(cp.x*MM,cp.y*MM,cp.z*MM),cp.yaw,cp.pitch));
  s.grid(80,96,PAINT,[&](float u,float v){
    float z=mix(-2.27f,2.27f,v),r=2*u-1;V p=bodyPoint(z,r)*MM;return Point(p,YEL,r,z);
  });
  // underbody tray and bumpers
  s.box(V(0,300,0),V(1700,220,4300),rgb(0x22252b),UNDER);
  for(float e:{-1.f,1.f})s.box(V(0,430,e*2190),V(1640,200,140),rgb(0x2a2d33),UNDER);
  // lamps
  for(float sx:{-1.f,1.f}){
    s.egg(V(sx*580,610,-2190),V(170,55,30),rgb(0xfff6dc),LAMP,12,6);
    s.egg(V(sx*620,660,2200),V(170,48,30),rgb(0xc8261f),LAMP,12,6);
  }
  // mirrors
  for(float sx:{-1.f,1.f})s.egg(V(sx*930,1000,-760),V(70,55,95),YEL,PAINT,10,6);
  // wheels: tyre torus, rim disc, five spokes turning with travel
  float spin=-cp.travel/.34f;
  for(float sx:{-1.f,1.f})for(float sz:{-1.45f,1.45f}){
    V c(sx*840,340,sz*MM);
    s.grid(36,8,TYRE,[&](float u,float v){float a=tau*u,b=tau*v;float R=255+70*cosf(b);
      return Point(c+V(sx*95*sinf(b),R*sinf(a),R*cosf(a)),TYREC,u,v);},true,true);
    s.grid(24,1,METAL,[&](float u,float v){float a=tau*u,R=mix(40.f,205.f,v);return Point(c+V(sx*150,R*sinf(a),R*cosf(a)),RIM*.8f,u,v);},true);
    for(int k=0;k<5;k++){float a=spin+k*tau/5;
      s.pipe(c+V(sx*160,0,0),c+V(sx*160,190*sinf(a),190*cosf(a)),38,26,RIM,METAL,6);}
  }
  // roof sign "TẬP LÁI"
  float roof=(hipOf(.3f)+.58f*cabOf(.3f))*MM;
  s.box(V(0,roof+40,300),V(260,80,260),rgb(0x2a2d33),MATTE);
  s.box(V(0,roof+300,300),V(1300,460,90),SIGNB,MATTE);
  for(float sz:{-1.f,1.f})s.grid(1,1,SIGN,[&](float u,float v){
    float uu=sz<0?1-u:u;return Point(V(mix(-640.f,640.f,u),roof+mix(530.f,75.f,v),300+sz*47),SIGNB,uu,v);});
}

// ---------------- light, sky and materials ----------------
V SUNDIR;
V skyCol(V d){
  float h=sat(d.y*1.6f+.05f);
  V c=mix(rgb(0xf3d6aa),rgb(0x86b8de),powf(h,.7f));
  float sun=pos(dot(d,SUNDIR));c+=V(255,210,150)*(.35f*powf(sun,12)+.8f*powf(sun,300));
  return c;
}
// environment seen in the paint: sky vault, a broken treeline, and the ground
V envCol(V d){
  if(d.y<-.02f)return mix(rgb(0x5b6b45),rgb(0x3d4636),sat(-d.y*2));
  float az=atan2f(d.x,d.z);
  float tl=.05f+.04f*fBm2(az*6,0,11)+.025f*fBm2(az*23,0,5);
  if(d.y<tl)return rgb(0x3f5a34)*(.8f+.3f*fBm2(az*40,d.y*90,3));
  return skyCol(d)*1.06f;
}
V shade(Film&s,Surface a){
  auto [p,n,c,v,u,w,m]=a;
  if(m==LAMP)return c*1.1f;
  V sun=unit(s.light.f.p-p);
  float h=s.pcf(p,15,1.3f),k=pos(dot(n,sun)),edge=1-pos(dot(n,v));
  V amb=V(.42f,.47f,.58f)*(.75f+.25f*n.y),key=V(1.02f,.86f,.62f)*(k*h);
  if(m==GRASS){
    float g1=fBm2(p.x*.0011f,p.z*.0011f,1),g2=fBm2(p.x*.009f,p.z*.009f,2),g3=fBm2(p.x*.07f,p.z*.07f,3);
    bool dirt=c.x==DIRT.x;
    c=(dirt?DIRT:mix(GRASS1,GRASS2,.5f+.5f*g1))*(.92f+.1f*g2+.06f*g3);
  }
  if(m==ROAD||m==LINE){
    float grain=.07f*fBm2(p.x*.02f,p.z*.02f,4)+.05f*fBm2(p.x*.15f,p.z*.15f,5)+.04f*randpm(int(p.x*.2f),int(p.z*.2f));
    float track=.06f*(g(fmodf(fabsf(p.x),4500.f),1500,260)+g(fmodf(fabsf(p.x),4500.f),3100,260));
    c=c*(1+grain-(m==ROAD?track:0.f));
  }
  if(m==ARCH)c=c*(.95f+.06f*fBm2(p.x*.01f,p.y*.01f+p.z*.01f,6));
  if(m==LEAF){c=c*(.9f+.15f*fBm2(p.x*.004f,p.y*.004f+p.z*.004f,8));amb=amb*1.1f;key=key*.95f;}
  V col=c*(amb+key);
  if(m==LEAF)col+=c*V(.25f,.3f,.08f)*pos(-dot(n,sun))*.6f; // light through leaves
  if(m==SIGN){
    float t=signAt(u,w);V base=mix(SIGNB,V(250,250,250),t);
    return base*(.82f+.25f*k*h)+V(30,30,30)*sq(edge);
  }
  if(m==PAINT||m==GLASS||m==METAL){
    V d=v*-1.f;V r=d-n*(2*dot(d,n));r=unit(r);
    float f=powf(1-pos(dot(n,v)),5);
    bool glass=false;
    if(m==PAINT){
      float z=w,ar=fabsf(u),cab=cabOf(z);
      bool side=cab>.75f&&ar>.2f&&ar<.44f;
      bool screen=ar<.44f&&((z>-1.02f&&z<-.5f)||(z>1.02f&&z<1.55f))&&cab>.12f&&cab<.97f;
      glass=side||screen;
    }
    if(m==GLASS)glass=true;
    V env=envCol(r);
    float spec=powf(pos(dot(r,sun)),220)*h;
    if(glass){
      V base=GLASSC*(.6f+.3f*h);
      return base+env*(.16f+.75f*f)+V(255,240,210)*spec*2.2f;
    }
    if(m==METAL)return c*(.25f+.5f*k*h)+env*.45f+V(255,240,210)*spec*1.5f;
    // clear-coated yellow paint: diffuse + vault reflection + sun glint
    V base=c*(amb*.9f+key*1.05f);
    return base*(1-.25f*f)+env*(.07f+.6f*f)+V(255,236,200)*(spec*2.6f+powf(pos(dot(r,sun)),24)*.18f*h);
  }
  if(m==TYRE)return c*(amb*.9f+key*.7f)+V(20,20,22)*sq(edge);
  if(m==UNDER)return c*(amb*.6f+key*.4f);
  return col;
}

// ---------------- frame ----------------
void renderFrame(Film&s,int frame){
  float f=frame;
  Pose cpose=cameraAt(f);
  V eye=cpose.p*MM,target=cpose.t*MM;
  s.cam=View(s.W,s.H,eye,target,2.31f);
  s.cam.h2-=cpose.off*s.H/1920.f;
  SUNDIR=unit(V(.6f,.66f,.38f));
  float reach=clampf(len(eye-target)/MM,14,75);
  s.shadows(2048,target+SUNDIR*(140*MM),target,140/(2.4f*reach+12));
  s.def=V(0,0,0);
  ground(s,target);mainRoad(s);slopeCourse(s);parkingCourse(s);houses(s);hills(s);trees(s,eye);
  float zA=carAz(f);
  car(s,{1.9f,0,zA,0,0,-zA},f);
  car(s,carB(f-START[1]),f);
  car(s,carC(f-START[2]),f);
  s.expose([&](Surface a,int x,int y){return shade(s,a);});
  // sky and aerial haze
  for(int y=0,i=0;y<s.h;y++)for(int x=0;x<s.w;x++,i++){
    V d=unit(s.ray(x*s.ss+1,y*s.ss+1));
    if(s.z[i]<=0){s.color[i]=skyCol(d);continue;}
    float dist=1/s.z[i]/MM;
    float fog=sat(1-expf(-pos(dist-35)/190));
    s.color[i]=mix(s.color[i],mix(rgb(0xead3ae),skyCol(V(d.x,.02f,d.z)),.4f),fog*.85f);
  }
  s.contact(420,.62f);
  if(!s.control){
    V fwd=unit(target-eye),up=s.cam.f.y;
    V nf=unit(fwd+up*cpose.tilt);
    float L=len(eye-target);
    s.lens([&](int x,int y,float q){
      V p=eye+s.ray(x*s.ss+1,y*s.ss+1)/max(1e-7f,q);
      return dot(p-target,nf)*cpose.blur*L*q;
    },26,7);
  }
  s.flare(.05f,7,215);
  for(int y=0,i=0;y<s.h;y++)for(int x=0;x<s.w;x++,i++){
    V c=s.color[i];float vig=1-.42f*(sq(x/float(s.w)-.5f)+sq(y/float(s.h)-.5f));
    c=mix(grey(luma(c)),c,1.12f)*1.06f*vig-grey(5);
    float gr=(noise(x,y,frame)-.5f)*4.5f;
    s.color[i]=c+grey(gr);
  }
}

int main(int argc,char**argv){
  if(argc!=5){fprintf(stderr,"usage: render W H first count\n");return 1;}
  int w=atoi(argv[1]),h=atoi(argv[2]),k=atoi(argv[3]),end=k+atoi(argv[4]);
  START[0]=0;for(int i=1;i<6;i++)START[i]=START[i-1]+SEG[i-1]-TR;
  loadSign("sign.pgm");plantTrees();
  for(;k<end;k++){Film s(w,h,2,k/30.f,'d');renderFrame(s,k);s.emit();}
}
