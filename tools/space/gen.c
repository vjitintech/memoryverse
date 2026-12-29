// Space imagery for MemoryVerse. gcc -O3 -march=native -ffast-math -fopenmp gen.c -o gen -lm ; ./gen <what> writes raw rgb(a) 8-bit
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
typedef float f; typedef struct{f x,y,z;}v3;
#define PI 3.14159265f
static inline uint32_t H(int x,int y,int z){uint32_t h=x*374761393u+y*668265263u+z*2147483647u*3u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
static inline f h1(int x,int y,int z){return (H(x,y,z)&0xffffff)/16777216.f;}
static inline f fl(f x){return floorf(x);} static inline f cl(f x,f a,f b){return x<a?a:x>b?b:x;} static inline f mx(f a,f b,f t){return a+(b-a)*t;}
static inline f ss(f a,f b,f x){f t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static inline f gr(uint32_t h,f x,f y,f z){h&=15;f u=h<8?x:y,v=h<4?y:(h==12||h==14)?x:z;return((h&1)?-u:u)+((h&2)?-v:v);}
static f pn(f x,f y,f z){int X=fl(x),Y=fl(y),Z=fl(z);x-=X;y-=Y;z-=Z;f u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10);
#define G(a,b,c) gr(H(X+a,Y+b,Z+c),x-a,y-b,z-c)
 return mx(mx(mx(G(0,0,0),G(1,0,0),u),mx(G(0,1,0),G(1,1,0),u),v),mx(mx(G(0,0,1),G(1,0,1),u),mx(G(0,1,1),G(1,1,1),u),v),w);}
static f fb(f x,f y,f z,int o){f a=.5,s=0;for(int i=0;i<o;i++){s+=a*pn(x,y,z);x=x*2.03f+11.3f;y=y*2.03f+4.7f;z=z*2.03f+7.9f;a*=.5f;}return s;} // ~-.6..6
static f rg(f x,f y,f z,int o){f a=.5,s=0,p=1;for(int i=0;i<o;i++){f n=1-fabsf(pn(x,y,z))*1.9f;n*=n;s+=a*n*p;p=cl(n*1.4f,0,1);x=x*2.07f+3.1f;y=y*2.07f+9.2f;z=z*2.07f+5.5f;a*=.52f;}return s;}
static f wo(f x,f y,f z){int X=fl(x),Y=fl(y),Z=fl(z);f d=9;for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int a=X+i,b=Y+j,c=Z+k;uint32_t h=H(a,b,c);f dx=a+(h&1023)/1024.f-x,dy=b+((h>>10)&1023)/1024.f-y,dz=c+((h>>20)&1023)/1024.f-z,e=dx*dx+dy*dy+dz*dz;if(e<d)d=e;}return sqrtf(d);}
static f wo2(f x,f y,f z,uint32_t*id,v3*pc){int X=fl(x),Y=fl(y),Z=fl(z);f d=9;for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int a=X+i,b=Y+j,c=Z+k;uint32_t h=H(a,b,c+77);f px=a+(h&1023)/1024.f,py=b+((h>>10)&1023)/1024.f,pz=c+((h>>20)&1023)/1024.f;f e=(px-x)*(px-x)+(py-y)*(py-y)+(pz-z)*(pz-z);if(e<d){d=e;*id=h*2654435761u;}}return sqrtf(d);}
static uint8_t q(f x){x=cl(x,0,1);x=x<=.0031308f?12.92f*x:1.055f*powf(x,1/2.4f)-.055f;return x*255+.5f;}
static uint8_t ql(f x){return cl(x,0,1)*255+.5f;}
static void put(const char*n,void*p,size_t s){FILE*o=fopen(n,"wb");fwrite(p,1,s,o);fclose(o);}
static f cnt=1; // contrast helper
static f tone(f x){return 1-expf(-x*cnt);}

