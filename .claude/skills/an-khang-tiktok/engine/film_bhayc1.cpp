// An Khang · "Học B hay C1?" — 3D background plate for video 2 (49 s, 1470 frames, original voice kept).
// Same world, renderer and look as film.cpp (Stage/Film from petergpt/cpp-3d-styles, MIT).
// Scene cuts of the original video (s): 0 3 9 14 18 28 34 41 → 49.
//   usage: render2 <width> <height> <first frame> <count>
#include "world.inc"

constexpr int NS=8;
const int CUT[NS+1]={0,90,270,420,540,840,1020,1230,1470};

// ---------------- extra props ----------------
void wheel(Film&s,V c,float sx,float spin,float R0=255,float tw=95){
  s.grid(36,8,TYRE,[&](float u,float v){float a=tau*u,b=tau*v;float R=R0+70*cosf(b);
    return Point(c+V(sx*tw*sinf(b),R*sinf(a),R*cosf(a)),TYREC,u,v);},true,true);
  s.grid(24,1,METAL,[&](float u,float v){float a=tau*u,R=mix(40.f,R0-50,v);return Point(c+V(sx*(tw+55),R*sinf(a),R*cosf(a)),RIM*.8f,u,v);},true);
  for(int k=0;k<5;k++){float a=spin+k*tau/5;s.pipe(c+V(sx*(tw+65),0,0),c+V(sx*(tw+65),(R0-65)*sinf(a),(R0-65)*cosf(a)),38,26,RIM,METAL,6);}
}
// C1 light truck: white cab, box body with An Khang livery
void truck(Film&s,CarPose cp){
  Local L(s,pose(V(cp.x*MM,cp.y*MM,cp.z*MM),cp.yaw,cp.pitch));
  const V CAB=rgb(0xf4f5f2),BOX=rgb(0xeef1ee);
  s.box(V(0,620,200),V(1700,260,6200),rgb(0x23262b),UNDER);
  // cab
  s.box(V(0,1450,-2350),V(2050,1500,1500),CAB,CABP);
  s.box(V(0,2280,-2300),V(2000,180,1400),CAB,CABP);
  s.box(V(0,1880,-3110),V(1820,760,30),GLASSC,GLASS);
  for(float sx:{-1.f,1.f})s.box(V(sx*1030,1900,-2350),V(30,620,1050),GLASSC,GLASS);
  s.box(V(0,900,-3120),V(2000,380,120),rgb(0x3a3e45),UNDER);
  for(float sx:{-1.f,1.f}){s.egg(V(sx*760,1080,-3125),V(190,70,30),rgb(0xfff6dc),LAMP,12,6);
    s.egg(V(sx*1090,2050,-2900),V(60,160,60),rgb(0x2a2d33),METAL,8,6);}
  // box body
  s.box(V(0,1950,1150),V(2200,2300,4200),BOX,CABP);
  for(float sx:{-1.f,1.f})s.grid(1,1,TRUCKT,[&](float u,float v){
    float uu=sx>0?1-u:u;return Point(V(sx*1112,mix(2900.f,1000.f,v),mix(-850.f,3150.f,u)),BOX,uu,v);});
  for(float sx:{-1.f,1.f})s.egg(V(sx*700,1000,3255),V(170,50,30),rgb(0xc8261f),LAMP,12,6);
  float spin=-cp.travel/.39f;
  for(float sx:{-1.f,1.f}){wheel(s,V(sx*880,390,-2250),sx,spin,300,105);wheel(s,V(sx*880,390,1700),sx,spin,300,140);}
}
void cone(Film&s,V p){
  s.lathe(p,{V(230,0,0),V(230,40,0),V(150,60,0),V(40,720,0),V(1,730,0)},rgb(0xff6a13),MATTE,12);
  s.lathe(p+Y*300,{V(115,0,0),V(85,150,0)},PAINTW,MATTE,12);
}
void cones(Film&s){
  for(int i=0;i<6;i++){float u=-4+i*4.f;cone(s,V((BX-3.1f)*MM,0,-u*MM));}
  for(int i=0;i<5;i++)cone(s,V((CX-3.1f)*MM,0,(8-i*4.f)*MM));
  for(int i=0;i<4;i++)cone(s,V((CX+5.6f)*MM,0,(-3+i*2.f)*MM));
}
// school building facing the main road (+x), billboard on the roof
constexpr float SCX=-17,SCZ=-40;
void school(Film&s){
  Local L(s,pose(V(SCX*MM,0,SCZ*MM),pi/2));
  s.box(V(0,3000,0),V(16000,6000,9000),WALLC,ARCH);
  s.box(V(0,6150,0),V(16600,300,9600),rgb(0x1b7a3a),MATTE);
  for(int k=-3;k<=3;k++){if(k==0)continue;
    s.box(V(k*2100.f,4300,4510),V(1300,1200,40),GLASSC,GLASS);
    s.box(V(k*2100.f,1600,4510),V(1300,1300,40),GLASSC,GLASS);}
  s.box(V(0,1300,4510),V(2200,2600,40),GLASSC,GLASS);
  s.box(V(0,2750,5200),V(3200,140,1500),rgb(0x1b7a3a),MATTE);
  for(float x:{-5200.f,5200.f})pole(s,V(x,6300,4300),V(x,7200,4300),70,rgb(0x9aa0a8));
  s.box(V(0,8350,4300),V(12400,3200,120),rgb(0x1b7a3a),MATTE);
  s.grid(1,1,BILL,[&](float u,float v){return Point(V(mix(-6000.f,6000.f,u),mix(9850.f,6850.f,v),4370),rgb(0x1b7a3a),u,v);});
  // forecourt
  patch(s,-8.5f,8.5f,4.6f,11,6,6,4,CONC,ARCH);
}

