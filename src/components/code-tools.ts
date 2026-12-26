/** Formatting and syntax colours. Loaded only when someone opens a source file. */
import hljs from "highlight.js/lib/core";
import css from "highlight.js/lib/languages/css";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import xml from "highlight.js/lib/languages/xml";
import beautify from "js-beautify";

hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("json", json);
hljs.registerLanguage("css", css);
hljs.registerLanguage("xml", xml);

export type Language = "javascript" | "json" | "css" | "xml";

/** Colouring creates an element per token, which gets slow in very large files. */
const HIGHLIGHT_LIMIT = 250_000;

export function prepareCode(text: string, language: Language | null, format: boolean) {
  const output = format && language ? formatCode(text, language) : text;
  const html =
    language && output.length <= HIGHLIGHT_LIMIT
      ? // highlight.js escapes the source, so markup inside an extension stays text.
        hljs.highlight(output, { language, ignoreIllegals: true }).value
      : null;
  return { text: output, html };
}

function formatCode(text: string, language: Language): string {
  const options = { indent_size: 2, end_with_newline: false };
  switch (language) {
    case "css":
      return beautify.css(text, options);
    case "xml":
      return beautify.html(text, options);
    default:
      return beautify.js(text, options);
  }
}
