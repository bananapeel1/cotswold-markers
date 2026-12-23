/**
 * Colour that soaks into paper from the point you touched. Draws one picture
 * turning into another on a canvas, with a ragged wet edge.
 */
const VERTEX = `attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;v.y=1.-v.y;gl_Position=vec4(a,0,1);}`;
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec2 o,r;uniform float t,m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float f(vec2 p){return n(p)*.5+n(p*2.1+7.)*.27+n(p*4.3+3.)*.15+n(p*9.1)*.08;}
void main(){vec2 q=v*r;float d=distance(q,o*r)/m+(f(q*3.2)-.5)*.42+(f(q*17.)-.5)*.05;float e=t*1.45-.2;
float k=smoothstep(e,e-.13,d),w=smoothstep(e+.02,e-.02,d)*(1.-smoothstep(e-.02,e-.15,d));
vec3 c=mix(texture2D(A,v).rgb,texture2D(B,v).rgb,k);c*=1.-w*.16;gl_FragColor=vec4(c,1.);}`;

export interface Wash {
  /** Hand the pictures over early, so the first frame is ready when it's wanted. */
  load(a: HTMLImageElement, b: HTMLImageElement): void;
  /** Resolves true once finished, false if another wash took over. `from` is 0 to 1 across and down. */
  run(a: HTMLImageElement, b: HTMLImageElement, from: [number, number], ms: number): Promise<boolean>;
  destroy(): void;
}

/** null when this browser can't do it; the caller then simply shows the finished picture. */
export function createWash(canvas: HTMLCanvasElement): Wash | null {
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const where = { t: u("t"), m: u("m"), o: u("o"), r: u("r") };
  gl.uniform1i(u("A"), 0);
  gl.uniform1i(u("B"), 1);

  // Two textures, filled again for each wash, so a phone never holds more than two pictures
  const slots = [gl.TEXTURE0, gl.TEXTURE1].map((slot) => {
    const texture = gl.createTexture();
    gl.activeTexture(slot);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return slot;
  });
  const fill = (slot: number, img: HTMLImageElement) => {
    gl.activeTexture(slots[slot]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  };

  let turn = 0;
  let held: HTMLImageElement[] = [];
  const load = (a: HTMLImageElement, b: HTMLImageElement) => {
    if (held[0] !== a) fill(0, a);
    if (held[1] !== b) fill(1, b);
    held = [a, b];
  };
  return {
    load,
    run(a, b, from, ms) {
      const mine = ++turn;
      const ratio = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(canvas.clientWidth * ratio);
      const h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      load(a, b);
      const wide = w / h;
      gl.uniform2f(where.r, wide, 1);
      gl.uniform2f(where.o, from[0], from[1]);
      gl.uniform1f(where.m, Math.hypot(Math.max(from[0], 1 - from[0]) * wide, Math.max(from[1], 1 - from[1])));
      return new Promise((resolve) => {
        const start = performance.now();
        const frame = (now: number) => {
          if (mine !== turn) return resolve(false);
          const k = Math.min(1, Math.max(0, (now - start) / ms));
          gl.uniform1f(where.t, 1 - Math.pow(1 - k, 1.7));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (k < 1) requestAnimationFrame(frame);
          else resolve(true);
        };
        frame(start);
      });
    },
    destroy() {
      turn++;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
