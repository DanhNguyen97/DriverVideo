// An Khang · "POV thi sa hình A1" — 3D plate: first-person ride through the A1 test (figure 8 → straight line),
// then a third-person foot-down shot, the school, and an aerial CTA. Same world/look as film.cpp & film2.cpp.
// A1 dimensions (QCVN draft 2026, A1 column): figure-8 outer R1 3.0 m, inner R0 2.3 m, centre spacing 5.7 m;
// straight line 18 m. Exam steps (TT 108/2026, from 1/3/2027): left signal at start, right signal after the line.
// Scene cuts (frames) are read from cuts3.txt so they follow the voiceover without recompiling.
//   usage: render3 <width> <height> <first frame> <count>
#include "world.inc"
#include "props.inc"
#include <fstream>

const CarPose HERO={SCX+7.2f,0,SCZ+1.5f,-.35f,0,0};
CarPose traffic(int k,float f){float z=-170+fmodf(f*.24f+k*52.f,230.f);return {-1.9f,0,z,pi,0,z};}
const V TRAFFIC[4]={rgb(0xe9ebee),rgb(0xb3262b),rgb(0x2d4f8a),rgb(0x9aa1a8)};

int NS3=0;vector<int> CUT3;
void loadCuts(){std::ifstream f("cuts3.txt");int v;while(f>>v)CUT3.push_back(v);NS3=int(CUT3.size())-1;}
int sceneOf(float f){int i=0;while(i<NS3-1&&f>=CUT3[i+1])i++;return i;}

// ---------------- exam yard ----------------
constexpr float X0=80,Z0=-15,RP=2.85f;   // figure-8 centre (crossing), path radius
const V CB_(X0,0,Z0+RP),CA_(X0,0,Z0-RP);  // B: right-hand loop (south), A: left-hand loop (north)
const V YARD=rgb(0xd8d2c6);
void ringArc(Film&s,V c,float r,float a0,float a1,float w=.1f){
  int n=max(8,int((a1-a0)*r*6));
  s.grid(n,1,LINE,[&](float u,float v){float a=mix(a0,a1,u),rr=r+(v-.5f)*w;
    return Point(V((c.x+rr*sinf(a))*MM,16,(c.z+rr*cosf(a))*MM),PAINTW,0,0);});
}
void examYard(Film&s){
  patch(s,X0-12,X0+40,Z0-8,Z0+8,9,26,8,YARD,ARCH);
  // figure 8: inner circles complete, outer circles open where they overlap
  float cut=acosf(5.7f/6.f);
  ringArc(s,CB_,2.3f,0,tau);ringArc(s,CA_,2.3f,0,tau);
  ringArc(s,CB_,3.0f,pi+cut,pi+tau-cut);   // B's overlap faces -z (toward A)
  ringArc(s,CA_,3.0f,cut,tau-cut);         // A's overlap faces +z (toward B)
  // start line + entry lane
  patch(s,X0-6.25f,X0-6.1f,Z0-1.2f,Z0+1.2f,16,1,2,PAINTW,LINE);
  // straight line (18 m), lane 0.6 m
  for(float dz:{-.35f,.35f})patch(s,X0+5,X0+23,Z0+dz-.05f,Z0+dz+.05f,16,18,1,PAINTW,LINE);
  // next test: barrier bars
  for(int i=0;i<5;i++){float x=X0+29+i*1.6f;patch(s,x,x+.12f,Z0-(i%2?0.f:.9f),Z0+(i%2?.9f:0.f),16,1,2,PAINTW,LINE);}
  // cones along the pad edge, booth and flag poles
  for(int i=0;i<9;i++)cone(s,V((X0-10+i*6.f)*MM,0,(Z0+7.6f)*MM));
  {Local L(s,pose(V((X0-9)*MM,0,(Z0-6)*MM),0));
   s.box(V(0,1300,0),V(3000,2600,2400),WALLC,ARCH);s.box(V(0,2700,0),V(3400,200,2800),rgb(0x1b7a3a),MATTE);
   s.box(V(0,1500,1210),V(2200,900,30),GLASSC,GLASS);}
  for(int i=0;i<3;i++){V b((X0-4+i*2.2f)*MM,0,(Z0-7.4f)*MM);pole(s,b,b+Y*5200,45,rgb(0xd9dde2));
    s.box(b+V(450,4800,0),V(900,600,20),i==1?rgb(0x1b7a3a):rgb(0xe11d2e),MATTE);}
}

