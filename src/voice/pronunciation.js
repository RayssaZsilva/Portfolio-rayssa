// Grafias aproximadas para uma única voz pt-BR. Chaves literais em minúsculas.
const terms = new Map(Object.entries({
  "raia": "ráia",
  "medbox": "méd bóks", "med box": "méd bóks", "medbox-3d": "méd bóks três dê",
  "stayfinder": "stêi fáinder", "stay finder": "stêi fáinder",
  "smartseller": "esmárt séler", "smart seller": "esmárt séler",
  "rc3d": "érre cê três dê", "topum": "tóp um", "micelium": "micélium",

  "react": "riéct", "react native": "riéct nêitiv", "react.js": "riéct",
  "reactjs": "riéct", "react router": "riéct ráuter", "react leaflet": "riéct líflet",
  "react three fiber": "riéct trí fáiber", "three.js": "trí jota ésse",
  "javascript": "djáva scrípt", "java script": "djáva scrípt",
  "typescript": "táip scrípt", "type script": "táip scrípt",
  "next.js": "nékst jota ésse", "nextjs": "nékst jota ésse",
  "node.js": "nôud jota ésse", "nodejs": "nôud jota ésse",
  "vite": "vít", "tailwind": "têil uínd", "tailwindcss": "têil uínd cê ésse ésse",
  "firebase": "fáier bêis", "localstorage": "lôucal stóridj",
  "python": "páiton", "micropython": "máicro páiton", "django": "djângo",
  "fastapi": "fést a pê i", "fast api": "fést a pê i",
  "frontend": "frânt énd", "front-end": "frânt énd", "front end": "frânt énd",
  "backend": "béck énd", "back-end": "béck énd", "back end": "béck énd",
  "github": "guít râb", "git": "guít", "docker": "dóquer", "vercel": "versél",
  "machine learning": "machín lêrning", "power bi": "páuer bí ái",
  "gemini": "djéminai", "chatbot": "tchét bót", "linkedin": "línqued ín",

  "esp32": "é ésse pê trinta e dois", "ds1307": "dê ésse treze zero sete",
  "lcd": "éle cê dê", "16×2": "dezesseis por dois", "leds": "léds",
  "wokwi": "uóqui uí", "openscad": "ôupen escád", "3d": "três dê",
  "html": "agá tê eme éle", "html5": "agá tê eme éle cinco",
  "css": "cê ésse ésse", "css3": "cê ésse ésse três", "php": "pê agá pê",
  "sql": "ésse quê éle", "api": "a pê i", "apis": "a pê is", "rest": "rést",
  "pdf": "pê dê éfe", "pdv": "pê dê vê", "sku": "ésse cá u", "stl": "ésse tê éle",
  "suporte de ti": "suporte de tê i", "área de ti": "área de tê i", "js": "jota ésse", "json": "djêison",
}));

// Match compounds first. A single pass keeps generated pronunciations out of the dictionary.
const alternatives = [...terms.keys()]
  .sort((a, b) => b.length - a.length)
  .map(key => key.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&").replaceAll(" ", "\\s+"))
  .join("|");
const token = "[\\p{L}\\p{M}\\p{N}_]";
const technicalTerm = "(" + alternatives + ")(?:\\s+(\\d+(?:\\.\\d+)+))?";
const explicitVersion = "(?:v\\s*|versão\\s+)(\\d+(?:\\.\\d+)*)";
const pattern = new RegExp(
  "(?<!" + token + ")(?:" + technicalTerm + "|" + explicitVersion + ")(?!" + token + ")",
  "giu"
);

function sayVersion(value) {
  return value.split(".").map(n => /^0\d/.test(n) ? n.split("").join(" ") : n).join(" ponto ");
}

export function pronounce(text) {
  return text.replace(pattern, (_, term, number, explicit) => {
    if (explicit) return "versão " + sayVersion(explicit);
    const spoken = terms.get(term.toLowerCase().replace(/\s+/g, " "));
    return number ? spoken + " " + sayVersion(number) : spoken;
  });
}
