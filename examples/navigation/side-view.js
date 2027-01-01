// SPDX-License-Identifier: Apache-2.0
// Standalone profile for fixed, screen-relative side views. Hosts own collision and gravity.
export const sideViewProfile = {
  title:"Side View",
  keys:{ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down",
    a:"left",d:"right",w:"up",s:"down",q:"actLeft",e:"actRight"," ":"act",Home:"reset"},
  help:[["A/D · ← →","Walk"],["W/S · ↑ ↓","Climb or descend"],["Q/E","Act left or right"],
    ["Space","Act facing forward"],["Double-click","Use highlighted target"],["Gamepad","D-pad moves · LB/RB act · A faces forward"]]
};

export function bindSideView({surface,enabled,command,pick,highlight}){
  const events=new AbortController(),options={signal:events.signal};
  window.addEventListener("keydown",e=>{
    if(!enabled()||e.altKey||e.ctrlKey||e.metaKey||e.target.closest("button,select,input,textarea,[contenteditable]"))return;
    const key=sideViewProfile.keys[e.key.length===1?e.key.toLowerCase():e.key];
    if(!key)return;
    e.preventDefault();
    if(!e.repeat||["left","right","up","down"].includes(key))command(key);
  },options);
  surface.addEventListener("pointermove",e=>highlight(enabled()?pick(e):null),options);
  surface.addEventListener("pointerleave",()=>highlight(null),options);
  surface.addEventListener("dblclick",e=>{
    if(!enabled()||e.button!==0)return;
    const key=pick(e);
    if(key)command(key);
  },options);
  let held=new Set();
  return {
    read(){
      const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.mapping==="standard");
      const next=new Set();
      for(const [i,key] of [[12,"up"],[13,"down"],[14,"left"],[15,"right"],[4,"actLeft"],[5,"actRight"],[0,"act"]]){
        if(!pad?.buttons[i]?.pressed)continue;
        next.add(key);
        if(enabled()&&!held.has(key))command(key);
      }
      held=next;
    },
    dispose(){events.abort();}
  };
}

export function sideExercise(stage,enabled,status){
  const panel=document.createElement("div");
  panel.className="side-view";
  panel.innerHTML=`<svg viewBox="0 0 720 288" role="img" aria-label="Loading dock with ladder, crate, gold switch and exit gate"></svg>
    <nav aria-label="Side View controls"></nav>`;
  stage.prepend(panel);
  const svg=panel.querySelector("svg"),bar=panel.querySelector("nav");
  let x,y,face,box,holes,hot,follow=false,grid=true;
  const floor=i=>i>=9?3:holes.has(i)?5:4;
  const open=()=>box===6;
  function target(dir){
    const col=x+dir;
    if(col<0||col>13||col===8||y!==floor(x))return;
    if(box===col&&floor(col)===y)return {col,row:y,type:"lift"};
    if(box===null&&floor(col)>=y)return {col,row:floor(col),type:"drop"};
    if(box!==col&&[2,4,5].includes(col)&&floor(col)===y&&y===4)return {col,row:y+1,type:"dig"};
  }
  function draw(){
    const start=follow?Math.max(0,Math.min(5,x-5)):0;
    svg.setAttribute("viewBox",start*48+" 0 "+(follow?480:720)+" 288");
    let art="";
    function rect(a,b,w,h,color,r=2){
      art+='<rect x="'+a+'" y="'+b+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>';
    }
    for(let i=0;i<15;i++){
      const a=i*48,b=floor(i)*48;
      if(grid)rect(a,0,1,288,"#244158");
      for(let j=b;j<288;j+=48){
        const clay=[2,4,5].includes(i)&&j===192;
        rect(a+1,j,46,46,clay?"#b95437":"#274962");
        rect(a+1,j,46,4,clay?"#ffa574":"#5088a0");
        if(clay){rect(a,j+22,48,3,"#783e33");rect(a+16,j+4,3,18,"#783e33");rect(a+31,j+25,3,21,"#783e33");}
      }
    }
    for(const a of [392,420])rect(a,94,5,99,"#dfac68");
    for(let j=100;j<192;j+=14)rect(392,j,32,4,"#ffcf8d");
    rect(288,185,48,7,open()?"#59f6bd":"#ffca58");
    rect(586,40,30,open()?9:104,open()?"#59f6bd":"#f6756b");
    const a=x*48,b=y*48;
    rect(a+10,b-24,28,24,"#34c6ac");rect(a+8,b-42,32,21,"#ffcb74");
    rect(a+21+face*10,b-36,6,7,"#102337");
    const u=(box??x)*48,v=box===null?b-86:floor(box)*48-40;
    rect(u+4,v,40,40,"#d78844");rect(u+8,v+4,32,32,"#764528");
    art+='<path d="M'+(u+8)+' '+(v+4)+'l32 32m-32 0l32 -32" stroke="#e9a45e" stroke-width="5"/>';
    if(hot){
      const t=target(hot==="actLeft"?-1:1);
      if(t)art+='<rect x="'+(t.col*48+2)+'" y="'+(t.row*48-46)+'" width="44" height="44" fill="none" stroke="#fff7aa" stroke-width="4"/>';
    }
    svg.innerHTML=art;
    panel.dataset.state=[x,y,box??"held",open()].join(",");
    status.textContent=x>=13?"Exit reached!":open()?
      (x<6?"Gate open · W to step onto the crate":x===8&&y===4?"W to climb the ladder":"Gate open · head right"):
      box===null?"Drop on the gold switch":"Lift the crate · try E";
  }
  function reset(){
    x=3;y=4;face=1;box=4;holes=new Set();hot=null;draw();
  }
  function command(key){
    if(key==="reset")return reset();
    if(key==="left"||key==="right"){
      face=key==="left"?-1:1;
      const next=x+face;
      if(next>=0&&next<15&&next!==box&&(next!==12||open())&&floor(next)>=y){
        x=next;y=floor(x);
      }
    }else if(key==="up"){
      if(x===8)y=3;
      else if(x+face===box&&floor(box)===y){x=box;y--;}
      else if(floor(x+face)===y-1&&x+face!==box&&x+face>=0&&x+face<15){x+=face;y--;}
    }else if(key==="down"){
      if(x===8)y=4;
    }else{
      const dir=key==="act"?face:key==="actLeft"?-1:1,t=target(dir);
      if(!t)return;
      face=dir;
      if(t.type==="dig")holes.add(t.col);
      else box=t.type==="lift"?null:t.col;
    }
    hot=null;draw();
  }
  function pick(e){
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const dir=point.x<(x+.5)*48?-1:1,t=target(dir);
    if(t&&Math.abs(point.x/48-t.col-.5)<.7&&Math.abs(point.y/48-t.row+.5)<.75)return dir<0?"actLeft":"actRight";
  }
  for(const [key,label] of Object.entries({left:"←",right:"→",up:"↑",down:"↓",actLeft:"Q",act:"Act",actRight:"E",follow:"Follow"})){
    const button=document.createElement("button");
    button.textContent=label;button.setAttribute("aria-label",label+" "+key);
    button.onclick=()=>{
      if(enabled()){
        if(key==="follow"){follow=!follow;button.ariaPressed=String(follow);draw();}
        else command(key);
      }
      stage.querySelector("canvas").focus({preventScroll:true});
    };
    bar.append(button);
  }
  reset();
  const input=bindSideView({surface:svg,enabled,command,pick,highlight:key=>{
    if(hot!==key){hot=key;draw();}
  }});
  return {reset,read:input.read,grid(value){grid=value;draw();},dispose(){input.dispose();panel.remove();status.textContent="";}};
}