// ---------------- route (distance s along the ride) ----------------
// start (X0-6) → crossing → loop B (right) → loop A (left) → crossing → straight line → toward barriers
const float L0=6,LC=tau*RP,S_B0=L0,S_A0=L0+LC,S_X=L0+2*LC,S_L0=S_X+5,S_L1=S_L0+18,S_END=S_L1+9;
V route(float s){
  if(s<L0)return V(X0-L0+s,0,Z0);
  if(s<S_A0){float th=(s-S_B0)/RP;return CB_+V(RP*sinf(th),0,-RP*cosf(th));}
  if(s<S_X){float th=(s-S_A0)/RP;return CA_+V(RP*sinf(th),0,RP*cosf(th));}
  return V(X0+(s-S_X),0,Z0);
}
float leanAt(float s){ // + = lean right
  float k=S(S_B0-.6f,S_B0+.8f,s)*S(S_A0+.4f,S_A0-.4f,s)-S(S_A0-.4f,S_A0+.4f,s)*S(S_X+.6f,S_X-.8f,s);
  return k*.16f;
}
float rideS(float f){
  // keyframes: stopped with left signal, then ride; speeds follow the scene lengths
  float a=CUT3[0]+40,b=CUT3[1],c=CUT3[2],d=CUT3[3],e=CUT3[4];
  if(f<a)return 0;
  if(f<b)return mix(0.f,S_B0,easeInQuad((f-a)/(b-a))*.6f+.4f*sat((f-a)/(b-a))*sat((f-a)/(b-a)));
  if(f<c)return mix(S_B0,S_X+2,(f-b)/(c-b));
  if(f<d)return mix(S_X+2,S_L1,(f-c)/(d-c));
  return mix(S_L1,S_END,easeOutCubic((f-d)/(e-d)));
}
struct BikePose{V p,h;float lean,s;};
BikePose bikeAt(float f){
  float s=rideS(f);V p=route(s),q=route(s+.25f);V h=unit(q-p);if(len(q-p)<1e-4f)h=V(1,0,0);
  return {p,h,leanAt(s),s};
}
Frame bikeFrame(const BikePose&b){float a=atan2f(-b.h.x,-b.h.z);return pose(b.p*MM,a,0,-b.lean);}

// ---------------- POV rig: handlebar, dash, hands (style #253 paint on the cowl) ----------------
const V BIKE=rgb(0xc8202a),DARK=rgb(0x24272d),GLOVE=rgb(0x2f3338),SLEEVE=rgb(0x1b7a3a);
void povRig(Film&s,const BikePose&b,bool leftOn,bool rightOn,float speed){
  Local L(s,bikeFrame(b));
  // front cowl + headlight (painted body)
  s.egg(V(0,780,-660),V(300,150,280),BIKE,CABP,18,12);
  s.egg(V(0,800,-930),V(150,80,50),rgb(0xfff6dc),LAMP,14,8);
  for(float sx:{-1.f,1.f})s.egg(V(sx*250,820,-800),V(70,45,45),(sx<0?leftOn:rightOn)?rgb(0xffa21a):rgb(0x5a3a10),LAMP,10,6);
  // handlebar (three bends) and grips
  pole(s,V(-250,1010,-300),V(250,1010,-300),16,rgb(0xb9bec6));
  for(float sx:{-1.f,1.f}){
    pole(s,V(sx*250,1010,-300),V(sx*330,1030,-250),16,rgb(0xb9bec6));
    pole(s,V(sx*330,1030,-250),V(sx*420,1035,-230),22,DARK,TYRE);
    // gloved hands + green sleeves reaching back to the rider
    s.egg(V(sx*375,1060,-240),V(70,55,85),GLOVE,TYRE,12,8);
    s.pipe(V(sx*370,1090,-200),V(sx*300,1240,150),48,62,SLEEVE,MATTE,10);
    // mirrors
    pole(s,V(sx*240,1030,-320),V(sx*320,1260,-360),10,DARK);
    s.egg(V(sx*335,1300,-370),V(115,70,26),DARK,MATTE,12,8);
    s.egg(V(sx*335,1300,-352),V(95,55,6),rgb(0x9db3c4),GLASS,12,6);
  }
  // instrument cluster
  s.egg(V(0,1040,-430),V(210,80,130),DARK,UNDER,16,8);
  s.grid(28,1,LINE,[&](float u,float v){float a=tau*u,r=mix(0.f,95.f,v);return Point(V(r*sinf(a),1125,-430+r*cosf(a)*.9f),rgb(0xf3f1ea),0,0);},true);
  float na=-2.2f+speed*.35f;
  s.pipe(V(0,1130,-430),V(80*sinf(na),1130,-430+72*cosf(na)),6,4,rgb(0xe11d2e),LAMP,5);
  for(float sx:{-1.f,1.f})s.box(V(sx*150,1128,-430),V(46,14,40),(sx<0?leftOn:rightOn)?rgb(0x5cff6a):rgb(0x203a24),LAMP);
}