/* ---- galaxies seen from outside. gx,gy in disc units (edge ~1) ---- */
typedef struct{f arms,wind,tight,bar,bulge,floc,blue,seed;}Gal;
static void galaxy(f x,f y,Gal g,f lod,f*c,f*dens){
 f r=sqrtf(x*x+y*y)+1e-4f,th=atan2f(y,x);f w=fb(x*3+g.seed,y*3,g.seed,5);f w2=fb(x*9+w*2,y*9-w*2,g.seed+4,5);
 f ph=g.arms*th-g.wind*logf(r+.035f)+w*(2.2f+g.floc*3)+w2*1.3f*(1+g.floc);
 f a=.5f+.5f*cosf(ph),arm=powf(a,g.tight);f sp=.5f+.5f*cosf(g.arms*th*2-g.wind*1.9f*logf(r+.05f)+w*5+2);arm=arm+.28f*powf(sp,4)*ss(.15f,.5f,r);
 f edge=ss(1.f,.55f,r+w*.16f);f disc=expf(-r*3.5f)*edge;
 f cl_=fb(x*22,y*22,g.seed+9,4)+.5f;f kn=powf(cl(cl_*1.25f,0,2),3.2f);
 // dust hugs the inner edge of each arm and breaks into feathers
 f dph=.5f+.5f*cosf(ph+.95f+w2*1.6f);f dust=powf(dph,5)*(.45f+1.3f*rg(x*7+w,y*7-w,g.seed+2,5))*ss(.045f,.16f,r)*ss(1.f,.4f,r);dust+=.55f*rg(x*12+w2*2,y*12,g.seed+6,5)*disc*2.f;
 f bar=0;if(g.bar>0){f ca=cosf(.6f),sa=sinf(.6f),bx=x*ca+y*sa,by=-x*sa+y*ca;bar=expf(-powf(fabsf(bx)/g.bar,3)-by*by*380)*1.3f;}
 f bul=expf(-powf(r/g.bulge,.85f)*3.3f)*5.5f+expf(-r*7)*.9f+bar;
 f old=disc*(.24f+.7f*arm),yo=arm*edge*expf(-r*1.7f)*ss(.05f,.22f,r)*(.16f+1.9f*kn);
 f hii=0;{uint32_t id;f d=wo2(x*26+w*3,y*26,g.seed+30,&id,0);f k=(id&255)/255.f;if(k>.70f){f rr=d*(1.15f+1.5f*w2+.9f*cl_);hii=expf(-rr*rr*70*(1.6f-k))*(k-.6f)*7*arm*arm*edge*ss(.08f,.25f,r)*(.4f+r)*(.4f+kn);}}
 f ex=expf(-dust*2.1f),ex2=expf(-dust*3.3f),ex3=expf(-dust*4.6f);
 c[0]=(bul*1.f+old*1.05f+yo*(.62f*g.blue+.9f*(1-g.blue)))*ex+hii*1.15f*sqrtf(ex);
 c[1]=(bul*.76f+old*.80f+yo*(.84f*g.blue+.8f*(1-g.blue)))*ex2+hii*.30f*ex;
 c[2]=(bul*.47f+old*.60f+yo*(1.35f*g.blue+.6f*(1-g.blue)))*ex3+hii*.52f*ex;
 *dens=dust;}
static void gspiral(int N){uint8_t*o=malloc(N*N*3);Gal g={2,7.6f,2.5f,.13f,.10f,.32f,1,3.7f};f*b=calloc(N*N*3,4);
 #pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){f x=(i+.5f)/N*2-1,y=(j+.5f)/N*2-1;f c[3],d;x*=1.02f;y*=1.02f;galaxy(x,y,g,1,c,&d);for(int k=0;k<3;k++)b[(j*N+i)*3+k]=c[k];}
 // resolved stars
 srand(5);for(int n=0;n<N*N/38;n++){f r=-logf(1-drand48()*.97)/3.2f,a=drand48()*2*PI;if(r>.98)continue;int i=(r*cosf(a)*.5f+.5f)*N,j=(r*sinf(a)*.5f+.5f)*N;if(i<1||j<1||i>N-2||j>N-2)continue;f*p=b+(j*N+i)*3;f l=(p[0]+p[1]+p[2])/3;f m=powf(drand48(),6)*(.12f+l*2.6f);f t=drand48();f cr=t<.4?1.1f:.75f,cb=t<.4?.7f:1.25f;p[0]+=m*cr;p[1]+=m*.95f;p[2]+=m*cb;if(m>.35f){for(int d=0;d<4;d++){f*z=b+((j+(d==0)-(d==1))*N+i+(d==2)-(d==3))*3;z[0]+=m*.3f*cr;z[1]+=m*.28f;z[2]+=m*.3f*cb;}}}
 cnt=1.32f;for(int k=0;k<N*N*3;k++)o[k]=q(tone(b[k])*1.02f);put("gal.raw",o,N*N*3);}
