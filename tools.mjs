// finds ffmpeg and the headless browser on this computer (setup.mjs installs what is missing)
import fs from"fs";import path from"path";import os from"os";import{execFileSync,spawn}from"child_process";import{createRequire}from"module";
const here=path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,"$1")),rq=createRequire(import.meta.url);export const DIR=decodeURIComponent(here);
const works=x=>{try{execFileSync(x,["-version"],{stdio:"ignore"});return true}catch{return false}};
export const ffmpeg=()=>{if(process.env.FFMPEG)return process.env.FFMPEG;if(works("ffmpeg"))return"ffmpeg";try{const f=rq("ffmpeg-static");if(f&&works(f))return f}catch{}return null};
const walk=(d,n=6)=>{if(n<0||!fs.existsSync(d))return null;for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){const r=walk(p,n-1);if(r)return r}else if(/^chrome-headless-shell(\.exe)?$/.test(e.name))return p}return null};
export const browser=()=>process.env.SHELL_EXE||walk(path.join(DIR,"chrome"))||null;
export const gpuArgs=()=>[os.platform()==="win32"?"--use-angle=d3d11":os.platform()==="darwin"?"--use-angle=metal":"--use-angle=vulkan","--enable-gpu","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox","--force_high_performance_gpu"];

// ffmpeg fed through stdin. "done" rejects if it cannot start, is killed, or exits with an error.
export const ffRun=args=>{const p=spawn(ffmpeg(),args,{stdio:["pipe","ignore","pipe"]});let log="";p.stderr.on("data",d=>log=(log+d).slice(-4000));
const done=new Promise((ok,no)=>{p.on("error",e=>no(Error("ffmpeg could not start: "+e.message)));p.on("close",(code,sig)=>code===0?ok():no(Error(`ffmpeg failed (${sig?"signal "+sig:"exit code "+code})\n${args.join(" ")}\n${log}`)))});
done.catch(()=>{}); // the error is raised where "done" is awaited
p.stdin.on("error",()=>{}); // broken pipe: the exit status tells why
const write=async d=>{if(!p.stdin.write(d))await Promise.race([new Promise(k=>p.stdin.once("drain",k)),done])};
return{write,end:d=>{p.stdin.end(d);return done}}};