// ---------------- third-person bike + rider (foot-down shot) ----------------
void bikeRider(Film&s,V p,float yawA,float roll,float footDown){
  Local L(s,pose(p*MM,yawA,0,roll));
  for(float z:{-640.f,640.f}){
    V c(0,300,z);
    s.grid(30,8,TYRE,[&](float u,float v){float a=tau*u,bb=tau*v;float R=240+55*cosf(bb);return Point(c+V(55*sinf(bb),R*sinf(a),R*cosf(a)),TYREC,u,v);},true,true);
    s.grid(16,1,METAL,[&](float u,float v){float a=tau*u,R=mix(30.f,190.f,v);return Point(c+V(60,R*sinf(a),R*cosf(a)),RIM*.8f,u,v);},true);
  }
  s.egg(V(0,620,-80),V(170,200,560),BIKE,CABP,16,10);
  s.egg(V(0,800,-560),V(200,200,230),BIKE,CABP,14,10);
  s.box(V(0,800,250),V(250,90,560),DARK,TYRE);
  pole(s,V(0,560,-640),V(0,1000,-520),28,rgb(0xb9bec6));
  pole(s,V(-330,1010,-480),V(330,1010,-480),16,rgb(0xb9bec6));
  // rider: helmet, torso (An Khang green shirt), arms, legs
  s.egg(V(0,1640,120),V(150,165,170),rgb(0xf4f5f2),CABP,16,12);
  s.egg(V(0,1650,40),V(152,70,135),GLASSC,GLASS,14,8);
  s.egg(V(0,1260,200),V(200,270,140),SLEEVE,MATTE,14,10);
  for(float sx:{-1.f,1.f}){
    s.pipe(V(sx*190,1400,180),V(sx*300,1080,-420),45,38,SLEEVE,MATTE,8);
    V hip(sx*150,900,250),knee(sx*230,820,-80),foot(sx*230,330,40);
    if(sx>0&&footDown>0){knee=mix(knee,V(sx*420,620,40),footDown);foot=mix(foot,V(sx*560,-p.y*MM+20,120),footDown);}
    s.pipe(hip,knee,70,58,rgb(0x2b3a55),MATTE,8);s.pipe(knee,foot,55,45,rgb(0x2b3a55),MATTE,8);
    s.egg(foot+V(0,30,-60),V(65,50,120),DARK,TYRE,10,6);
  }
}

// ---------------- camera per scene ----------------
Pose povPose(float f){
  BikePose b=bikeAt(f);Frame fr=bikeFrame(b);
  V eye=fr.p/MM+fr.y*1.56f+fr.z*.22f;
  V fwd=fr.z*-1.f;V tgt=eye+fwd*6-fr.y*1.65f;
  return {eye,tgt,0,.2f,.00012f,.98f};
}
Pose camScene3(int i,float f){
  float lf=f-CUT3[i];
  switch(i){
    case 0:case 1:case 2:case 3:return povPose(f);
    case 4:{float x=X0+9+min(lf,60.f)*.03f;return {{x+1.6f-lf*.002f,1.45f,Z0+6.8f},{x+.2f,.85f,Z0},0,.3f,.00014f};}
    case 5:{float k=easeIO(lf/240);return {mix(V(16,6,-35),V(19,9,-31),k),V(SCX+4.4f,6.4f,SCZ),110,.4f,.00016f};}
    default:{float k=easeIO(lf/90);return {mix(V(X0-22,10,Z0+26),V(X0-34,30,Z0+42),k),V(X0+6,0,Z0),110,.8f,.0002f};}
  }
}
Pose camera3(float f){
  int i=sceneOf(f);
  if(i>=4&&f<CUT3[i]+30){
    Pose A=camScene3(i-1,f),B=camScene3(i,f);float k=easeIO((f-CUT3[i])/30);
    Pose r{mix(A.p,B.p,k),mix(A.t,B.t,k),mix(A.off,B.off,k),mix(A.tilt,B.tilt,k),mix(A.blur,B.blur,k),mix(A.lens,B.lens,k)};
    r.p.y+=sinf(pi*k)*min(10.f,len(B.p-A.p)*.25f);return r;
  }
  return camScene3(i,f);
}

