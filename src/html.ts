const ENTITIES: Record<string, string> = { '"': "&quot;", "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** Makes text safe inside HTML and SVG, in an element or a quoted attribute. */
export function escape(text: string) {
  return text.replace(/["&<>]/g, (character) => ENTITIES[character]);
}
