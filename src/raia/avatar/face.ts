import * as T from "three";
import { strand, type P } from "../geometry/index.ts";

// Shared anatomical profile for the skull, lids and mouth.
const cheek = (v: number) => Math.exp(-((v + 0.51) ** 2) / 0.098);
const width = (v: number) => 1.222 * (1 + 0.104 * cheek(v));
const depth = (v: number) => 1.054 * (1 + 0.046 * cheek(v));
function nose(x: number, y: number) {
  return 0.039 * Math.exp(-((x / 0.062) ** 2 + ((y + 0.414) / 0.067) ** 2));
}
function front(x: number, y: number) {
  const v = (y + 0.006) / 1.044;
  return (
    0.09 +
    depth(v) * Math.sqrt(Math.max(0, 1 - v * v - (x / width(v)) ** 2)) +
    nose(x, y)
  );
}
export function skull() {
  const g = new T.SphereGeometry(1, 160, 112),
    p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const v = p.getY(k),
      x = p.getX(k) * width(v),
      y = v * 1.044 - 0.006;
    p.setXYZ(
      k,
      x,
      y,
      0.09 + p.getZ(k) * depth(v) + (p.getZ(k) > 0 ? nose(x, y) : 0),
    );
  }
  g.computeVertexNormals();
  return g;
}
const shader = (fragment: string, eye?: T.Object3D) =>
  new T.ShaderMaterial({
    uniforms: { look: { value: eye?.position ?? new T.Vector3() } },
    side: T.DoubleSide,
    vertexShader: `varying vec2 coord;
 void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coord;uniform vec3 look;
 float disc(vec2 p,float r){float w=max(.001,fwidth(length(p))*.68);return 1.-smoothstep(r-w,r+w,length(p));}
 void main(){
 ${fragment}
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  });
// The pupil and the iris share one curved surface clipped by the eyelids.
const iris = `
 vec2 q=coord-look.xy*vec2(.72,.60);
 vec2 p=q/vec2(.206,.235);
 float d=length(p);
 vec3 c=mix(vec3(.91,.67,1.),vec3(.38,.19,.59),smoothstep(-.08,.21,coord.y));
 vec3 violet=mix(vec3(.016,.002,.065),vec3(.21,.018,.72),(1.-smoothstep(-.96,.42,p.y)));
 vec2 low=(p+vec2(0.,.68))*vec2(1.55,3.4);
 violet+=vec3(.37,.078,.54)*exp(-dot(low,low));
 violet=mix(violet,vec3(.026,.002,.091),.81*smoothstep(.82,1.01,d));
 float pupil=length((p-vec2(0.,.09))*vec2(1.59,1.39));
 violet=mix(violet,vec3(.016,.001,.067),.85*(1.-smoothstep(.71,1.104,pupil)));
 c=mix(c,violet,disc(p,1.));
 for(int i=0;i<11;i++){
 float k=float(i)-5.;
 vec2 delta=q-vec2(.012*k,-.158+.00119*k*k+.013*sin(k*7.91));
 c+=vec3(.84,.32,.86)*disc(delta,.008+.003*cos(k*5.));
 }
 vec2 highlight=q-vec2(-.046,.105);
 c+=vec3(.45,.095,.62)*exp(-dot(highlight,highlight)*380.);
 c=mix(c,vec3(1.46,1.05,1.5),disc(highlight,.042));
 c+=vec3(.64,.31,.77)*disc(highlight+vec2(.043,.026),.011);
`;
const lip = `
 vec3 c=mix(vec3(.056,.004,.104),vec3(.288,.013,.17),1.-smoothstep(.1,1.,coord.y));
 float tongue=disc(vec2(coord.x*1.48,(coord.y+.15)*1.87),1.);
 c=mix(c,vec3(.85,.105,.49),tongue*.88);
 c*=1.-.34*smoothstep(.68,1.,abs(coord.x));
`;
type Sample = (
  u: number,
  v: number,
) => [number, number, number, number, number];
function patch(
  parent: T.Object3D,
  material: T.Material,
  fn: Sample,
  n = 44,
  m = 10,
) {
  const g = new T.PlaneGeometry(1, 1, n, m),
    p = g.attributes.position,
    uv = g.attributes.uv;
  const mesh = new T.Mesh(g, material);
  parent.add(mesh);
  mesh.name = material instanceof T.ShaderMaterial ? "facialSurface" : "lash";
  function draw() {
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i,
          [x, y, z, u, v] = fn(i / n, j / m);
        p.setXYZ(k, x, y, front(x, y) + z);
        uv.setXY(k, u, v);
      }
    p.needsUpdate = uv.needsUpdate = true;
    g.computeBoundingSphere();
  }
  draw();
  return draw;
}
function pivot(parent: T.Object3D, name: string) {
  const node = new T.Group();
  node.name = name;
  parent.add(node);
  return node;
}
export function features(
  head: T.Object3D,
  bright: T.Material,
  brow: T.Material,
) {
  const liner = new T.MeshBasicMaterial({
    color: "#311149",
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const lid = pivot(head, "lid" + side),
      eye = pivot(lid, "eye" + side);
    const cx = 0.565 * side,
      cy = -0.296;
    const point = (u: number, v: number) => {
      const x = -Math.cos(Math.PI * u),
        arc = Math.sin(Math.PI * u) ** 1.14;
      const h = lid.scale.y;
      const dx = 0.269 * x,
        dy = 0.031 * x + arc * ((0.425 * v - 0.203) * h - 0.05 * (1 - h));
      return [cx + side * dx, cy + dy, side * dx, dy];
    };
    const draws = [
      patch(head, shader(iris, eye), (u, v) => {
        const [x, y, dx, dy] = point(u, v);
        return [
          x,
          y,
          0.005 +
            0.018 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * lid.scale.y,
          dx + side * 0.022,
          dy,
        ];
      }),
      patch(
        head,
        liner,
        (u, v) => {
          const [x, y] = point(u, 1),
            t = Math.sin(Math.PI * u) ** 0.59;
          return [x, y + (0.041 * v - 0.009) * t * (0.64 + u), 0.016, 0, 0];
        },
        46,
        2,
      ),
    ];
    for (const [base, reach, rise] of [
      [0.728, 0.133, 0.017],
      [0.656, 0.094, 0.031],
    ]) {
      draws.push(
        patch(
          head,
          liner,
          (u, v) => {
            const [x, y] = point(base, 1),
              h = lid.scale.y;
            return [
              x + side * reach * u,
              y +
                (0.006 -
                  0.043 * Math.sin(Math.PI * u) * 0.68 +
                  rise * u * u +
                  (0.071 * v - 0.034) * (1 - u) * Math.min(1, u * 5 + 0.36)) *
                  (0.42 + 0.58 * h),
              0.021,
              0,
              0,
            ];
          },
          24,
          3,
        ),
      );
    }
    let last = 1;
    lid.userData.sync = () => {
      if (Math.abs(last - lid.scale.y) > 0.0002) {
        last = lid.scale.y;
        for (const d of draws) d();
      }
    };
    const pt = (x: number, y: number): P => [side * x, y, front(x, y) + 0.009];
    head.add(
      new T.Mesh(
        strand(
          [pt(0.468, 0.119), pt(0.566, 0.161), pt(0.681, 0.142)],
          0.018,
          (t) => Math.sin(t * Math.PI) ** 0.55,
        ),
        brow,
      ),
    );
    for (let k = -1; k <= 1; k++) {
      const x = 0.679 + 0.052 * k,
        y = -0.614 + 0.011 * k;
      head.add(
        new T.Mesh(
          strand(
            [pt(x - 0.009, y + 0.03), pt(x, y), pt(x + 0.009, y - 0.03)],
            0.009,
            (t) => Math.sin(t * Math.PI) ** 0.32,
          ),
          bright,
        ),
      );
    }
  }
  const mouth = pivot(head, "mouth");
  const draw = patch(
    head,
    shader(lip),
    (u, v) => {
      const x = -Math.cos(Math.PI * u),
        r = Math.sin(Math.PI * u);
      return [
        0.144 * x * mouth.scale.x,
        -0.594 + 0.047 * x * x + (0.131 * v - 0.072) * r * mouth.scale.y,
        0.004 + 0.009 * (1 - 4 * v * (1 - v)) * r,
        x,
        v,
      ];
    },
    40,
    12,
  );
  let w = 1,
    h = 1;
  mouth.userData.sync = () => {
    if (Math.abs(w - mouth.scale.x) + Math.abs(h - mouth.scale.y) > 0.0003) {
      w = mouth.scale.x;
      h = mouth.scale.y;
      draw();
    }
  };
}
