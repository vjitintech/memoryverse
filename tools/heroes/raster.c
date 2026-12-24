#include <math.h>
#include <stdlib.h>
// interpolate K floats per corner over UV triangles; id buffer marks coverage
void raster(int n,const float*uv,const float*at,int K,int W,float*out,unsigned char*cov){
 for(int i=0;i<n;i++){const float*u=uv+i*6;float x[3],y[3];for(int k=0;k<3;k++){x[k]=u[k*2]*W;y[k]=(1-u[k*2+1])*W;}
  float d=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(d)<1e-9)continue;
  int x0=fmaxf(0,floorf(fminf(x[0],fminf(x[1],x[2]))-1)),x1=fminf(W-1,ceilf(fmaxf(x[0],fmaxf(x[1],x[2]))+1)),y0=fmaxf(0,floorf(fminf(y[0],fminf(y[1],y[2]))-1)),y1=fminf(W-1,ceilf(fmaxf(y[0],fmaxf(y[1],y[2]))+1));
  for(int Y=y0;Y<=y1;Y++)for(int X=x0;X<=x1;X++){float px=X+.5f,py=Y+.5f;float b=((px-x[0])*(y[2]-y[0])-(x[2]-x[0])*(py-y[0]))/d,c=((x[1]-x[0])*(py-y[0])-(px-x[0])*(y[1]-y[0]))/d,a=1-b-c;
   float e=-.02f;if(a<e||b<e||c<e)continue;long q=(long)Y*W+X;for(int k=0;k<K;k++)out[q*K+k]=a*at[(i*3)*K+k]+b*at[(i*3+1)*K+k]+c*at[(i*3+2)*K+k];cov[q]=1;}}}
static float h3(int x,int y,int z){unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u;h=(h^(h>>13))*1274126177u;return ((h^(h>>16))&0xffffff)/16777215.f;}
void noise(long n,const float*p,float s,float*o){
#pragma omp parallel for
 for(long i=0;i<n;i++){float x=p[i*3]*s+100,y=p[i*3+1]*s+100,z=p[i*3+2]*s+100;int X=floorf(x),Y=floorf(y),Z=floorf(z);x-=X;y-=Y;z-=Z;float u=x*x*(3-2*x),v=y*y*(3-2*y),w=z*z*(3-2*z);
#define L(a,b,t) ((a)+((b)-(a))*(t))
 o[i]=L(L(L(h3(X,Y,Z),h3(X+1,Y,Z),u),L(h3(X,Y+1,Z),h3(X+1,Y+1,Z),u),v),L(L(h3(X,Y,Z+1),h3(X+1,Y,Z+1),u),L(h3(X,Y+1,Z+1),h3(X+1,Y+1,Z+1),u),v),w);}}
