import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.registerMarkdownTransformer((markdown) => {
    let inFence = false;
    return markdown
      .split("\n")
      .map((line) => {
        if (/^\s*(```|~~~)/.test(line)) {
          inFence = !inFence;
          return line;
        }
        if (inFence) return line;
        // Pi styles autolinks as links, so the href becomes an autolink and the text plain prose.
        return line.replace(
          /(!?)\[([^\]\n]*)\]\(\s*<?([^()\s]+)>?(?:\s+"[^"]*")?\s*\)/g,
          (match, bang: string, text: string, href: string) => {
            if (bang.length > 0) return match;
            if (text.trim().length === 0 || text === href) return `<${href}>`;
            return `${text} <${href}>`;
          },
        );
      })
      .join("\n");
  });
}
