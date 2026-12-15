import { fromMarkdown } from "mdast-util-from-markdown";

function words(node) {
  if (node.type === "text") return node.value;
  if (node.type === "break") return " ";
  if (["html", "code", "inlineCode", "image", "definition"].includes(node.type)) return "";
  const text = (node.children || []).map(words).join("");
  return ["paragraph", "heading", "listItem"].includes(node.type) ? text + "\n" : text;
}

export function speechText(markdown) {
  return words(fromMarkdown(markdown))
    .replace(/(?:https?:\/\/|www\.)\S+|\b(?:[\w-]+\.)+(?:com|org|br|app|io|dev|net)\b\S*/gi, "")
    .replace(/\b(?:clique aqui|ver no github|ver demonstração|baixar currículo \(pdf\))\b/gi, "")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/([^.!?:\s])\s*\n/g, "$1. ")
    .replace(/\s+/g, " ").trim();
}

// Some browser engines silently cut off long utterances. Prefer sentence boundaries.
export function phrases(text, limit = 180) {
  const parts = [];
  while (text.length > limit) {
    const prefix = text.slice(0, limit);
    const end = Math.max(...[". ", "! ", "? ", "; ", ": "].map(mark => prefix.lastIndexOf(mark)));
    const cut = end > 30 ? end + 1 : prefix.lastIndexOf(" ");
    const index = cut > 0 ? cut : limit;
    parts.push(text.slice(0, index).trim());
    text = text.slice(index).trimStart();
  }
  if (text) parts.push(text);
  return parts;
}
