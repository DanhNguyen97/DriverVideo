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

