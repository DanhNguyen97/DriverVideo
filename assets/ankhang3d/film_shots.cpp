// An Khang · per-video 3D plate driven by a shot list (one line per scene: "<type> <frames> [action]").
// Actions move the car of the depa and parking courses scene by scene (the harness picks them from the
// narration when the operator leaves them on auto); each scene starts where the previous one left the car.
// World, props and look come from the an-khang-tiktok engine (world.inc, film_bhayc1.cpp),
// built on Stage/Film from petergpt/cpp-3d-styles (MIT). Written for the DriverVideo harness.
//   usage: render_shots <width> <height> <first frame> <count> <shots.txt>
#include "world.inc"
#include <fstream>
#include <sstream>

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


// ---------------- shot list ----------------
enum Shot{S_INTRO,S_ROAD,S_DEPA,S_TRUCK,S_PARKING,S_SLOPE,S_HERO,S_SCHOOL,NSHOT};
const char* SHOT_NAMES[NSHOT]={"intro","road","depa","truck","parking","slope","hero","school"};
// car actions: depa (slope) and parking
enum Act{A_NONE,A_CLIMB,A_HOLD,A_ROLLBACK,A_GO,A_FULL,A_REVERSE,A_LINE,A_PARK,NACT};
const char* ACT_NAMES[NACT]={"none","climb","hold","rollback","go","full","reverse","line","park"};
vector<int> TYPE,CUTS,ACT;  // CUTS has TYPE.size()+1 entries
vector<float> U0;           // depa: where the car stands (travel u) when the scene starts
int TOTAL=0;
constexpr float U_START=2,U_LINE=17.5f,U_BACK=15.6f,U_TOP=31;
float depaEnd(int act,float u0){
  switch(act){case A_CLIMB:return U_LINE;case A_HOLD:return u0;case A_ROLLBACK:return U_BACK;default:return U_TOP;}
}
bool loadShots(const char* path){
  std::ifstream in(path);std::string line;CUTS.push_back(0);
  while(std::getline(in,line)){
    std::istringstream ls(line);std::string name,act;int n=0;
    if(!(ls>>name))continue;
    ls>>n;ls>>act;
    int t=-1;for(int k=0;k<NSHOT;k++)if(name==SHOT_NAMES[k])t=k;
    if(t<0||n<1){fprintf(stderr,"bad shot: %s %d\n",name.c_str(),n);return false;}
    int a=A_NONE;for(int k=0;k<NACT;k++)if(act==ACT_NAMES[k])a=k;
    if(t==S_DEPA&&!(a>=A_CLIMB&&a<=A_FULL))a=A_FULL;
    if(t==S_PARKING&&!(a>=A_REVERSE&&a<=A_PARK))a=A_REVERSE;
    TYPE.push_back(t);ACT.push_back(a);CUTS.push_back(CUTS.back()+n);}
  TOTAL=CUTS.back();
  // depa: carry the car's position from scene to scene within a run of depa scenes
  U0.assign(TYPE.size(),U_START);
  for(size_t i=0;i<TYPE.size();i++){
    if(TYPE[i]!=S_DEPA)continue;
    float u=(i>0&&TYPE[i-1]==S_DEPA)?depaEnd(ACT[i-1],U0[i-1]):U_START;
    // standing at the line needs the car at the line; anything else from the top starts again at the bottom
    if(ACT[i]==A_HOLD&&fabsf(u-U_LINE)>2.5f)u=U_LINE;
    if(u>=U_TOP-.5f&&ACT[i]!=A_HOLD)u=U_START;
    U0[i]=u;
  }
  return !TYPE.empty();
}
int shotAt(float f){int i=0;while(i+1<(int)TYPE.size()&&f>=CUTS[i+1])i++;return i;}
// frames since the start of the latest run of consecutive shots of this type (0 before its first use),
// so an actor keeps moving through back-to-back shots of the same place instead of jumping back
float lfOf(int type,float f){
  int i=shotAt(f);
  for(int j=i;j>=0;j--)if(TYPE[j]==type){int k=j;while(k>0&&TYPE[k-1]==type)k--;return max(0.f,f-CUTS[k]);}
  return 0;
}

