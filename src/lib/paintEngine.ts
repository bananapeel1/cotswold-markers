import { SKIES } from "@/lib/markerPainting";

/**
 * Draws a marker's painting: ink first, then colour flooding out from the
 * plate. Sunset, night and rain are worked in here from one painting per
 * season, so a phone downloads one picture and not one for every kind of day.
 *
 * The mask file holds three things: on top, what is paper (black), land (grey)
 * and sky (white); below left, when the colour reaches each spot; below right,
 * the windows that light up.
 */

const VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `precision highp float;
varying vec2 v;
uniform sampler2D prev,next,ink,mask,skyGold,skyNight;
uniform float p,rain,t,gold,night,fromInk,sunOn;
uniform vec2 sun;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float area(vec2 q){return texture2D(mask,vec2(q.x,min(q.y,.996)*.66667)).r;}
float flood(vec2 q){return texture2D(mask,vec2(min(q.x,.996)*.5,.66667+clamp(q.y,.006,1.)*.33333)).r;}
float lit(vec2 q){return texture2D(mask,vec2(.5+clamp(q.x,.004,1.)*.5,.66667+clamp(q.y,.006,1.)*.33333)).r;}
// One painting in the light of the moment
vec3 scene(sampler2D s,vec2 q){
  vec3 day=texture2D(s,q).rgb;
  if(gold+night<.002)return day;
  float a=area(q),cover=smoothstep(.12,.42,a),sky=smoothstep(.56,.94,a);
  vec3 line=min(texture2D(ink,q).rgb/vec3(.975,.955,.93),vec3(1.));
  vec3 up=mix(day,texture2D(skyGold,q).rgb*line,gold);
  if(sunOn>.001){float d=length((q-sun)*vec2(1.5,1.));up=mix(up,vec3(.99,.80,.45),sunOn*.75*exp(-d*7.));up=mix(up,vec3(1.,.96,.84),sunOn*(1.-smoothstep(.026,.031,d)));}
  up=mix(up,texture2D(skyNight,q).rgb*mix(line,vec3(1.),.35),night);
  float l=dot(day,vec3(.3,.55,.15));
  vec3 down=mix(day,min(day*vec3(1.06,.86,.66)+vec3(.05,.02,.0),1.),gold);
  down=mix(down,mix(day,vec3(l),.45)*vec3(.50,.58,.84)+vec3(.035,.045,.10),night);
  float w=lit(q),glow=0.;
  for(int i=0;i<6;i++){float r=float(i)*1.047;glow+=lit(q+vec2(cos(r)*.014,sin(r)*.021));}
  float lamps=max(gold*.55,night);
  down=mix(down,vec3(1.,.84,.47)*line,w*lamps);
  down+=vec3(.42,.25,.07)*glow/6.*lamps*(1.-w);
  return mix(day,mix(down,up,sky),cover);
}
void main(){
  float edge=n(v*vec2(27,18))*.09+n(v*vec2(90,60))*.045;
  float f=flood(v)+edge,q=p*1.32-.12;
  float a=1.-smoothstep(q-.05,q+.005,f);
  float wet=smoothstep(q-.12,q-.035,f)*a*(1.-smoothstep(.93,1.,p));
  vec3 line=texture2D(ink,v).rgb,b=scene(next,v);
  if(rain>.001){
    vec3 dry=b,s=vec3(0);
    float c=smoothstep(.25,.95,n(vec2(v.x*46.,3.))*.65+n(vec2(v.x*120.,9.))*.35),d=rain*(.010+c*.055),jit=h(v*913.);
    for(int i=0;i<6;i++){float z=(float(i)+jit)/6.;
      vec2 k=vec2(v.x+(n(vec2(v.x*30.,v.y*8.))-.5)*.004*rain,max(v.y-d*z,0.));
      s+=min(scene(next,k)/max(texture2D(ink,k).rgb,vec3(.42)),vec3(1.));}
    vec3 wash=s/6.;float l=dot(wash,vec3(.3,.55,.15));
    wash=mix(wash,vec3(l)*vec3(.9,.97,1.04),.38*rain*(1.-night));
    b=mix(b,wash*line,min(1.,rain*1.6));
    vec2 g=vec2(v.x*95.+v.y*9.,v.y*7.-t*5.);
    float drop=step(.86,h(floor(g)))*smoothstep(.46,.5,fract(g.x))*smoothstep(.58,.54,fract(g.x))*smoothstep(.0,.3,fract(g.y))*smoothstep(1.,.6,fract(g.y));
    b=mix(b,vec3(.93,.95,.95),drop*(.5-.25*night)*rain);
    float m=smoothstep(.02,.07,v.y)*smoothstep(.985,.93,v.y)*smoothstep(.015,.05,v.x)*smoothstep(.985,.95,v.x);
    b=mix(dry,b,m);
  }
  vec3 before=fromInk>.5?line:(a<.999?scene(prev,v):b);
  vec3 col=mix(before,b,a);
  col*=1.-wet*vec3(.10,.13,.12);
  gl_FragColor=vec4(col,1.);
}`;

