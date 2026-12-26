// Recherche de systèmes réduits : méthode matricielle + symétries + recherche locale pondérée (couverture d'ensembles).
// Chaque match est une colonne d'un groupe G = Z3^a x Z2^b ; on cherche un petit ensemble S tel que S + boule = G.
// clang -O3 -o couvrir couvrir.c ; ./couvrir triples doubles perte taille_à_battre objectif secondes graine
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <stdint.h>
typedef uint64_t u64;
static u64 g; static inline u64 rnd(void){ g^=g<<13; g^=g>>7; g^=g<<17; return g*0x2545F4914F6CDD1DULL>>16; }
static inline int al(int n){ return (int)(rnd()%(u64)n); }
static double now(void){ struct timespec t; clock_gettime(CLOCK_MONOTONIC,&t); return t.tv_sec+t.tv_nsec*1e-9; }
static int p3[12]; static uint8_t T3[243][243];
static inline int add3(int x,int y){ return T3[x%243][y%243]+243*(int)T3[x/243][y/243]; }
#define QM 20000
static int a,b,A,B,Q; static inline int add(int x,int y){ return add3(x%A,y%A)+A*((x/A)^(y/A)); }
static int M3[10],M2[14]; // images des vecteurs de base
static int ap3(const int*m,int x){ int s=0; for(int i=0;i<a;i++){ int c=x%3; x/=3; if(c) s=add3(s,m[i]); if(c==2) s=add3(s,m[i]); } return s; }
static int ap2(const int*m,int x){ int s=0; for(int i=0;i<b;i++) if(x>>i&1) s^=m[i]; return s; }
static int ordre(const int*m,int k,int tern,int max){ int c[14]; for(int i=0;i<k;i++) c[i]=tern?p3[i]:1<<i; for(int o=1;o<=max;o++){ int ok=1; for(int i=0;i<k;i++){ c[i]=tern?ap3(m,c[i]):ap2(m,c[i]); if(c[i]!=(tern?p3[i]:1<<i)) ok=0; } if(ok) return o; } return 0; }
// matrice inversible au hasard, ramenée à un ordre petit
static void auto_(int*m,int k,int tern,int plein,int*ordr){
  int id=al(4)==0; for(int i=0;i<k;i++) m[i]=tern?p3[i]:1<<i; *ordr=1; if(id||!k) return;
  if(plein){ int pr[14]; for(int i=0;i<k;i++) pr[i]=i; for(int i=k-1;i>0;i--){ int j=al(i+1),t=pr[i]; pr[i]=pr[j]; pr[j]=t; } for(int i=0;i<k;i++) m[i]=tern?p3[pr[i]]*(al(3)?1:2):1<<pr[i]; }
  else for(int i=0;i<k;i++) m[i]=1+al((tern?A:B)-1);
  int o=ordre(m,k,tern,3000); if(!o){ for(int i=0;i<k;i++) m[i]=tern?p3[i]:1<<i; return; }
  int dv[64],nd=0; for(int q=2;q<=o&&q<=13;q++) if(o%q==0) dv[nd++]=q; if(!nd){ for(int i=0;i<k;i++) m[i]=tern?p3[i]:1<<i; return; }
  int q=dv[al(nd)],e=o/q,r[14]; for(int i=0;i<k;i++){ int x=tern?p3[i]:1<<i; for(int j=0;j<e;j++) x=tern?ap3(m,x):ap2(m,x); r[i]=x; } memcpy(m,r,sizeof(int)*k); *ordr=q;
}
static int rang(const int*c,int n,int tern,int k){ // taille du sous-groupe engendré = tout ?
  static uint8_t v[20000]; static int f[20000]; int N=tern?p3[k]:1<<k,nf=1; memset(v,0,N); v[0]=1; f[0]=0;
  for(int i=0;i<n;i++) if(!v[c[i]]){ int m=nf; for(int j=0;j<m;j++){ int x=f[j]; for(int q=1;q<(tern?3:2);q++){ x=tern?add3(x,c[i]):x^c[i]; if(!v[x]){ v[x]=1; f[nf++]=x; } } } } return nf==N; }
static int tirer(const int*m,int k,int tern,int n,int*out,int plein){
  if(!k){ for(int i=0;i<n;i++) out[i]=0; return 1; }
  if(n==k){ for(int i=0;i<k;i++) out[i]=tern?p3[i]:1<<i; if(plein) return 1; }
  int N=tern?p3[k]:1<<k;
  for(int e=0;e<60;e++){ int c=0; for(int s=0;s<80&&c<n;s++){ int o[64],l=0,x=1+al(N-1),x0=x,ok=1; do{ if(l>=n-c){ ok=0; break; } o[l++]=x; x=tern?ap3(m,x):ap2(m,x); if(tern&&x==add3(x0,x0)) break; }while(x!=x0); if(!ok) continue;
      if(al(12)) for(int i=0;i<c&&ok;i++) if(out[i]==o[0]||(tern&&out[i]==add3(o[0],o[0]))) ok=0; if(!ok) continue; memcpy(out+c,o,l*sizeof(int)); c+=l; }
    if(c==n&&rang(out,n,tern,k)) return 1; } return 0; }
