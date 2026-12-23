// SPDX-License-Identifier: Apache-2.0
// Logical pixels, local to a createHudSurface draw call.
export const night = Object.freeze({
  base:"#0b1721", surface:"#122633", field:"#1d3948", edge:"#365362",
  ink:"#f4f6ed", quiet:"#b1c8d1", accent:"#65e6c4", gold:"#ffd58a", dark:"#092328"
});

export function grid(box, count, columns, gap = 8) {
  if (!count) return [];
  const cols = Math.max(1, Math.min(count, Math.floor(columns)));
  const rows = Math.ceil(count/cols);
  const w = (box.w-gap*(cols-1))/cols, h = (box.h-gap*(rows-1))/rows;
  return Array.from({length:count},(_,i) => ({
    x:box.x+(i%cols)*(w+gap), y:box.y+Math.floor(i/cols)*(h+gap), w,h
  }));
}

// Keep data and sort order in the application. Materialize just the current page.
export function pageOf(rows, { filter = () => true, compare, page = 0, size = 5 } = {}) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError("Positive HUD page size required");
  const matches = rows.filter(filter);
  if (compare) matches.sort(compare);
  const pages = Math.max(1, Math.ceil(matches.length/size));
  const index = Math.max(0,Math.min(pages-1,Math.floor(page)));
  return { rows:matches.slice(index*size,(index+1)*size), total:matches.length, index,pages };
}

export function hudKit(frame, theme = night, scale = 1) {
  const {ctx:c, register, hover, focus, held} = frame;
  const {base,surface,field,edge,ink,quiet,accent,gold,dark} = theme;
  function panel(b, fill = surface, line = edge, radius = 8) {
    if (b.w <= 0 || b.h <= 0) return;
    c.beginPath();
    c.roundRect(b.x+.5,b.y+.5,b.w-1,b.h-1,radius);
    c.fillStyle = fill; c.fill();
    if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); }
  }
  function text(value, b, size = 15, color = ink, align = "left", bold = false) {
    if (b.w <= 0 || b.h <= 0) return;
    c.font = (bold ? "650 " : "450 ")+Math.round(size*scale)+"px Segoe UI, sans-serif";
    c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle";
    const x = align === "center" ? b.x+b.w/2 : align === "right" ? b.x+b.w : b.x;
    c.fillText(String(value),x,b.y+b.h/2,b.w);
  }
  function button(b,id,label,press,options = {}) {
    const hot = hover === id || focus === id;
    const on = !options.disabled && (options.primary || held === id);
    const border = hot ? gold : options.selected ? accent : edge;
    register({...b,id,press,disabled:options.disabled,drop:options.drop,adjust:options.adjust,input:options.input});
    panel(b,on ? accent : options.disabled ? base : hot || options.selected ? field : surface,border);
    text(label,{...b,x:b.x+7,w:b.w-14},15,on ? dark : options.disabled ? quiet : options.selected ? accent : ink,"center",true);
    return hot;
  }
  function progress(b,value,max,color = accent) {
    const part = max > 0 ? Math.max(0,Math.min(1,value/max)) : 0;
    panel(b,field,null,b.h/2);
    if (part*b.w >= 1) panel({...b,w:b.w*part},color,null,b.h/2);
  }
  function slider(b,id,value,change) {
    const set = v => change(Math.min(1,Math.max(0,v)));
    register({...b,id,drag:({x})=>set(x),adjust:d=>set(value+d*.05)});
    progress({...b,y:b.y+b.h/2-3,h:7},value,1);
    c.fillStyle = focus === id || hover === id ? gold : ink;
    c.beginPath(); c.arc(b.x+value*b.w,b.y+b.h/2,8,0,Math.PI*2); c.fill();
  }
  function chart(b,values,color = accent) {
    if (values.length < 2) return;
    const min = Math.min(...values), delta = Math.max(...values)-min || 1;
    const path = values.map((v,i)=>[b.x+i*b.w/(values.length-1),b.y+b.h-(v-min)*b.h/delta]);
    const fill = c.createLinearGradient(0,b.y,0,b.y+b.h);
    fill.addColorStop(0,color+"55"); fill.addColorStop(1,color+"00");
    c.beginPath();
    for (const p of path) c.lineTo(...p);
    c.lineWidth = 2; c.strokeStyle = color; c.stroke();
    c.lineTo(b.x+b.w,b.y+b.h); c.lineTo(b.x,b.y+b.h); c.closePath();
    c.fillStyle = fill; c.fill();
  }
  function tree(b,nodes,choose) {
    const cols = Math.max(...nodes.map(n=>n.col))+1;
    const cells = grid(b,cols*(Math.max(...nodes.map(n=>n.row))+1),cols,12);
    const boxes = new Map(nodes.map(n=>[n.id,cells[n.row*cols+n.col]]));
    for (const node of nodes) {
      const target = boxes.get(node.id);
      for (const id of node.needs ?? []) {
        const start = boxes.get(id);
        const x = start.x+start.w, y = start.y+start.h/2, end = target.y+target.h/2;
        c.strokeStyle = node.available ? accent : edge;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(x,y); c.lineTo(x+6,y); c.lineTo(x+6,end);
        c.lineTo(target.x,end); c.stroke();
      }
    }
    for (const node of nodes) button(boxes.get(node.id),node.id,node.label ?? node.id,()=>choose(node.id),
      {primary:node.done,selected:node.selected});
  }
  return { panel,text,button,progress,slider,chart,tree };
}