const TEXTURES = ["prev", "next", "ink", "mask", "skyGold", "skyNight"] as const;
const UNIFORMS = ["p", "rain", "t", "gold", "night", "fromInk", "sunOn", "sun"] as const;
type Texture = (typeof TEXTURES)[number];
const FLOOD_SECONDS = 3.1;
const FIRST_DROP = 0.13; // where the first colour shows beside the plate; before it there is nothing to see
const HURRY = 3.2; // the most of the picture that may colour in a second when it has to catch up
const RAIN_FRAME = 1000 / 30; // rain needs no more, and it saves the battery

export interface Mood { rain: boolean; gold: number; night: number; sun: [number, number] | null }
export interface Files { ink: string; mask: string; colour: string }

export interface PaintEngine {
  /** Paints a picture in, over the ink or over the picture before it. Rejects if a file can't be fetched. */
  show(files: Files, how: "flood" | "at-once" | "wait"): Promise<void>;
  /** Lets a picture shown with "wait" start, with the first colour there at once; `pace` 2 runs twice as fast. */
  start(pace?: number): void;
  /** The colour should have come at least this far (0 to 1); it catches up smoothly. */
  hurry(to: number): void;
  setMood(mood: Mood): Promise<void>;
  /** Resolves when the colour has reached every edge (or the engine is gone). It waits while the picture is off the screen. */
  finished(): Promise<void>;
  destroy(): void;
}

const kept = new Map<string, Promise<HTMLImageElement>>();
/** Fetches a picture and holds on to it: the host tells browsers not to store our pictures, so fetching ahead alone is lost. */
export function keepImage(src: string): Promise<HTMLImageElement> {
  let img = kept.get(src);
  if (!img) {
    img = loadImage(src);
    kept.set(src, img);
    img.catch(() => kept.delete(src));
  }
  return img;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  const have = kept.get(src);
  if (have) return have;
  return new Promise((resolve, reject) => {
    const img = new Image();
    let tries = 0;
    img.onload = () => resolve(img);
    // The host refuses bursts of requests, so ask again before giving up
    img.onerror = () => {
      if (++tries > 3) reject(new Error(`${src} did not load`));
      else setTimeout(() => (img.src = src), 1200 * tries);
    };
    img.src = src;
  });
}

