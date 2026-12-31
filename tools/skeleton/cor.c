// Centres of rotation (Le and Hodgins, "Real-time skeletal skinning with optimized centers of rotation", 2016): for each point, the mean of the body's surface weighted by how alike its joint weights are.
#include <math.h>
void cor(int nv,int nt,int nb,const float*wv,const float*wt,const float*ct,const float*area,float*out){ const float s=1.f/(0.1f*0.1f);
  for(int v=0;v<nv;v++){ const float*a=wv+v*nb; int id[8],m=0; for(int b=0;b<nb&&m<8;b++) if(a[b]>1e-3f) id[m++]=b; double X=0,Y=0,Z=0,S=0; if(m>1) for(int t=0;t<nt;t++){ const float*w=wt+t*nb; float q=0; for(int i=0;i<m;i++) for(int k=i+1;k<m;k++){ float p=w[id[i]]*w[id[k]]; if(p<1e-6f) continue; float d=w[id[i]]*a[id[k]]-w[id[k]]*a[id[i]]; q+=2*p*a[id[i]]*a[id[k]]*expf(-d*d*s); } q*=area[t]; X+=q*ct[t*3]; Y+=q*ct[t*3+1]; Z+=q*ct[t*3+2]; S+=q; }
    if(S>1e-9){ out[v*4]=X/S; out[v*4+1]=Y/S; out[v*4+2]=Z/S; out[v*4+3]=1; } else out[v*4+3]=0; } }