void renderFrame3(Film&s,int frame){
  float f=frame;int sc=sceneOf(f);
  Pose cp=camera3(f);
  V eye=cp.p*MM,target=cp.t*MM;
  V up=Y;
  bool pov=sc<=3||(sc==4&&f<CUT3[4]+30);
  BikePose bp=bikeAt(min(f,float(CUT3[4])));
  if(sc<=3)up=bikeFrame(bp).y;
  s.cam=View(s.W,s.H,eye,target,cp.lens,up);
  s.cam.h2-=cp.off*s.H/1920.f;
  SUNDIR=unit(V(.6f,.66f,.38f));
  float reach=clampf(len(eye-target)/MM,8,75);
  s.shadows(2048,target+SUNDIR*(140*MM),target,140/(2.4f*reach+12));
  s.def=V(0,0,0);
  ground(s,target);mainRoad(s);slopeCourse(s);parkingCourse(s);houses(s);hills(s);trees(s,eye);school(s);
  examYard(s);
  // the learner car waits in front of the school; traffic on the main road
  car(s,HERO,f);
  for(int k=0;k<4;k++)car(s,traffic(k,f),f,TRAFFIC[k],false);
  // POV rig rides with the camera through scenes 0-3
  if(pov){
    float blink=fmodf(f,30)<15;
    bool left=sc==0&&f<CUT3[0]+40&&blink, right=sc==3&&blink;
    float speed=len(route(rideS(f+1))-route(rideS(f)))*30;
    povRig(s,bp,left,right,speed);
  }
  // third-person rider on the straight line: wobble, then the right foot goes down
  if(sc>=4){float lf=f-CUT3[4];float fd=sc==4?S(40,62,lf)*S(150,128,lf):0;
   float wob=sc==4?.05f*sinf(lf*.35f)*S(10,40,lf)+.07f*fd:0;
   float x=X0+9+(sc==4?min(lf,60.f)*.03f:0);
   bikeRider(s,V(x,0,Z0),-pi/2,wob,fd);}
  s.expose([&](Surface a,int x,int y){return shade(s,a);});
  for(int y=0,i=0;y<s.h;y++)for(int x=0;x<s.w;x++,i++){
    V d=unit(s.ray(x*s.ss+1,y*s.ss+1));
    if(s.z[i]<=0){s.color[i]=skyCol(d);continue;}
    float dist=1/s.z[i]/MM;float fog=sat(1-expf(-pos(dist-45)/230));
    s.color[i]=mix(s.color[i],mix(rgb(0xead3ae),skyCol(V(d.x,.02f,d.z)),.4f),fog*.8f);
  }
  s.contact(420,.62f);
  if(!s.control){
    V fwd=unit(target-eye),cu=s.cam.f.y;V nf=unit(fwd+cu*cp.tilt);float L=len(eye-target);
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
  if(argc!=5){fprintf(stderr,"usage: render3 W H first count\n");return 1;}
  int w=atoi(argv[1]),h=atoi(argv[2]),k=atoi(argv[3]),end=k+atoi(argv[4]);
  START[0]=0;for(int i=1;i<6;i++)START[i]=START[i-1]+SEG[i-1]-TR;
  loadCuts();if(NS3<7){fprintf(stderr,"cuts3.txt needs 8 numbers\n");return 1;}
  loadSign("sign.pgm");BILLT=loadPPM("billboard.ppm");TRUCKTX=loadPPM("truck.ppm");plantTrees();
  for(;k<end;k++){Film s(w,h,2,k/30.f,'d');renderFrame3(s,k);s.emit();}
}
