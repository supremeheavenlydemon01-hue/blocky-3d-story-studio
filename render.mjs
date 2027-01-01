// stills:  S=.5 Q=.8 M=./film_x.js node render.mjs still out/s 0.6 2.4 7.1
// film:    S=1 Q=1 M=./film_x.js LEN=12 node render.mjs video out/film.mp4 3 [from] [to]
// S = size (1 = 1080x1920), Q = quality (.3 draft, 1 final, 1.8 close check), M = film file, LEN = seconds, J = browsers for stills. The film goes on where it stopped if out/film.mp4_parts is there and RESUME=1

import http from "http";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import pp from "puppeteer-core";
import { ffmpeg, ffRun, browser, gpuArgs } from "./tools.mjs";

const [,, mode, out, ...r] = process.argv,
root = process.cwd(),
MT = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

const sinks = {};
const FPS = 24,
SC = Number(process.env.S ?? 1),
W = Math.round(1080 * SC / 2) * 2,
H = Math.round(1920 * SC / 2) * 2;

const srv = http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]);

  if (q.method === "POST") {
    const b = [];
    for await (const c of q) b.push(c);
    try {
      await sinks[u](Buffer.concat(b));
      s.writeHead(200);
      return s.end("ok");
    } catch (e) {
      s.writeHead(500);
      return s.end(String(e.message ?? e));
    }
  }

  console.log("NET GET", u);
  s.writeHead(404);
  s.end();
}).listen(0, "127.0.0.1");

await new Promise(k => srv.on("listening", k));
const base = `http://127.0.0.1:${srv.address().port}`;

// Page files are handed over inside the DevTools channel, nothing is downloaded.
const FF = ffmpeg(), SHELL = browser();

if (!FF || !SHELL) {
  console.log(
    (FF ? "" : "ffmpeg ") +
    (SHELL ? "" : "browser ") +
    "missing: run node setup.mjs"
  );
  process.exit(1);
}

const files = async p => {
  const c = await p.createCDPSession();

  c.on("Fetch.requestPaused", async e => {
    const u = decodeURIComponent(new URL(e.request.url).pathname);

    if (u === "/favicon.ico")
      return c.send("Fetch.fulfillRequest", {
        requestId: e.requestId,
        responseCode: 204
      });

    const f = path.join(
      root,
      u.startsWith("/mesh/")
        ? u.replace("/mesh/", "/bake/") + ".bin"
        : u
    );

    const ok =
      f.startsWith(root) &&
      fs.existsSync(f) &&
      !fs.statSync(f).isDirectory();

    if (!ok) console.log("404", u);

    await c.send(
      "Fetch.fulfillRequest",
      ok
        ? {
            requestId: e.requestId,
            responseCode: 200,
            responseHeaders: [{
              name: "content-type",
              value: MT[path.extname(f)] ?? "text/plain"
            }],
            body: fs.readFileSync(f).toString("base64")
          }
        : {
            requestId: e.requestId,
            responseCode: 404
          }
    );
  });

  await c.send("Fetch.enable", {
    patterns: [
      "*/film.html*",
      "*.js*",
      "*.json*",
      "*/mesh/*",
      "*/img/*",
      "*/favicon.ico"
    ].map(urlPattern => ({ urlPattern }))
  });
};

const open = async () => {
  const b = await pp.launch({
    executablePath: SHELL,
    headless: "shell",
    pipe: true,
    args: gpuArgs(),
    protocolTimeout: 600000
  });

  const p = await b.newPage();
  let up = false;

  p.on("pageerror", e => {
    console.log("ERR", String(e.stack ?? e).slice(0, 900));
    if (!up) setTimeout(() => process.exit(1), 500);
  });

  let nerr = 0;

  p.on("console", m => {
    const text = m.text();

    // A broken shader or lost GPU would give black frames: stop instead.
    if (m.type() === "error" && /Shader Error|context lost/i.test(text)) {
      console.log("FATAL", text.slice(0, 1800));
      process.exit(1);
    }

    if ((m.type() === "error" || text.startsWith("!")) && nerr++ < 4)
      console.log("LOG", text.slice(0, 1800));
  });

  await files(p);

  await p.goto(
    `${base}/film.html?w=${W}&h=${H}&q=${process.env.Q ?? 1}&m=${process.env.M ?? ""}`
  );

  await p.waitForFunction("window.ready", {
    timeout: 180000
  });

  up = true;

  console.log("GPU", await p.evaluate(() => window.gpu()));

  return [b, p];
};

const enc = (o, ex = []) =>
  ffRun([
    "-v", "error",
    "-y",
    "-f", "rawvideo",
    "-pix_fmt", "rgba",
    "-s", `${W}x${H}`,
    "-r", String(FPS),
    "-i", "-",
    "-vf", "vflip,scale=out_color_matrix=bt709:out_range=tv",
    ...ex,
    o
  ]);

