import{Film,load}from"./gl.js";
const Q=new URLSearchParams(location.search),W=+Q.get("w"),H=+Q.get("h");
const QUALITY=Number(Q.get("q")??1)||1;
await load(await(await fetch("/bake/list.json")).json());
const F=new Film(W,H,QUALITY);
const{build}=await import(Q.get("m")||"./starter.js");
const D=await build(F);
const GD=Q.get("ng")?{}:(await import("./grade.js").catch(()=>({}))).default??{};
F.grade=(t,s)=>{
 const L=GD[s.t0.toFixed(2)];
 if(!L)return null;
 let i=0;
 while(i<L.length-1&&L[i+1][0]<=t)i++;
 const a=L[i],b=L[Math.min(i+1,L.length-1)],u=b===a?0:Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));
 return a.slice(1).map((v,k)=>v+(b[k+1]-v)*u)
};

// Stage timers. They only measure when a frame is asked for with timing on.
// Reading 1 pixel after a pass makes the GPU finish it, so the time lands on the right stage.
const R=F.r,gl=R.getContext(),render=R.render.bind(R);
let T=null,last=0;
const mark=n=>{const now=performance.now();T[n]=(T[n]??0)+now-last;last=now};
R.render=(scene,cam)=>{
 if(!T)return render(scene,cam);
 mark("scene");
 render(scene,cam);
 const t=R.getRenderTarget(),m=scene===F.fs?F.fsq.material:null,shadow=t===F.sun||F.sky.includes(t);
 const name=m?(m===F.pAdd?"accumulate":m===F.pFin?"composite":"bloom"):t===F.sun?"sunShadow":shadow?"skyShadow":"camera";
 const float=!!t&&!shadow;
 gl.readPixels(0,0,1,1,gl.RGBA,float?gl.FLOAT:gl.UNSIGNED_BYTE,float?new Float32Array(4):new Uint8Array(4));
 mark(name);
};

const draw=t=>{
 const s=D.shots.find(s=>t+.002>=s.t0&&t+.002<s.t1)??D.shots.at(-1);
 F.overlay=D.overlay;
 D.enter(s,t);
 const N=s.N;
 s.N=QUALITY<=0.3?1:QUALITY<=0.6?2:Math.max(6,Math.round((N??32)*QUALITY));
 F.frame(t,s);
 s.N=N;
};

// Some effects (comet tail and halo) aim at the camera that was used last.
// So when this page jumps to a frame, it first draws the frame before it and throws it away.
let drawn=null;
window.shot=async(t,url,timing)=>{
 const i=Math.round(t*24),T0=performance.now();
 T=null;
 const warm=i>0&&drawn!==i-1&&drawn!==i;
 if(warm)draw((i-1)/24);
 const times={};
 if(warm&&timing)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 if(warm)times.warmup=performance.now()-T0;
 T=timing?times:null;
 last=performance.now();
 draw(t);
 drawn=i;
 if(T)mark("scene");
 const px=F.pixels();
 if(T)mark("readPixels");
 const res=await fetch(url,{method:"POST",body:px});
 if(!res.ok)throw Error("frame upload failed: "+res.status+" "+await res.text());
 if(T)mark("transfer");
 T=null;
 return times;
};
window.gpu=()=>{
 const e=gl.getExtension("WEBGL_debug_renderer_info");
 return gl.getParameter(e?e.UNMASKED_VENDOR_WEBGL:gl.VENDOR)+" | "+gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
};
window.ready=true;