static void gatlas(){int T=512,W=T*3,Hh=T*2;uint8_t*o=calloc(W*Hh*3,1);Gal G[6]={{2,5.4f,2.2f,0,.13f,.1f,.95f,9.1f},{2,4.6f,2.6f,.34f,.09f,.2f,.8f,21.f},{4,7.f,1.6f,0,.07f,1.1f,1.1f,33.f},{0},{3,8.5f,1.5f,0,.16f,.5f,.7f,47.f},{0}};f tilt[6]={.62f,.86f,.95f,1,.36f,1},rot[6]={.5f,-.4f,.9f,0,.35f,-.3f};
 for(int t=0;t<6;t++)
 #pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<T;j++)for(int i=0;i<T;i++){f X=((i+.5f)/T*2-1)*1.06f,Y=((j+.5f)/T*2-1)*1.06f,c[3]={0,0,0};for(int s=0;s<2;s++){f ox=X+(s?.0019f:0),oy=Y+(s?.0013f:0);f ca=cosf(rot[t]),sa=sinf(rot[t]),x=ox*ca+oy*sa,y=-ox*sa+oy*ca,d[3],e;
   if(t==3){f r=sqrtf(x*x+y*y*1.9f)+.004f;f l=.021f*powf(r,-1.75f)*ss(1.f,.1f,r);d[0]=l;d[1]=l*.79f;d[2]=l*.55f;}
   else if(t==5){f z=fabsf(y),r=fabsf(x);f l=expf(-r*2.6f)*expf(-z*52/(1+r*.5f))*ss(1,.6f,r)*2.2f*(1+.5f*fb(x*22,y*40,6,4))+expf(-sqrtf(x*x*30+y*y*70)*1.9f)*4.2f;f n=fb(x*7,y*30,4,5);f du=expf(-powf((y+n*.03f)/.013f,2))*(1.4f+1.7f*rg(x*8,y*26,3,4))*ss(.95f,.5f,r);f blue=ss(.2f,.8f,r);d[0]=l*(1-.25f*blue)*expf(-du*1.1f);d[1]=l*(.8f)*expf(-du*1.8f);d[2]=l*(.55f+.65f*blue)*expf(-du*2.6f);}
   else{f yy=y/tilt[t];galaxy(x,yy,G[t],0,d,&e);f z=expf(-sqrtf(x*x+y*y)*13)*1.6f;d[0]+=z;d[1]+=z*.78f;d[2]+=z*.5f;}
   for(int k=0;k<3;k++)c[k]+=d[k]*.5f;}
  f e=ss(1.05f,.86f,sqrtf(X*X+Y*Y));uint8_t*p=o+((t/3*T+j)*W+t%3*T+i)*3;for(int k=0;k<3;k++)p[k]=q((1-expf(-c[k]*1.35f))*e);}
 put("gals.raw",o,W*Hh*3);}

