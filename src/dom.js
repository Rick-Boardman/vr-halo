// SPDX-License-Identifier: Apache-2.0
// A retained HTML/SVG view. The host owns its template, events and clock.
const attributes = new Set(["x","y","x1","y1","x2","y2","cx","cy","r","width","height","points","d","transform","opacity","aria-label","aria-valuetext"]);

/** Bind {selector, read(frame), attribute?} projections once. Text is the default. */
export function createDomView(root, bindings) {
  const rows = bindings.map(({selector, read, attribute = "text"}) => {
    const nodes = root.querySelectorAll(selector);
    if (nodes.length !== 1 || typeof read !== "function") throw Error("Invalid binding " + selector);
    if (!attributes.has(attribute) && attribute !== "text" && attribute !== "visible" && attribute !== "value")
      throw Error("Unsupported DOM attribute " + attribute);
    const node = nodes[0];
    return {read, write(value) {
      if (attribute === "text") node.textContent = String(value);
      else if (attribute === "visible") node.style.display = value ? "" : "none";
      else if (attribute === "value") node.value = value;
      else node.setAttribute(attribute, String(value));
    }, last: Symbol()};
  });
  return {
    render(frame) {
      for (const row of rows) {
        const value = row.read(frame);
        if (Object.is(row.last, value)) continue;
        row.write(value);
        row.last = value;
      }
    },
    dispose() { rows.length = 0; }
  };
}
