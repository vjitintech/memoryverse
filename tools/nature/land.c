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


#define N 1024
static f *hh,*fl_,*wr; 
static inline f HT(f x,f y){x=cl(x,0,N-1.01f);y=cl(y,0,N-1.01f);int X=x,Y=y;x-=X;y-=Y;f*p=hh+Y*N+X;return mx(mx(p[0],p[1],x),mx(p[N],p[N+1],x),y);}
static double rs(unsigned*s){*s=*s*1664525u+1013904223u;return (*s>>8)/16777216.0;}
/* rain wears the land down: each drop carries soil downhill and leaves it where it slows */
static void rain(int drops,f K){
 int R=3;f w[49],sum=0;for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){f d=sqrtf(i*i+j*j);f v=fmaxf(0,R-d);w[(j+R)*7+i+R]=v;sum+=v;}for(int i=0;i<49;i++)w[i]/=sum;
 unsigned sd=7;for(int n=0;n<drops;n++){f x=rs(&sd)*(N-3)+1,y=rs(&sd)*(N-3)+1,dx=0,dy=0,sp=1,wa=1,se=0;
  for(int k=0;k<70;k++){int X=x,Y=y;f u=x-X,v=y-Y;f*p=hh+Y*N+X;f h00=p[0],h10=p[1],h01=p[N],h11=p[N+1];f gx=(h10-h00)*(1-v)+(h11-h01)*v,gy=(h01-h00)*(1-u)+(h11-h10)*u,h=h00*(1-u)*(1-v)+h10*u*(1-v)+h01*(1-u)*v+h11*u*v;
   dx=dx*.06f-gx*.94f;dy=dy*.06f-gy*.94f;f l=sqrtf(dx*dx+dy*dy);if(l<1e-7f)break;dx/=l;dy/=l;f nx=x+dx,ny=y+dy;if(nx<4||ny<4||nx>N-5||ny>N-5)break;f nh=HT(nx,ny),dh=nh-h;f cap=fmaxf(-dh,.0007f)*sp*wa*5.f;fl_[Y*N+X]+=wa*.02f;
   if(se>cap||dh>0){f dep=dh>0?fminf(dh,se):(se-cap)*.30f;se-=dep;p[0]+=dep*(1-u)*(1-v);p[1]+=dep*u*(1-v);p[N]+=dep*(1-u)*v;p[N+1]+=dep*u*v;}
   else{f er=fminf((cap-se)*.30f*K,-dh);for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){f q=w[(j+R)*7+i+R]*er;hh[(Y+j)*N+X+i]-=q;wr[(Y+j)*N+X+i]+=q;}se+=er;}
   sp=sqrtf(fmaxf(.01f,sp*sp-dh*4));wa*=.985f;x=nx;y=ny;}}}