/* ---- the sky from inside a galaxy: light and dust added up along every line of sight ---- */
static void milky(int W){int Hh=W/2;f*b=calloc(W*Hh*3,4);uint8_t*o=malloc(W*Hh*3);
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<Hh;j++)for(int i=0;i<W;i++){f a=(i+.5f)/W*2*PI,e=(.5f-(j+.5f)/Hh)*PI;v3 d={cosf(e)*cosf(a),sinf(e),cosf(e)*sinf(a)};
  // tilt the band
  f ct=cosf(.42f),st=sinf(.42f);v3 D={d.x*ct-d.y*st,d.x*st+d.y*ct,d.z};f c[3]={0,0,0},T[3]={1,1,1};f t=.05f;
  for(int s=0;s<46;s++){f dt=.02f+t*.075f;t+=dt;v3 p={D.x*t-2.0f,D.y*t+.02f,D.z*t};f r=sqrtf(p.x*p.x+p.z*p.z);f z=fabsf(p.y);if(z>1.2f||t>5.5f)break;
   f sc=.045f+.032f*r;f base=expf(-r*.85f)*expf(-z/sc);f bul=expf(-(r*r*3.6f+z*z*26))*2.8f;f th=atan2f(p.z,p.x);f arm=.55f+.75f*powf(.5f+.5f*cosf(2*th-4.4f*logf(r+.1f)),1.6f);
   f n=fb(p.x*3.2f,p.y*7,p.z*3.2f,5);f lum=(base*arm*(1+n*1.3f)+bul)*dt;
   f du=0;if(z<.32f){du=cl(rg(p.x*2.1f+n,p.y*8,p.z*2.1f-n,5)-.42f,0,2)*expf(-z/.055f)*expf(-r*.35f)*dt*16;du*=.35f+1.3f*arm;}
   f em=cl(fb(p.x*2.6f+40,p.y*5,p.z*2.6f,5)-.12f,0,1);em=em*em*expf(-z/.10f)*9*dt;
   T[0]*=expf(-du*.62f);T[1]*=expf(-du*.95f);T[2]*=expf(-du*1.35f);
   f bl=ss(.5f,2.6f,r);c[0]+=T[0]*(lum*(1.02f-.28f*bl)+em*.95f);c[1]+=T[1]*(lum*(.80f-.02f*bl)+em*.26f);c[2]+=T[2]*(lum*(.56f+.5f*bl)+em*.42f);}
  // far, faint coloured clouds away from the band: teal and rose veils
  f n=fb(d.x*1.7f+5,d.y*1.7f,d.z*1.7f,6),m=fb(d.x*2.6f+n*2.2f,d.y*2.6f+9,d.z*2.6f-n*2,7),k=rg(d.x*2.2f+m,d.y*2.2f,d.z*2.2f+n,6);
  f v=ss(.10f,.62f,m+n*.6f),fi=k*k*2.6f*(.55f+1.5f*cl(fb(d.x*9+m*3,d.y*9,d.z*9,6)+.35f,0,1));v*=v;f ro=ss(.18f,.62f,n-m*.4f);f bw=.35f+.65f*expf(-fabsf(D.y)*2.2f);c[0]=powf(c[0],1.25f)*1.1f;c[1]=powf(c[1],1.25f)*1.08f;c[2]=powf(c[2],1.2f)*1.12f;c[0]+=(v*.03f+ro*.24f)*fi*bw;c[1]+=(v*.17f+ro*.06f)*fi*bw;c[2]+=(v*.27f+ro*.13f)*fi*bw;f dk=.5f+.9f*fb(d.x*1.2f,d.y*1.2f+3,d.z*1.2f,3);c[0]+=.0012f;c[1]+=.0042f*dk;c[2]+=.0135f*dk;
  for(int q=0;q<3;q++)b[(j*W+i)*3+q]=c[q];}
 // a quarter of a million stars, brighter and denser in the band, with true star colours
 srand48(11);for(int n=0;n<W*(W/28);n++){f u=drand48()*2-1,a=drand48()*2*PI;f e=asinf(u);int i=a/(2*PI)*W,j=(.5f-e/PI)*Hh;if(j<2||j>Hh-3)continue;f*p=b+(j*W+i%W)*3;f l=(p[0]+p[1]+p[2])/3;if(drand48()>.16f+l*3.2f)continue;f m=.02f*powf(drand48()+1e-5f,-.62f);if(m>3.2f)m=3.2f;m*=.55f+l;f t=drand48();f r=t<.25?1.25f:t<.6?1.f:.72f,g=t<.25?.82f:.95f,bb=t<.25?.5f:t<.6?.92f:1.3f;f wx=1/cosf(e);
  if(m<.32f){p[0]+=m*r;p[1]+=m*g;p[2]+=m*bb;}else{f s=.62f+m*.16f;int R=2+m;for(int y=-R;y<=R;y++)for(int x=-(int)(R*wx+.5f);x<=(int)(R*wx+.5f)&&x<60;x++){int J=j+y,I=((i+x)%W+W)%W;if(J<0||J>=Hh)continue;f d2=(x/wx)*(x/wx)+y*y;f k=m*1.3f*expf(-d2/(2*s*s))+m*.03f/(1+d2);f*z=b+(J*W+I)*3;z[0]+=k*r;z[1]+=k*g;z[2]+=k*bb;}}}
 for(int k=0;k<W*Hh*3;k++)o[k]=q((1-expf(-b[k]*1.28f)));put("sky.raw",o,W*Hh*3);}

