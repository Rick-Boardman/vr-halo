// SPDX-License-Identifier: Apache-2.0
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const lab=join(root,"examples/trolley");
const scratch=join(root,".scratchpad");
mkdirSync(scratch,{recursive:true});
const dest=mkdtempSync(join(scratch,"trolley-"));
for(const file of ["index.html","style.css","recipe.json","model.mjs","app.mjs","world.mjs"]){
  let text=readFileSync(join(lab,file),"utf8");
  if(file.endsWith(".mjs"))text=text.replaceAll('from "../../','from "./');
  writeFileSync(join(dest,file),text);
}
for(const file of ["src/dom.js","node_modules/three/build/three.module.js","node_modules/three/build/three.core.js"]){
  cpSync(join(root,file),join(dest,file));
}
for(const file of ["LICENSE","NOTICE","node_modules/three/LICENSE"]){
  cpSync(join(root,file),join(dest,file+".txt"));
}
const sim="node_modules/@rb/arcade-simulation";
for(const file of ["index.js","simulation.js","replay.js","behavior.js","progress.js","cycle.js","package.json"]){
  cpSync(join(lab,sim,file),join(dest,sim,file));
}
cpSync(join(lab,sim,"LICENSE"),join(dest,sim,"LICENSE.txt"));
console.log(dest);