static int boule(const int*c,int n,int t,int r,int*S){ static uint8_t v[4][QM]; for(int i=0;i<=r;i++) memset(v[i],0,Q); v[0][0]=1; static int l[4][QM]; int nl[4]={1,0,0,0}; l[0][0]=0;
  for(int i=0;i<n;i++) for(int k=r;k>0;k--){ int m=nl[k-1]; for(int j=0;j<m;j++){ int x=l[k-1][j]; for(int q=1;q<(i<t?3:2);q++){ x=add(x,c[i]); if(!v[k][x]){ v[k][x]=1; l[k][nl[k]++]=x; } } } }
  int s=0; for(int x=0;x<Q;x++) if(v[0][x]||v[1][x]||(r>1&&v[2][x])||(r>2&&v[3][x])) S[s++]=x; return s; }

static int R,*st,*cv,*rst,*rc; static int orb[QM],rep[QM],poids[QM];
static int nb[QM],in[QM],sol[QM],pos[QM],ns,un[QM],pu[QM],nu; static long long w[QM],sc[QM]; static int ts[QM];
static void aj(int c){ in[c]=1; pos[c]=ns; sol[ns++]=c; sc[c]=0; for(int i=st[c];i<st[c+1];i++){ int u=cv[i]; if(nb[u]==0){ int p=pu[u],l=un[--nu]; un[p]=l; pu[l]=p; for(int j=rst[u];j<rst[u+1];j++) if(rc[j]!=c) sc[rc[j]]-=w[u]; sc[c]+=w[u]; } else if(nb[u]==1){ for(int j=rst[u];j<rst[u+1];j++) if(rc[j]!=c&&in[rc[j]]){ sc[rc[j]]-=w[u]; break; } } nb[u]++; } }
static void ot(int c){ in[c]=0; int l=sol[--ns]; sol[pos[c]]=l; pos[l]=pos[c]; sc[c]=0; for(int i=st[c];i<st[c+1];i++){ int u=cv[i]; nb[u]--; if(nb[u]==0){ pu[u]=nu; un[nu++]=u; for(int j=rst[u];j<rst[u+1];j++) if(rc[j]!=c) sc[rc[j]]+=w[u]; sc[c]+=w[u]; } else if(nb[u]==1){ for(int j=rst[u];j<rst[u+1];j++) if(rc[j]!=c&&in[rc[j]]){ sc[rc[j]]+=w[u]; break; } } } }

