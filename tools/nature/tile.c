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


static f tp(f x,f y,int per,int o,int k,int rid){f s=0,a=.5;for(int i=0;i<o;i++){f X=x*per,Y=y*per;f u=X/per*6.2831853f,v=Y/per*6.2831853f;f R=per/6.2831853f;/* torus */f n=0;{f px=cosf(u)*R,py=sinf(u)*R,pz=cosf(v)*R,pw=sinf(v)*R;n=.5f*(pn(px+k,py,pz)+pn(py+9,pw+k,pz*.7f+px*.7f));}s+=a*(rid?1-fabsf(n)*2.2f:n);per*=2;a*=.55f;}return s;}
int main(){int S=1024;uint8_t*o=malloc(S*S*3);
#pragma omp parallel for
for(int j=0;j<S;j++)for(int i=0;i<S;i++){f x=i/(f)S,y=j/(f)S;uint8_t*p=o+(j*S+i)*3;p[0]=ql(tp(x,y,6,7,3,1)*1.05f-.05f);p[1]=ql(tp(x,y,14,6,31,0)*1.5f+.5f);p[2]=ql(tp(x,y,40,5,77,0)*1.6f+.5f);}put("tile.raw",o,S*S*3);}