/* ---- towering clouds of gas, lit from behind and above, with their own shadows ---- */
#define GX 320
#define GY 400
#define GZ 220
static f *D3,*L1,*L2;static inline f sm(f*g,f x,f y,f z){x=cl(x,0,GX-1.01f);y=cl(y,0,GY-1.01f);z=cl(z,0,GZ-1.01f);int X=x,Y=y,Z=z;x-=X;y-=Y;z-=Z;f*p=g+((size_t)Z*GY+Y)*GX+X;int a=GX,b=GX*GY;return mx(mx(mx(p[0],p[1],x),mx(p[a],p[a+1],x),y),mx(mx(p[b],p[b+1],x),mx(p[b+a],p[b+a+1],x),y),z);}
static void clouds(int v,int N){size_t S=(size_t)GX*GY*GZ;D3=malloc(S*4);L1=malloc(S*4);L2=malloc(S*4);f sd=v*13.7f;
 #pragma omp parallel for schedule(dynamic,2)
 for(int k=0;k<GZ;k++)for(int j=0;j<GY;j++)for(int i=0;i<GX;i++){f x=(i-GX/2)/(f)GX*2,y=(GY/2-j)/(f)GX*2,z=(k-GZ/2)/(f)GX*2; // x -1..1, y -1.25..1.25
  f w=fb(x*1.1f+sd,y*1.1f,z*1.1f,4),w2=fb(x*1.1f,y*1.1f+sd,z*1.1f+5,4);f X=x+w*.55f,Y=y+w2*.4f;f sh;
  if(v==0){sh=1.05f-sqrtf(X*X*4.2f/(1.2f-.5f*Y)+z*z*5)-ss(.55f,1.25f,Y)*1.2f-ss(-.7f,-1.2f,Y)*1.5f;}           // tall thunderhead
  else if(v==1){f r=sqrtf(X*X*1.6f+(Y+.25f)*(Y+.25f)*3.4f+z*z*5);sh=.95f-r;}                                   // wide bank
  else if(v==2){f p1=sqrtf((X+.4f-.2f*Y)*(X+.4f-.2f*Y)*22+z*z*12)+ss(.3f,1.1f,Y)*1.6f,p2=sqrtf((X-.15f-.12f*Y)*(X-.15f-.12f*Y)*30+z*z*14)+ss(.0f,.8f,Y)*1.5f,p3=sqrtf((X-.6f)*(X-.6f)*26+z*z*14)+ss(-.35f,.45f,Y)*1.6f;f base=sqrtf(X*X*.8f+(Y+1.0f)*(Y+1.0f)*8+z*z*6);sh=fmaxf(fmaxf(.85f-p1,.8f-p2),fmaxf(.8f-p3,.75f-base))-ss(-.85f,-1.2f,Y)*1.5f;} // pillars
  else if(v==3){f r=sqrtf(X*X+Y*Y);sh=.55f-fabsf(r-.62f)*3.0f-fabsf(z)*1.2f+w*.5f;}                               // broken ring
  else {f s=Y-.35f*sinf(X*2.4f)-.1f;sh=.55f-fabsf(s)*2.6f-fabsf(z)*1.6f-ss(.65f,1.f,fabsf(X))*1.3f;}               // long wisp
  f bill=0,am=.55f,fr=2.6f;for(int o=0;o<5;o++){bill+=am*(1-cl(wo(X*fr+sd,Y*fr+o*3,z*fr*1.0f+7)*1.15f,0,1));fr*=2.05f;am*=.52f;}
  f fine=fb(X*7+w*3,Y*7,z*7+sd,5);f e=ss(1.f,.82f,fabsf(x))*ss(1.24f,1.02f,fabsf(y))*ss(.68f,.5f,fabsf(z));
  f d=sh*(v>2?.95f:.80f)+bill*(v>2?1.05f:1.5f)-(v>2?.66f:.86f)+fine*(v>2?.9f:.22f);D3[((size_t)k*GY+j)*GX+i]=cl(d*(v>2?1.5f:4.5f),0,1)*e;}
 v3 A={.52f,-.70f,.48f},B={-.80f,.10f,.35f};f sig=v>2?.060f:.19f;
 #pragma omp parallel for schedule(dynamic,2)
 for(int k=0;k<GZ;k++)for(int j=0;j<GY;j++)for(int i=0;i<GX;i++){size_t id=((size_t)k*GY+j)*GX+i;f a=0,b=0;for(int s=1;s<=34;s++){f t=s*(1+s*.09f);a+=sm(D3,i+A.x*t,j+A.y*t,k+A.z*t)*(1+s*.18f);if(s<20)b+=sm(D3,i+B.x*t,j+B.y*t,k+B.z*t)*(1+s*.18f);}
  L1[id]=a*sig;L2[id]=b*sig;}
 uint8_t*o=malloc(N*(size_t)N*4*5/4+16);int NH=N*5/4;
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<NH;j++)for(int i=0;i<N;i++){f X=(i+.5f)/N*GX,Y=(j+.5f)/NH*GY;f T=1,c[3]={0,0,0};f jit=h1(i,j,v);for(f z=jit;z<GZ&&T>.01f;z+=1.f){f d=sm(D3,X,Y,z);if(d<.004f)continue;{f wx=X*.055f,wy=Y*.055f,wz=z*.055f;f er=0,am=.55f;for(int o=0;o<3;o++){er+=am*cl(wo(wx+v*5,wy,wz),0,1);wx*=2.1f;wy*=2.1f;wz*=2.1f;am*=.5f;}er=er*.95f+(fb(X*.12f+v,Y*.12f,z*.12f,4))*.5f;d=cl((d-er*(v>2?.55f:.62f)*(1-d*.75f))*(v>2?1.5f:1.9f),0,1);if(d<=0)continue;}
   f dd=d*(v>2?.085f:.42f);f od=expf(-dd);f a=sm(L1,X,Y,z),b=sm(L2,X,Y,z);
   f ka=expf(-a)*1.05f+expf(-a*.24f)*.36f+expf(-a*.05f)*.05f,kb=expf(-b)*.7f+expf(-b*.3f)*.3f;f pw=1-expf(-d*9);ka*=.45f+.55f*pw; // several bounces, dark powdery edges
   f am=.030f+.035f*(1-Y/GY);f h=Y/GY;f s=(1-od)*T;
   c[0]+=s*(ka*1.62f+kb*.05f+am*.45f+h*h*.10f);c[1]+=s*(ka*1.22f+kb*.20f+am*1.25f+h*h*.03f);c[2]+=s*(ka*.86f+kb*.40f+am*2.7f+h*h*.075f);T*=od;}
  f al=1-T;uint8_t*p=o+(j*(size_t)N+i)*4;for(int k=0;k<3;k++){f z=al>.004f?c[k]/al:0;p[k]=q(z/(1+z*.35f)*1.12f);}p[3]=ql(al);}
 char nm[32];sprintf(nm,"cloud%d.raw",v);put(nm,o,N*(size_t)NH*4);}