// ---------------- actors ----------------
// depa car travel u in scene i at local frame lf (scene length D)
float depaU(int i,float lf){
  float D=CUTS[i+1]-CUTS[i],u0=U0[i];
  auto climbTo=[&](float from,float to,float a,float len){return mix(from,to,easeOutCubic((lf-a)/len));};
  switch(ACT[i]){
    case A_CLIMB:return u0>=U_LINE-.1f?u0:climbTo(u0,U_LINE,8,min(58.f,D-10));
    case A_HOLD:return u0;
    case A_ROLLBACK:{
      float u=u0,a=6;
      if(fabsf(u0-U_LINE)>.3f){u=climbTo(u0,U_LINE,6,40);a=58;}else u=U_LINE;
      // hold a beat at the line, then roll back down the slope
      float t=(lf-a-12)/24;return t<=0?u:mix(U_LINE,U_BACK,easeOutCubic(t));
    }
    case A_GO:{
      float u=u0,a=6;
      if(u0<U_LINE-.3f){u=climbTo(u0,U_LINE,6,40);a=50;}
      float start=max(a+6,D-62);
      return u+(U_TOP-max(u,U_LINE))*easeInQuad((lf-start)/50);
    }
    default:{  // full: climb, hold at the line, go over in the last two seconds
      float u=climbTo(u0,U_LINE,8,min(58.f,D*.3f));
      return u+(U_TOP-U_LINE)*easeInQuad((lf-max(70.f,D-62))/50);
    }
  }
}
// the depa car at absolute frame f: its scene's motion, or where the last depa scene left it
float depaAt(float f){
  int i=-1;for(int j=0;j<(int)TYPE.size();j++){if(CUTS[j]>f)break;if(TYPE[j]==S_DEPA)i=j;}
  if(i<0)return U_START;
  return depaU(i,min(f,(float)CUTS[i+1]-1)-CUTS[i]);
}
CarPose slopePose(float u){return {BX,hB(u),-u,0,atanf((hB(u+2.2f)-hB(u-2.2f))/4.4f),u};}
// parking: the diagram's timeline (0..200) stretched over the scene; "line" ends crooked over the line
const P2 LINE_END[2]={{150,432,375,-40},{200,458,408,-26}};
CarPose parkPose(int act,float t){
  if(act==A_LINE&&t>120){
    P2 p=t<=150?POSES[3]:LINE_END[0],q=t<=150?LINE_END[0]:LINE_END[1];float k=easeIO((t-p.f)/(q.f-p.f));
    CarPose c=carC(min(t,150.f));
    return {CX+(mix(p.x,q.x,k)-300)*.02f,0,(mix(p.y,q.y,k)-440)*.02f,-mix(p.a,q.a,k)*pi/180,0,c.travel};
  }
  return carC(t);
}
CarPose parkAt(float f){
  int i=-1;for(int j=0;j<(int)TYPE.size();j++){if(CUTS[j]>f)break;if(TYPE[j]==S_PARKING)i=j;}
  if(i<0)return carC(0);
  float D=CUTS[i+1]-CUTS[i],lf=min(f,(float)CUTS[i+1]-1)-CUTS[i];
  if(ACT[i]==A_PARK)return carC(200);
  return parkPose(ACT[i],200*clampf((lf-8)/max(60.f,min(D-16,230.f)),0,1));
}
CarPose roadCar(float lf){lf=min(lf,600.f);float z=8-lf*.26f;return {1.9f,0,z,0,0,-z};}
CarPose truckPose(float lf){lf=min(lf,600.f);float z=18-lf*.2f;return {1.9f,0,z,0,0,-z};}
CarPose slopeCar(float lf){
  float climb=mix(2.f,17.5f,easeOutCubic((lf-10)/55));
  float go=13.5f*easeInQuad((lf-95)/50);
  float u=climb+go;return {BX,hB(u),-u,0,atanf((hB(u+2.2f)-hB(u-2.2f))/4.4f),u};
}
const CarPose HERO={SCX+7.2f,0,SCZ+1.5f,-.35f,0,0};
CarPose traffic(int k,float f){float z=-170+fmodf(f*.24f+k*52.f,230.f);return {-1.9f,0,z,pi,0,z};}
const V TRAFFIC[4]={rgb(0xe9ebee),rgb(0xb3262b),rgb(0x2d4f8a),rgb(0x9aa1a8)};

