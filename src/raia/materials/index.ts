import * as T from "three";

// Add view-dependent reflections in linear space, before output conversion.
function finish<M extends T.MeshStandardMaterial>(material: M, code: string) {
  material.customProgramCacheKey = () => code;
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 localP;varying vec2 shellUV;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalP=position;shellUV=uv;",
      );
    s.fragmentShader =
      "varying vec3 localP;varying vec2 shellUV;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
 float rim=grazing*grazing;
 vec2 uvN=normal.xy;
 ${code}
 diffuseColor.a=clamp(diffuseColor.a,0.,1.);
 #include <opaque_fragment>`,
      );
  };
  return material;
}
export function palette() {
  const satin = `outgoingLight+=vec3(.55,.27,.9)*rim+.035*vec3(1.,.38,2.1)*grazing;`;
  const pearl = (color: string, metalness = 0.155) =>
    finish(
      new T.MeshStandardMaterial({
        color,
        metalness,
        roughness: 0.317,
        side: T.DoubleSide,
      }),
      satin,
    );
  const neon = (color: string, gain = 1.4) =>
    new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(gain),
      side: T.DoubleSide,
      toneMapped: false,
    });
  const face = finish(
    new T.MeshStandardMaterial({ color: "#ffdefb", roughness: 0.7 }),
    `
 vec2 cheek=(vec2(abs(localP.x),localP.y)-vec2(.711,-.585))/vec2(.215,.126);
 float flush=exp(-dot(cheek,cheek))*smoothstep(.0,.36,localP.z);
 outgoingLight=mix(outgoingLight,vec3(.97,.58,1.),.46)+vec3(.29,.12,.55)*rim;
 outgoingLight=mix(outgoingLight,vec3(1.,.19,.69),flush*.73);
 outgoingLight+=vec3(.56,.28,.46)*exp(-3200.*dot(localP.xy-vec2(-.012,-.403),localP.xy-vec2(-.012,-.403)))*step(1.,localP.z);
 `,
  );
  const gel = `
 vec2 q=uvN-vec2(-.45,.64);
 vec2 spot=vec2(dot(q,vec2(.82,.57))*5.,dot(q,vec2(-.57,.82))*18.);
 float lobe=exp(-dot(spot,spot));
 vec2 q2=(uvN-vec2(.3,.82))*vec2(9.,24.);
 float lightPanel=lobe+.68*exp(-dot(q2,q2));
 vec3 film=mix(vec3(.26,.21,.89),vec3(1.,.39,.94),.5+.5*cos(8.*grazing+localP.y*3.));
 outgoingLight=outgoingLight*.69+film*(.09+.23*grazing+1.27*rim)+vec3(1.12,.73,1.)*lightPanel;
 diffuseColor.a+=.34*rim+.33*lightPanel;
 `;
  const dome =
    gel +
    `
 // Broad studio highlights over the curved bell, plus the inner light band.
 vec2 dp=localP.xy-vec2(-.757,1.373)+.24*(uvN-localP.xy*.5);
 vec2 lens=vec2(dot(dp,vec2(.86,.51))/.46,dot(dp,vec2(-.51,.86))/.112);
 float area=dot(lens,lens);
 vec2 second=(localP.xy-vec2(.574,1.794))*vec2(4.2,14.);
 second.y+=second.x*.7;
 float pool=dot(second,second);
 float crown=smoothstep(.46,1.68,localP.y);
 float bounce=exp(-5.*abs(localP.y-.84))*.23;
 float softbox=(.55*(1.-smoothstep(.65,1.,area))+.94*exp(-area*7.)+.58*exp(-pool)+.68*exp(-pool*7.))*smoothstep(.1,.65,localP.z);
 outgoingLight=mix(outgoingLight,vec3(.056,.008,.33),.70*(1.-rim));
 outgoingLight+=softbox*vec3(1.,.53,.83)+vec3(.317,.103,.62)*bounce+.24*rim*vec3(.56,.36,1.);
 outgoingLight*=vec3(.94,.88,1.);
 float edgeBand=.27*exp(-7.*abs(localP.y-.65));
 outgoingLight+=edgeBand*vec3(.15,.06,.31);
 outgoingLight+=vec3(.17,.034,.21)*smoothstep(.38,1.,grazing);
 diffuseColor.a+=softbox*.35+.097*smoothstep(.6,1.45,localP.y);
 // Scattering increases near the roots and clears gradually at the crown.
 float rootMix=smoothstep(.24,.884,localP.y);
 float wisp=sin(localP.x*5.+localP.y*2.7)*cos(localP.z*4.-localP.y*1.8);
 outgoingLight+=rootMix*(1.-rim)*mix(vec3(.074,.003,.145),vec3(.008,.03,.123),crown)*(.87+.13*wisp);
 diffuseColor.a=mix(diffuseColor.a,.895-.197*crown+.15*rim+.12*softbox,rootMix);
 // Circuit paths follow the dome parameterization.
 float t=shellUV.y;
 if(localP.y>.2 && t<.728){
   float x=abs(shellUV.x);
   for(int j=0;j<2;j++){
     float begin=.319+.053*float(j);
     float u=t-begin;
     float track=.579+.084*float(j)+.041*clamp((u-.064)*32.,0.,1.)+.042*clamp((u-.15)*35.,0.,1.);
     float d=abs(x-track);
     float pen=1.-smoothstep(.0025,.0055,d);
     float pad=length(vec2(x-track,2.65*u));
     float mark=max(pen*smoothstep(0.,.004,u)*(1.-smoothstep(.62,.671,t)),1.-smoothstep(.012,.018,pad));
     outgoingLight+=mix(vec3(.49,.27,.88),vec3(.18,.65,1.),step(localP.x,0.))*(mark+.13*exp(-100.*d)*step(0.,u));
   }
 }
 `;
  const glass = finish(
    new T.MeshPhysicalMaterial({
      color: "#5932df",
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.833,
      depthWrite: false,
      roughness: 0.31,
      clearcoat: 0.27,
      clearcoatRoughness: 0.34,
      iridescence: 0.64,
      iridescenceThicknessRange: [180, 420],
    }),
    dome,
  );
  const skirt = finish(
    new T.MeshPhysicalMaterial({
      color: "#8446ed",
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      roughness: 0.32,
      iridescence: 0.49,
      clearcoat: 0.31,
      clearcoatRoughness: 0.28,
      opacity: 0.695,
    }),
    gel +
      `
    float hem=smoothstep(.86,1.65,-localP.y);
    outgoingLight+=vec3(.124,.042,.184)*hem*hem;
    diffuseColor.a+=.097*(1.-hem);
    outgoingLight*=vec3(.79,.805,.98);
  `,
  );
  const junction = finish(
    new T.MeshStandardMaterial({
      color: "#9d50e5",
      roughness: 0.4,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
    satin +
      `
   float level=smoothstep(.365,.79,shellUV.y);
   float theta=atan(localP.z,localP.x);
   float ribbons=pow(.5+.5*cos(theta*11.+level*3.+sin(theta*4.)),4.);
   vec3 inner=mix(vec3(.248,.044,.55),vec3(.061,.017,.315),level);
   inner+=vec3(.104,.053,.23)*ribbons*sin(3.14*level);
   outgoingLight=mix(outgoingLight,inner,smoothstep(.37,.552,shellUV.y));
   float radius=length(localP.xz);
   float stemGlow=(.5+.5*sin(9.*theta+.75*radius))*smoothstep(.01,.72,radius);
   outgoingLight+=level*vec3(.071,.021,.17)*(.32+stemGlow);
   diffuseColor.a=1.-.13*sin(level*3.14159);
  `,
  );
  const silk = finish(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      roughness: 0.29,
      iridescence: 0.38,
      clearcoat: 0.22,
      clearcoatRoughness: 0.24,
    }),
    gel,
  );
  const hair = (color: string) =>
    finish(
      new T.MeshStandardMaterial({ color, roughness: 0.4, side: T.DoubleSide }),
      satin +
        `
 outgoingLight+=vec3(.205,.061,.28)*smoothstep(.21,.92,-localP.y);
 outgoingLight+=vec3(.16,.058,.23)*exp(-110.*pow(abs(uvN.y-.3),2.));
 `,
    );
  return {
    glass,
    junction,
    skirt,
    halo: finish(
      new T.MeshPhysicalMaterial({
        color: "#b287ff",
        transparent: true,
        opacity: 0.59,
        side: T.DoubleSide,
        depthWrite: false,
        roughness: 0.25,
        iridescence: 0.5,
      }),
      gel,
    ),
    silk,
    face,

    hair: hair("#9d50e5"),
    orchid: hair("#bb69f5"),
    violet: hair("#8440d6"),
    skin: pearl("#efd3ff", 0.04),
    dark: pearl("#39175d"),
    suit: pearl("#50208c", 0.26),
    shell: pearl("#b68af2"),
    white: pearl("#f5efff"),
    lav: pearl("#d2b5ff"),
    purple: pearl("#6425bc"),
    pink: neon("#ffb7ff"),
    cyan: neon("#87eaff"),
    shine: neon("#fff4ff", 1.75),
    trace: neon("#edc4ff", 1.04),
    lash: new T.MeshStandardMaterial({
      color: "#271043",
      roughness: 0.65,
      side: T.DoubleSide,
    }),
    mouth: pearl("#681052"),
    tongue: pearl("#fe70bd"),
  };
}