int main(int c,char**a){int ty=atoi(a[1]);hh=calloc(N*N,4);fl_=calloc(N*N,4);wr=calloc(N*N,4);
 /* height in 0..1 = 0..600 m; sea at .10; the land is 2400 m across, z grows downwards in the picture */
 #pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){f x=(i-N/2)/(f)(N/2),z=(j-N/2)/(f)(N/2),r=sqrtf(x*x+z*z);f sd=ty*17.3f;f w=fb(x*1.5f+sd,z*1.5f,1,4),w2=fb(x*1.5f,z*1.5f+sd,5,4);f X=x+w*.35f,Z=z+w2*.35f;f h=0;
  f big=rg(X*1.7f+sd,Z*1.7f,3,8),fi=fb(X*7,Z*7,sd,7);
  if(ty==0){ // fjord: deep water between steep white mountains
   f ch=fabsf(X+.10f*sinf(Z*4)+.02f);f wall=ss(.09f,.62f,ch+fi*.05f);f end=ss(-.62f,-1.0f,Z);wall=fmaxf(wall,end*.9f);h=.035f+wall*(.18f+big*.78f)+fi*.05f*wall;}
  if(ty==1){ // forest valley with a river, blue ridges behind
   f riv=fabsf(X-.13f*sinf(Z*5.5f)-.03f);h=.108f+ss(.0f,.05f,riv)*.018f-ss(.030f,.0f,riv)*.03f+ss(.08f,.75f,riv)*(.10f+big*.26f)+ss(.45f,1.f,r)*(.05f+big*.46f)+fi*.035f*ss(.03f,.25f,riv);}
  if(ty==2){ // wide warm plain with lakes and flat-topped mountains
   f m=ss(.42f,.60f,big*.75f+fi*.18f)*ss(.34f,.62f,r);f t=m*.42f;t=t*.7f+.3f*floorf(t*22)/22;h=.112f+fi*.045f*ss(.04f,.3f,r)+t+ss(.3f,1.f,r)*.05f;f lk=ss(.16f,.05f,sqrtf((X-.02f)*(X-.02f)*2.2f+(Z+.20f)*(Z+.20f)));h-=lk*.04f;}
  if(ty==3){ // island volcano across a bay
   f cx=x-.02f,cz=z+.50f,q=sqrtf(cx*cx+cz*cz)+w*.05f+fi*.03f;f co=powf(cl(1-q/.62f,0,1),1.75f)*1.02f;f cr=ss(.085f,.03f,q);h=.02f+co*(.93f+big*.12f)-cr*.17f+ss(.62f,.2f,q)*(big*.09f+fi*.06f);h+=ss(.80f,1.0f,fabsf(x))*big*.35f;}
  hh[j*N+i]=h;}
 f*h0=malloc(N*N*4);memcpy(h0,hh,N*N*4);rain(ty==3?420000:700000,ty==2?.5f:1.f);
 #pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){f x=i/(f)N,z=j/(f)N;hh[j*N+i]+=fb(x*90,z*90,ty,4)*.0022f+rg(x*46,z*46,ty,4)*.004f*ss(.14f,.3f,hh[j*N+i]);}
 if(ty==1)for(int j=0;j<N;j++)for(int i=0;i<N;i++){f x=(i-N/2)/(f)(N/2),z=(j-N/2)/(f)(N/2);f w=fb(x*1.5f+17.3f,z*1.5f,1,4),w2=fb(x*1.5f,z*1.5f+17.3f,5,4);f X=x+w*.35f,Z=z+w2*.35f;f riv=fabsf(X-.13f*sinf(Z*5.5f)-.03f);f k=ss(.060f,.018f,riv+fb(x*20,z*20,3,4)*.012f);hh[j*N+i]=mx(hh[j*N+i],fminf(hh[j*N+i],.088f),k);}
 uint8_t*o=malloc(N/2*N/2*3),*m=malloc(N*N*3);
 for(int j=0;j<N/2;j++)for(int i=0;i<N/2;i++){f h=0,q=0;for(int k=0;k<4;k++){int id=(j*2+k/2)*N+i*2+k%2;h+=hh[id]/4;q+=fl_[id]/4;}int v=cl(h,0,1)*65535;uint8_t*p=o+(j*N/2+i)*3;p[0]=v>>8;p[1]=v&255;p[2]=((int)(cl(1-expf(-q*.9f),0,1)*15.9f))*17;}
 char nm[32];sprintf(nm,"h%d.raw",ty);put(nm,o,N/2*N/2*3);
 #pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){f e=2400.f/N/600.f;int x0=i?i-1:0,x1=i<N-1?i+1:i,y0=j?j-1:0,y1=j<N-1?j+1:j;f gx=(hh[j*N+x1]-hh[j*N+x0])/((x1-x0)*e),gz=(hh[y1*N+i]-hh[y0*N+i])/((y1-y0)*e);f l=1/sqrtf(1+gx*gx+gz*gz);f oc=0;for(int d=0;d<10;d++){f ca=cosf(d*.6283f),sa=sinf(d*.6283f),mxs=0;for(int s=1;s<14;s++){f t=s*(1.f+s*.55f);f q=(HT(i+ca*t,j+sa*t)-hh[j*N+i])/(t*e);if(q>mxs)mxs=q;}oc+=1-mxs/sqrtf(1+mxs*mxs);}uint8_t*p=m+(j*N+i)*3;p[0]=ql(-gx*l*.5f+.5f);p[1]=ql(-gz*l*.5f+.5f);p[2]=ql(oc/10);}
 sprintf(nm,"m%d.raw",ty);put(nm,m,N*N*3);}