// ---------------- camera per shot type ----------------
float CURF=0;  // the frame being drawn (the depa camera follows the car)
Pose camShot(int type,float lf){
  switch(type){
    case S_INTRO:{float a=.55f+lf*.004f,h=36-min(lf,300.f)*.04f;return {{-6+sinf(a)*62,h,-40+cosf(a)*62},{-4,0,-40},110,.8f,.00022f};}
    case S_ROAD:{CarPose c=roadCar(lf);return {{c.x+12.4f,2.2f,c.z-.4f},{c.x,.85f,c.z-.2f},110,.3f,.00018f};}
    case S_DEPA:{float zc=-clampf(depaAt(CURF),12,26);
      return {{BX+19,6.5f+hB(-zc)*.6f,zc+3},{BX,1.4f+hB(-zc)*.6f,zc-2},110,.55f,.00022f};}
    case S_TRUCK:{CarPose c=truckPose(lf);return {{c.x+6.5f,3.2f,c.z-13},{c.x,1.6f,c.z-1},110,.35f,.00018f};}
    case S_PARKING:{float d=min(lf,400.f)*.004f;return {{CX+3+d,22,15-d},{CX+1.4f,0,.4f},110,.9f,.00025f};}
    case S_SLOPE:{float a=2.1f+lf*.004f;return {{BX+sinf(a)*30,18,-27+cosf(a)*30},{BX,1.5f,-27},110,.8f,.00022f};}
    case S_HERO:{float a=.75f+lf*.005f;V c(HERO.x,.8f,HERO.z);return {{c.x+sinf(a)*11.5f,2.8f,c.z+cosf(a)*11.5f},c,110,.3f,.00018f};}
    default:{float k=easeIO(lf/240);
      return {mix(V(16,6,-35),V(19,11,-29),k),mix(V(SCX+4.4f,6.6f,SCZ),V(SCX+4.4f,6.0f,SCZ),k),110,.4f,.00016f};}
  }
}
float shotLf(int i,float f){int k=i;while(k>0&&TYPE[k-1]==TYPE[i])k--;return f-CUTS[k];}
constexpr int FLY2=30;
Pose camera2(float f){
  int i=shotAt(f);
  // fly from the previous place during the first frames after a cut (no fly between shots of the same place)
  if(i>0&&TYPE[i]!=TYPE[i-1]&&f<CUTS[i]+FLY2){
    Pose A=camShot(TYPE[i-1],shotLf(i-1,f)),B=camShot(TYPE[i],shotLf(i,f));
    float k=easeIO((f-CUTS[i])/FLY2);
    Pose r{mix(A.p,B.p,k),mix(A.t,B.t,k),mix(A.off,B.off,k),mix(A.tilt,B.tilt,k),mix(A.blur,B.blur,k)};
    r.p.y+=sinf(pi*k)*min(10.f,len(B.p-A.p)*.25f);return r;
  }
  return camShot(TYPE[i],shotLf(i,f));
}

void renderFrame2(Film&s,int frame){
  float f=frame;CURF=f;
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
  car(s,roadCar(lfOf(S_ROAD,f)),f);
  car(s,slopePose(depaAt(f)),f);
  car(s,parkAt(f),f);
  car(s,HERO,f);
  for(int k=0;k<4;k++)car(s,traffic(k,f),f,TRAFFIC[k],false);
  truck(s,truckPose(lfOf(S_TRUCK,f)));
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
  if(argc!=6){fprintf(stderr,"usage: render_shots W H first count shots.txt\n");return 1;}
  if(!loadShots(argv[5]))return 1;
  int w=atoi(argv[1]),h=atoi(argv[2]),k=atoi(argv[3]),end=min(TOTAL,k+atoi(argv[4]));
  if(k==0&&atoi(argv[4])==0){printf("%d\n",TOTAL);return 0;}  // count only
  START[0]=0;for(int i=1;i<6;i++)START[i]=START[i-1]+SEG[i-1]-TR;
  loadSign("sign.pgm");BILLT=loadPPM("billboard.ppm");TRUCKTX=loadPPM("truck.ppm");plantTrees();
  for(;k<end;k++){Film s(w,h,2,k/30.f,'d');renderFrame2(s,k);s.emit();}
}
