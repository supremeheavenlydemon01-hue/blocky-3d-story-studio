// Use as: node --import ./ffcheck.mjs sound_james.mjs ...
// Makes every spawnSync call of ffmpeg throw if ffmpeg fails, instead of going on silently.
import cp from "child_process";
import path from "path";
import { syncBuiltinESMExports } from "module";

const real = cp.spawnSync;
cp.spawnSync = (cmd, args, opts) => {
  const r = real(cmd, args, opts);
  if (/ffmpeg/i.test(path.basename(String(cmd))) && (r.error || r.signal || r.status !== 0)) {
    const why = r.error?.message ?? (r.signal ? "signal " + r.signal : "exit code " + r.status);
    throw new Error(`ffmpeg failed (${why})\n${(args ?? []).join(" ")}\n${String(r.stderr ?? "").slice(-4000)}`);
  }
  return r;
};
syncBuiltinESMExports();