// ---------------- scene action ----------------
float sceneT(int i,float f){return f-CUT[i];}
CarPose familyCar(float lf){float z=8-lf*.26f;return {1.9f,0,z,0,0,-z};}
CarPose truckPose(float lf){float z=18-lf*.2f;return {1.9f,0,z,0,0,-z};}
CarPose slopeCar(float lf){
  float climb=mix(2.f,17.5f,easeOutCubic((lf-10)/55));
  float go=13.5f*easeInQuad((lf-95)/50);
  float u=climb+go;return {BX,hB(u),-u,0,atanf((hB(u+2.2f)-hB(u-2.2f))/4.4f),u};
}
const CarPose HERO={SCX+7.2f,0,SCZ+1.5f,-.35f,0,0};
// traffic in the opposite lane, always running
CarPose traffic(int k,float f){float z=-170+fmodf(f*.24f+k*52.f,230.f);return {-1.9f,0,z,pi,0,z};}
const V TRAFFIC[4]={rgb(0xe9ebee),rgb(0xb3262b),rgb(0x2d4f8a),rgb(0x9aa1a8)};

// ---------------- camera per scene ----------------
Pose camScene(int i,float lf){
  switch(i){
    case 0:{float a=.55f+lf*.004f,h=36-lf*.04f;return {{-6+sinf(a)*62,h,-40+cosf(a)*62},{-4,0,-40},110,.8f,.00022f};}
    case 1:{CarPose c=familyCar(lf);return {{c.x+12.4f,2.2f,c.z-.4f},{c.x,.85f,c.z-.2f},110,.3f,.00018f};}
    case 2:{float zc=-clampf(slopeCar(lf).travel,12,26);
      return {{BX+19,6.5f+hB(-zc)*.6f,zc+3},{BX,1.4f+hB(-zc)*.6f,zc-2},110,.55f,.00022f};}
    case 3:{CarPose c=truckPose(lf);return {{c.x+6.5f,3.2f,c.z-13},{c.x,1.6f,c.z-1},110,.35f,.00018f};}
    case 4:{float d=lf*.004f;return {{CX+3+d,22,15-d},{CX+1.4f,0,.4f},110,.9f,.00025f};}
    case 5:{float a=2.1f+lf*.004f;return {{BX+sinf(a)*30,18,-27+cosf(a)*30},{BX,1.5f,-27},110,.8f,.00022f};}
    case 6:{float a=.75f+lf*.005f;V c(HERO.x,.8f,HERO.z);return {{c.x+sinf(a)*11.5f,2.8f,c.z+cosf(a)*11.5f},c,110,.3f,.00018f};}
    default:{float k=easeIO(lf/240);
      return {mix(V(16,6,-35),V(19,11,-29),k),mix(V(SCX+4.4f,6.6f,SCZ),V(SCX+4.4f,6.0f,SCZ),k),110,.4f,.00016f};}
  }
}
constexpr int FLY2=30;
Pose camera2(float f){
  int i=0;while(i<NS-1&&f>=CUT[i+1])i++;
  // fly from the previous shot during the first frames after a cut
  if(i>0&&f<CUT[i]+FLY2){
    Pose A=camScene(i-1,f-CUT[i-1]),B=camScene(i,f-CUT[i]);
    float k=easeIO((f-CUT[i])/FLY2);
    Pose r{mix(A.p,B.p,k),mix(A.t,B.t,k),mix(A.off,B.off,k),mix(A.tilt,B.tilt,k),mix(A.blur,B.blur,k)};
    r.p.y+=sinf(pi*k)*min(10.f,len(B.p-A.p)*.25f);return r;
  }
  return camScene(i,f-CUT[i]);
}

