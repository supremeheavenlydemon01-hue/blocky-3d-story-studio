// NEVER CUT THE LINE IN FRONT OF JAMES. 70 s, 1080x1920, 24 fps.
// Each storyboard shot plays a moment of the engine's example film, re-timed.
// To change a shot: edit its row. [start, end, source start, source end] in seconds.
import{build as base}from"./film_example.js";import{make,w,g,hr}from"./captions.js";
const CUTS=[
 [0,3,1.10,2.44],[3,5,2.48,3.52],[5,8,5.52,6.48],          // town, James, queue
 [8,11,6.52,8.30],[11,14,9.23,10.60],[14,17,10.65,12.55],  // king, pushes in, warning
 [17,20,22.30,23.85],                                      // James looks
 [20,23,23.90,25.72],[23,27,25.77,26.98],[27,31,31.77,33.55], // glow, comet, impact
 [31,34,37.52,39.72],[34,38,41.10,43.85],                  // foot, giant
 [38,39.5,43.90,45.45],[39.5,40.75,39.77,41.05],[40.75,42,45.52,46.95], // panic
 [42,45,47.02,48.12],[45,47,50.85,51.55],[47,50,28.77,31.72], // move, take-off, jump
 [50,54,51.60,54.40],                                      // airborne
 [54,54.667,54.47,54.47],[54.667,55.333,54.51,54.51],[55.333,56,54.55,54.55], // ink frames
 [56,59,53.00,54.40],[59,61,54.60,56.00],[61,64,56.00,57.23], // charge, punch, collapse
 [64,67,57.27,59.70],[67,69,66.25,68.35],                  // landing, king at the end
 [69,69.6,2.48,3.00],[69.6,70,1.10,1.10]];                 // James, back to first picture
const CAP=[[0,3,[g("IN THIS TOWN...",104)],380],[3,5,[w("NEVER CUT THE LINE",80)],380],[5,8,[w("IN FRONT OF JAMES.",80)],380],
 [8,11.5,[g("MOVE! I'M THE KING!",90)]],[14,17,[w("BIG MISTAKE.")]],[18,20,[w("HE WAS WARNED.")]],[22,25,[w("WHAT IS THAT?!")]],
 [28,31,[w("SOMETHING JUST LANDED...",74)]],[34,37.5,[g("THE ICE GIANT.",110)]],[38.3,41.5,[g("EVERYONE RUN!",110)]],
 [42.3,45,[w("JAMES FINALLY MOVED.",80)]],[50,52.5,[hr("TOO LATE.",128)]],[56,59,[hr("ONE PUNCH.",128)]],
 [62,64,[w("PROBLEM SOLVED.")]],[67,69,[w("BACK OF THE LINE.")]]];
export async function build(F){
 const src=(await base(F)).shots;
 const shots=CUTS.map(([t0,t1,a,b])=>{const s=src.find(s=>(a+b)/2>=s.t0&&(a+b)/2<s.t1);
  const map=t=>Math.min(s.t1-1e-3,Math.max(s.t0,a+(b-a)*(t-t0)/(t1-t0)));
  return{...s,t0,t1,pose:(t,fr)=>s.pose(map(t),fr===undefined?undefined:map(fr))}});
 return{shots,enter(){},overlay:make(CAP)}}