int main(int n_,char**v){
  int t=atoi(v[1]),d=atoi(v[2]),r=atoi(v[3]),cible=atoi(v[4]),but=atoi(v[5]); double fin=now()+atof(v[6]); g=0x9E3779B97F4A7C15ULL*(atoi(v[7])+1)+t*131+d*17+r; for(int i=0;i<20;i++) rnd();
  p3[0]=1; for(int i=1;i<12;i++) p3[i]=3*p3[i-1];
  for(int x=0;x<243;x++) for(int y=0;y<243;y++){ int s=0; for(int i=0;i<5;i++) s+=((x/p3[i]%3+y/p3[i]%3)%3)*p3[i]; T3[x][y]=s; }
  double tot=1; for(int i=0;i<t;i++) tot*=3; for(int i=0;i<d;i++) tot*=2; int n=t+d;
  int F[200][2],nf=0; for(int i=0;i<=t&&i<=9;i++) for(int j=0;j<=d&&j<=13;j++){ double q=(double)p3[i]*(1<<j); if(q<4||q>QM-1) continue; if((!i&&t)&&(j<2)) continue; double idx=tot/q; if((cible-1)/idx<1) continue; F[nf][0]=i; F[nf++][1]=j; }
  if(!nf) return 0;
  static int S[QM],S1[QM]; int col[16],bc[16]; int cap=0; st=malloc(sizeof(int)*(QM+1)); rst=malloc(sizeof(int)*(QM+1)); cv=rc=NULL;
  while(now()<fin&&cible>but){
    int f=al(nf); a=F[f][0]; b=F[f][1]; A=p3[a]; B=1<<b; Q=A*B; double idx=tot/Q; int Mt=(int)((cible-1)/idx+1e-9); if(Mt<1) continue;
    // on préfère les découpages où l'objectif tombe juste
    int Mb=(int)(but/idx+1e-9); if(Mb<1&&al(4)) continue; if(Q>4000&&al(3)) continue;
    int o3,o2,pl3=a==t,pl2=b==d; auto_(M3,a,1,pl3,&o3); auto_(M2,b,0,pl2,&o2);
    int nS=0,ess=8+al(60); if(Q>3000) ess=4+al(8);
    for(int e=0;e<ess;e++){ if(!tirer(M3,a,1,t,col,pl3)||!tirer(M2,b,0,d,col+t,pl2)) break; for(int i=0;i<d;i++) col[t+i]*=A; int m=boule(col,n,t,r,S1); if(m>nS){ nS=m; memcpy(S,S1,m*sizeof(int)); memcpy(bc,col,sizeof(col)); } if(pl3&&pl2) break; }
    if(!nS||(double)Mt*nS<Q*1.0) continue;
    int c3=0,c2=0; if(al(2)){ c3=al(A); c2=al(B); }
    static int im[QM]; for(int x=0;x<Q;x++) im[x]=add3(ap3(M3,x%A),c3)+A*(ap2(M2,x/A)^c2);
    memset(orb,-1,sizeof(int)*Q); R=0; for(int x=0;x<Q;x++) if(orb[x]<0){ int y=x,l=0; do{ orb[y]=R; l++; y=im[y]; }while(y!=x); rep[R]=x; poids[R++]=l; }
    if(R<2||(long long)R*nS>60000000LL) continue;
    if(R*nS>cap){ cap=R*nS; cv=realloc(cv,sizeof(int)*cap); rc=realloc(rc,sizeof(int)*cap); }
    static int vu[QM]; memset(vu,-1,sizeof(int)*R); int k=0; for(int c=0;c<R;c++){ st[c]=k; for(int i=0;i<nS;i++){ int u=orb[add(rep[c],S[i])]; if(vu[u]!=c){ vu[u]=c; cv[k++]=u; } } } st[R]=k;
    memset(rst,0,sizeof(int)*(R+1)); for(int i=0;i<k;i++) rst[cv[i]+1]++; for(int i=0;i<R;i++) rst[i+1]+=rst[i]; static int cu[QM]; memcpy(cu,rst,sizeof(int)*R); for(int c=0;c<R;c++) for(int i=st[c];i<st[c+1];i++) rc[cu[cv[i]]++]=c;
    for(int i=0;i<R;i++){ nb[i]=in[i]=0; w[i]=1; ts[i]=0; un[i]=i; pu[i]=i; sc[i]=st[i+1]-st[i]; } nu=R; ns=0; int cout=0;
    while(nu){ int u=un[al(nu)],bx=-1,e=0; for(int j=rst[u];j<rst[u+1];j++){ int c=rc[j]; if(bx<0||sc[c]*poids[bx]>sc[bx]*poids[c]){ bx=c; e=1; } else if(sc[c]*poids[bx]==sc[bx]*poids[c]&&al(++e)==0) bx=c; } aj(bx); cout+=poids[bx]; }
    int best=1<<30; long it=0,der=0; double moy=(double)k/R; long lim=(long)(4e8/(moy*moy+20*Mt/(k/(double)R>50?3:1)+200)); if(lim>400000) lim=400000; if(al(8)==0) lim*=6;
    int tab=-1;
    for(;;){ it++;
      while(!nu){ if(cout<best){ best=cout; der=it; if(best<=Mt){ cible=(int)(best*idx+0.5); Mt=(int)((cible-1)/idx+1e-9); printf("{\"cle\":\"%d,%d,%d\",\"n\":%d,\"a\":%d,\"c\":[",t,d,r,cible,a); for(int i=0;i<n;i++) printf("%s%d",i?",":"",bc[i]); printf("],\"s\":["); int pr=1; for(int x=0;x<Q;x++) if(in[orb[x]]){ printf("%s%d",pr?"":",",x); pr=0; } printf("]}\n"); fflush(stdout); if(cible<=but) return 0; } }
        int bx=sol[0]; for(int i=1;i<ns;i++){ int c=sol[i]; if(sc[c]*poids[bx]<sc[bx]*poids[c]) bx=c; } cout-=poids[bx]; ot(bx); }
      if(it-der>lim||((it&255)==0&&now()>fin)) break;
      int bx=-1; for(int i=0;i<ns;i++){ int c=sol[i]; if(c==tab) continue; if(bx<0){ bx=c; continue; } long long x=sc[c]*poids[bx],y=sc[bx]*poids[c]; if(x<y||(x==y&&ts[c]<ts[bx])) bx=c; }
      if(bx<0) break; cout-=poids[bx]; ot(bx); ts[bx]=it; int sorti=bx;
      int u=un[al(nu)]; bx=-1; for(int j=rst[u];j<rst[u+1];j++){ int c=rc[j]; if(c==sorti||cout+poids[c]>=best) continue; if(bx<0){ bx=c; continue; } long long x=sc[c]*poids[bx],y=sc[bx]*poids[c]; if(x>y||(x==y&&ts[c]<ts[bx])) bx=c; }
      if(bx>=0){ aj(bx); cout+=poids[bx]; ts[bx]=it; tab=bx; }
      for(int i=0;i<nu;i++){ int q=un[i]; w[q]++; for(int j=rst[q];j<rst[q+1];j++) sc[rc[j]]++; }
    }
  }
}