/** null when the browser can't do this; the page then shows the painting as a plain picture. */
export function createPaintEngine(canvas: HTMLCanvasElement, onLost: () => void): PaintEngine | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const u = Object.fromEntries(UNIFORMS.map((k) => [k, gl.getUniformLocation(program, k)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  const setTexture = (name: Texture, image: TexImageSource | null) => {
    gl.activeTexture(gl.TEXTURE0 + TEXTURES.indexOf(name));
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128]));
  };
  TEXTURES.forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.uniform1i(gl.getUniformLocation(program, name), i);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
    setTexture(name, null);
  });

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const loadedSkies = new Set<Texture>();
  const now = { rain: 0, gold: 0, night: 0 };
  let want: Mood = { rain: false, gold: 0, night: 0, sun: null };
  let shown: HTMLImageElement | null = null;
  let progress = 0;
  let held = false;
  let pace = 0; // 0: the marker pages' own slow opening
  let least = 0;
  let turn = 0;
  let moodTurn = 0;
  let frame = 0;
  let last = 0;
  let visible = true;
  let dead = false;
  let waiting: (() => void)[] = [];
  const tellFinished = () => {
    for (const done of waiting) done();
    waiting = [];
  };

  const draw = () => {
    gl.uniform1f(u.p, progress);
    gl.uniform1f(u.rain, now.rain);
    gl.uniform1f(u.gold, now.gold);
    gl.uniform1f(u.night, now.night);
    gl.uniform1f(u.sunOn, want.sun ? 1 : 0);
    gl.uniform2f(u.sun, want.sun?.[0] ?? 0, want.sun?.[1] ?? 0);
    gl.uniform1f(u.t, (performance.now() / 1000) % 600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const wake = () => {
    if (!frame && visible && shown && !dead) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  function tick(at: number) {
    frame = 0;
    if (dead) return;
    const flooding = progress < 1 && !held;
    if (!flooding && now.rain > 0 && at - last < RAIN_FRAME - 2) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.05, Math.max(0, at - last) / 1000);
    last = at;
    if (flooding) {
      const step = (dt / FLOOD_SECONDS) * (pace ? (1.2 - progress * 0.3) * pace : 0.55 + progress * 0.9);
      const catchUp = Math.min(dt * HURRY, least - progress);
      progress = still.matches ? 1 : Math.min(1, progress + Math.max(step, catchUp));
    }
    let moving = flooding && progress < 1;
    for (const [key, goal] of [["rain", want.rain ? 1 : 0], ["gold", want.gold], ["night", want.night]] as const) {
      const gap = goal - now[key];
      now[key] = still.matches || Math.abs(gap) < 0.004 ? goal : now[key] + gap * Math.min(1, dt * 1.6);
      if (now[key] !== goal) moving = true;
    }
    draw();
    if (progress >= 1) tellFinished();
    if (visible && (moving || (now.rain > 0 && !still.matches))) frame = requestAnimationFrame(tick);
  }

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  watcher.observe(canvas);
  const lost = (e: Event) => {
    e.preventDefault();
    if (!dead) onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    async show(files, how) {
      const mine = ++turn;
      const [ink, mask, colour] = await Promise.all([files.ink, files.mask, files.colour].map(loadImage));
      if (mine !== turn || dead) return;
      gl.uniform1f(u.fromInk, shown ? 0 : 1);
      if (shown) setTexture("prev", shown);
      setTexture("ink", ink);
      setTexture("mask", mask);
      setTexture("next", colour);
      // The first picture opens in today's light; later changes of light fade in
      if (!shown) Object.assign(now, { gold: want.gold, night: want.night });
      shown = colour;
      progress = how === "at-once" ? 1 : 0;
      held = how === "wait";
      pace = 0;
      least = 0;
      draw();
      wake();
    },
    start(speed = 1) {
      held = false;
      pace = speed;
      progress = Math.max(progress, FIRST_DROP);
      draw();
      wake();
    },
    hurry(to) {
      least = Math.max(least, Math.min(1, to));
    },
    async setMood(mood) {
      const mine = ++moodTurn;
      // Skies come only when the light needs them; without one, stay with the light we have
      const need: [Texture, string][] = [];
      if (mood.gold > 0) need.push(["skyGold", SKIES.gold]);
      if (mood.night > 0) need.push(["skyNight", SKIES.night]);
      await Promise.all(
        need.filter(([name]) => !loadedSkies.has(name)).map(async ([name, src]) => {
          const img = await loadImage(src);
          if (dead) return;
          setTexture(name, img);
          loadedSkies.add(name);
        })
      );
      if (mine !== moodTurn || dead) return;
      want = mood;
      wake();
    },
    finished: () => (dead || !shown || progress >= 1 ? Promise.resolve() : new Promise((done) => waiting.push(done))),
    destroy() {
      dead = true;
      tellFinished();
      cancelAnimationFrame(frame);
      watcher.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      gl.deleteProgram(program);
      for (let i = 0; i < TEXTURES.length; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.deleteTexture(gl.getParameter(gl.TEXTURE_BINDING_2D));
      }
    },
  };
}