/* ---- planet maps: R height, G colour mix, B cloud (or storm) ---- */
static void planet(int ty,int W){int Hh=W/2;uint8_t*o=malloc(W*Hh*3);
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<Hh;j++)for(int i=0;i<W;i++){f a=(i+.5f)/W*2*PI,e=(.5f-(j+.5f)/Hh)*PI;f x=cosf(e)*cosf(a),y=sinf(e),z=cosf(e)*sinf(a);f h=0,g=0,c=0;
  if(ty==0){ // gas giant: latitude jets shear the turbulence into festoons and ovals
   f X=x,Y=y,Z=z;for(int s=0;s<7;s++){f sh=sinf(Y*21+s*.7f)*.035f+sinf(Y*9)*.03f;f ca=cosf(sh),sa=sinf(sh),nx=X*ca-Z*sa,nz=X*sa+Z*ca;X=nx;Z=nz;f k=3.5f+s*2.1f,A=.05f/(1+s*.55f);f u=pn(X*k,Y*k*2.4f,Z*k),v=pn(X*k+7,Y*k*2.4f+3,Z*k),w=pn(X*k,Y*k*2.4f+9,Z*k+5);X+=A*(v-w);Y+=A*.42f*(w-u);Z+=A*(u-v);}
   f storm=0;static const f SS[5][4]={{.6f,-.36f,.13f,1},{2.4f,.29f,.055f,.6f},{3.6f,-.52f,.06f,.7f},{4.4f,-.55f,.045f,.7f},{5.4f,.12f,.05f,.5f}};for(int s=0;s<5;s++){f da=atan2f(sinf(a-SS[s][0]),cosf(a-SS[s][0]))*cosf(e),de=(e-SS[s][1])*1.9f,r=sqrtf(da*da+de*de)/SS[s][2];if(r<1.9f){f sw=(1.9f-r)*3.2f;f an=atan2f(de,da)+sw;f sp=.5f+.5f*sinf(an*2+r*9);storm=fmaxf(storm,ss(1.25f,.4f,r)*(.75f+.25f*sp)*SS[s][3]);Y+=ss(1.9f,.8f,r)*.02f*sinf(an);}}
   f b=.5f+.5f*sinf(Y*17+sinf(Y*7)*1.7f+1);b=b*.72f+.28f*(.5f+.5f*sinf(Y*46+2));f n=fb(X*5,Y*34,Z*5,6),n2=fb(X*22,Y*70,Z*22,4);g=cl(b*.8f+n*.55f+n2*.22f+.08f,0,1);h=.5f+n*.4f+n2*.35f;c=cl(storm+ss(.18f,.5f,n+n2*.4f)*.35f,0,1);}
  if(ty==1||ty==3){f w=fb(x*1.6f+ty*9,y*1.6f,z*1.6f,5),w2=fb(x*1.6f,y*1.6f+5,z*1.6f,5);f X=x+w*.55f,Y=y+w2*.55f,Z=z+w*.3f;f con=fb(X*1.55f+3,Y*1.55f,Z*1.55f,8);f mt=rg(X*3.1f+1,Y*3.1f,Z*3.1f,8);
   if(ty==1){f l=con*1.55f+.02f;h=.46f+l*.55f+ss(.02f,.22f,l)*(mt-.45f)*.42f;g=ss(-.05f,.35f,fb(X*3+9,Y*3,Z*3,6)+.42f*fabsf(y)-.05f);if(h<.47f)g=ss(.2f,.47f,h);
     f q1=fb(x*2.1f+w*1.6f,y*3.4f+20,z*2.1f+w2*1.6f,7),q3=rg(x*3.2f+w*2,y*4.6f+4,z*3.2f,6);c=ss(.03f,.40f,q1+(q3-.5f)*.35f);static const f CY[4][2]={{1.1f,.5f},{3.3f,-.62f},{4.9f,.33f},{5.8f,-.3f}};for(int s=0;s<4;s++){f da=atan2f(sinf(a-CY[s][0]),cosf(a-CY[s][0]))*cosf(e),de=e-CY[s][1],r=sqrtf(da*da+de*de)/.30f;if(r<1){f an=atan2f(de,da)*(CY[s][1]>0?1:-1);f sp=.5f+.5f*sinf(an*2+logf(r+.03f)*5.4f+w*4);f k=ss(1,.35f,r);c=mx(c,cl(powf(sp,1.5f)*1.1f+(q3-.5f)*.3f,0,1)*ss(.03f,.09f,r),k);}}}
   else {f canyon=1-ss(.0f,.055f,fabsf(fb(X*2.1f+30,Y*2.1f,Z*2.1f,6)));f dune=.5f+.5f*sinf((Y*60+fb(X*8,Y*8,Z*8,4)*14));h=.5f+con*.5f+(mt-.5f)*.36f-canyon*.24f+dune*.022f*ss(.1f,-.2f,con);f lay=.5f+.5f*sinf(h*80);g=cl(.45f+con*1.0f+lay*.12f*canyon+(mt-.5f)*.55f-canyon*.35f,0,1);c=ss(.24f,.62f,fb(x*2.5f+w*2,y*6,z*2.5f+4,6))*.6f;}}
  if(ty==2||ty==4){f w=fb(x*2+4,y*2,z*2,6);h=.52f+w*.34f+fb(x*14,y*14,z*14,5)*.10f;g=ss(-.22f,.25f,fb(x*1.3f+8,y*1.3f,z*1.3f,6));
   if(ty==2){f fr=2.4f;for(int s=0;s<6;s++){uint32_t id;f d=wo2(x*fr+s*7+w*.25f,y*fr,z*fr,&id,0);f R=.10f+.34f*powf((id&1023)/1023.f,2);if(((id>>12)&7)<6){f r=d/R;if(r<2.6f){f dep=.20f/(1+s*.75f);f bowl=r<1?(r*r-.85f)*1.1f:0,rim=expf(-powf((r-1.f)*4.2f,2))*.42f;f peak=(R>.25f&&s<3)?expf(-r*r*42)*.45f:0;h+=dep*(bowl+rim+peak);if(((id>>16)&15)==1&&s<4){f an=h1(id&511,(int)(atan2f(y,x+z)*18),s);g+=ss(2.6f,.6f,r)*.5f*(.4f+an);}}}fr*=1.85f;}g=cl(g*.8f+fb(x*26,y*26,z*26,4)*.35f,0,1);}
   else {f cr=0;for(int s=0;s<5;s++){f k=1.2f+s*1.15f;f n=fabsf(fb(x*k+s*9+w*.5f,y*k*1.2f+s*4,z*k+s*2,6));f l=1-ss(0,.016f+.007f*s,n);h-=l*.06f;h+=(ss(.05f,.02f,n)-l)*.035f;cr=fmaxf(cr,l*(1-.13f*s));}g=cl(cr*.95f+ss(.0f,.5f,w)*.35f,0,1);}
   c=0;}
  uint8_t*p=o+(j*W+i)*3;p[0]=ql(h);p[1]=ql(g);p[2]=ql(c);}
 char nm[32];sprintf(nm,"pl%d.raw",ty);put(nm,o,W*Hh*3);}
int main(int n,char**a){char*w=a[1];int k=n>2?atoi(a[2]):0;if(!strcmp(w,"gal"))gspiral(k?k:2048);if(!strcmp(w,"gals"))gatlas();if(!strcmp(w,"sky"))milky(k?k:4096);if(!strcmp(w,"cloud"))clouds(k,n>3?atoi(a[3]):768);if(!strcmp(w,"pl"))planet(k,n>3?atoi(a[3]):2048);}