if (mode === "still") {
  const T = r.map(Number);
  const n = Math.min(Number(process.env.J ?? 3), T.length);

  fs.mkdirSync(out, { recursive: true });

  let q = [...T];

  await Promise.all(
    Array.from({ length: n }, async (_, i) => {
      const [b, p] = await open();

      while (q.length) {
        const t = q.shift();
        const k = Date.now();
        const u = `/s${t}`;

        sinks[u] = async d => {
          const f = enc(
            `${out}/${t.toFixed(2).padStart(5, "0")}.jpg`,
            [
              "-frames:v", "1",
              "-q:v", "2",
              "-pix_fmt", "yuvj420p"
            ]
          );

          await f.end(d);
        };

        await p.evaluate((t, u) => window.shot(t, u), t, u);

        console.log(t, Date.now() - k + "ms");
      }

      await b.close();
    })
  );
} else {
  const n = Number(r[0] ?? 2);
  const A = Math.round((r[1] ?? 0) * FPS);
  const Z = Math.round(
    Number(r[2] ?? process.env.LEN ?? 12) * FPS
  );

  const k0 = Date.now();
  const tmp = out + "_parts";

  fs.mkdirSync(tmp, { recursive: true });

  if (!process.env.RESUME) {
    for (const f of fs.readdirSync(tmp)) {
      if (f.endsWith(".ok"))
        fs.unlinkSync(path.join(tmp, f));
    }
  }

  // Workers share the work in batches. Each jump to a new batch costs one
  // extra warm-up frame, so batches are not too small.
  const C = 24;
  const jobs = [];

  for (let a = A; a < Z; a += C) {
    jobs.push([a, Math.min(Z, a + C)]);
  }

  const L = jobs.map(j => `${j[0]}.mp4`);
  let done = 0;

  // Stage timing, for the video branch only.
  const timing = !!process.env.PROFILE;
  const stats = {};
  let timed = 0;
  const add = (name, ms) => stats[name] = (stats[name] ?? 0) + ms;

  await Promise.all(
    Array.from({ length: n }, async (_, w) => {
      const [b, p] = await open();

      while (jobs.length) {
        const [a, z] = jobs.shift();

        if (
          process.env.RESUME &&
          fs.existsSync(`${tmp}/${a}.ok`)
        ) {
          done += z - a;
          continue;
        }

        const f = enc(
          `${tmp}/${a}.mp4`,
          [
            "-c:v", "libx264",
            "-crf", "14",
            "-preset", "fast",
            "-pix_fmt", "yuv420p",
            "-colorspace", "bt709",
            "-color_primaries", "bt709",
            "-color_trc", "bt709"
          ]
        );

        const u = `/v${a}`;
        let writeMs = 0;

        sinks[u] = async d => {
          const s0 = performance.now();
          await f.write(d);
          writeMs = performance.now() - s0;
        };

        for (let i = a; i < z; i++) {
          const s0 = performance.now();

          const times = await p.evaluate(
            (t, u, timing) => window.shot(t, u, timing),
            i / FPS,
            u,
            timing
          );

          done++;

          if (timing) {
            const total = performance.now() - s0;
            times.ffmpegWrite = writeMs;
            for (const [k, v] of Object.entries(times)) add(k, v);
            add("total", total);
            timed++;

            console.log(
              `FRAME ${i} worker ${w + 1} total=${total.toFixed(0)}ms ` +
              Object.entries(times).map(([k, v]) => `${k}=${v.toFixed(0)}`).join(" ")
            );
          }
        }

        const e0 = performance.now();
        await f.end();
        if (timing) add("ffmpegFlush", performance.now() - e0);

        fs.writeFileSync(`${tmp}/${a}.ok`, "");

        console.log(
          `BATCH ${a}-${z}: ${done}/${Z - A} frames complete (${((Date.now() - k0) / 1000).toFixed(0)}s elapsed)`
        );
      }

      await b.close();
    })
  );

  fs.writeFileSync(
    `${tmp}/l.txt`,
    L.map(x => `file '${x}'`).join("\n")
  );

  const c0 = performance.now();

  execFileSync(
    FF,
    [
      "-v", "error",
      "-y",
      "-f", "concat",
      "-i", `${tmp}/l.txt`,
      "-c", "copy",
      out
    ]
  );

  if (timing && timed) {
    console.log(`TIMING SUMMARY: ${timed} frames, ${n} workers`);
    console.log("(ffmpegWrite is part of transfer; ffmpegFlush is per batch)");

    for (const [k, v] of Object.entries(stats)) {
      console.log(
        `  ${k.padEnd(12)} total ${(v / 1000).toFixed(1)}s   per frame ${(v / timed).toFixed(0)}ms`
      );
    }

    console.log(`  joinBatches  ${(performance.now() - c0).toFixed(0)}ms`);
  }

  console.log(
    out,
    Z - A,
    "frames",
    ((Date.now() - k0) / 1000).toFixed(0) + "s"
  );
}

srv.close();
process.exit(0);