void renderFrame2(Film&s,int frame){
  float f=frame;
  Pose cp=camera2(f);
  V eye=cp.p*MM,target=cp.t*MM;
  s.cam=View(s.W,s.H,eye,target,2.31f);
  s.cam.h2-=cp.off*s.H/1920.f;
  SUNDIR=unit(V(.6f,.66f,.38f));
  float reach=clampf(len(eye-target)/MM,10,75);
  s.shadows(2048,target+SUNDIR*(140*MM),target,140/(2.4f*reach+12));
  s.def=V(0,0,0);
  ground(s,target);mainRoad(s);slopeCourse(s);parkingCourse(s);houses(s);hills(s);trees(s,eye);
  school(s);cones(s);
  // cars
  car(s,familyCar(max(0.f,min(f-CUT[1],float(CUT[2]-CUT[1]+40)))),f,rgb(0xeef0f2),false);
  car(s,slopeCar(f-CUT[2]),f);
  car(s,carC(f-CUT[4]),f);
  car(s,HERO,f);
  for(int k=0;k<4;k++)car(s,traffic(k,f),f,TRAFFIC[k],false);
  truck(s,truckPose(max(0.f,min(f-CUT[3],float(CUT[4]-CUT[3]+40)))));
  s.expose([&](Surface a,int x,int y){return shade(s,a);});
  for(int y=0,i=0;y<s.h;y++)for(int x=0;x<s.w;x++,i++){
    V d=unit(s.ray(x*s.ss+1,y*s.ss+1));
    if(s.z[i]<=0){s.color[i]=skyCol(d);continue;}
    float dist=1/s.z[i]/MM;
    float fog=sat(1-expf(-pos(dist-45)/230));
    s.color[i]=mix(s.color[i],mix(rgb(0xead3ae),skyCol(V(d.x,.02f,d.z)),.4f),fog*.8f);
  }
  s.contact(420,.62f);
  if(!s.control){
    V fwd=unit(target-eye),up=s.cam.f.y;V nf=unit(fwd+up*cp.tilt);float L=len(eye-target);
    s.lens([&](int x,int y,float q){V p=eye+s.ray(x*s.ss+1,y*s.ss+1)/max(1e-7f,q);return dot(p-target,nf)*cp.blur*L*q;},26,6);
  }
  s.flare(.05f,7,215);
  for(int y=0,i=0;y<s.h;y++)for(int x=0;x<s.w;x++,i++){
    V c=s.color[i];float vig=1-.38f*(sq(x/float(s.w)-.5f)+sq(y/float(s.h)-.5f));
    c=mix(grey(luma(c)),c,1.12f)*1.06f*vig-grey(5);
    s.color[i]=c+grey((noise(x,y,frame)-.5f)*4);
  }
}

int main(int argc,char**argv){
  if(argc!=5){fprintf(stderr,"usage: render2 W H first count\n");return 1;}
  int w=atoi(argv[1]),h=atoi(argv[2]),k=atoi(argv[3]),end=k+atoi(argv[4]);
  START[0]=0;for(int i=1;i<6;i++)START[i]=START[i-1]+SEG[i-1]-TR;
  loadSign("sign.pgm");BILLT=loadPPM("billboard.ppm");TRUCKTX=loadPPM("truck.ppm");plantTrees();
  for(;k<end;k++){Film s(w,h,2,k/30.f,'d');renderFrame2(s,k);s.emit();}
}
