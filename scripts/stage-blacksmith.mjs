// SPDX-License-Identifier: Apache-2.0
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const lab=join(root,"examples/blacksmith");
const scratch=join(root,".scratchpad");
mkdirSync(scratch,{recursive:true});
const dest=mkdtempSync(join(scratch,"blacksmith-"));
for(const file of ["index.html","style.css","recipe.json","model.mjs","app.mjs","world.mjs"]){
  let text=readFileSync(join(lab,file),"utf8");
  if(file.endsWith(".mjs"))text=text.replaceAll('from "../../','from "./');
  writeFileSync(join(dest,file),text.replace('from "../netciv-usage.mjs"','from "./netciv-usage.mjs"'));
}
writeFileSync(join(dest,"netciv-usage.mjs"),readFileSync(join(root,"examples/netciv-usage.mjs"),"utf8").replace("../src/usage-session.js","./src/usage-session.js"));
for(const file of ["src/usage-session.js","src/dom.js","node_modules/three/build/three.module.js","node_modules/three/build/three.core.js"]){
  cpSync(join(root,file),join(dest,file));
}
for(const file of ["LICENSE","NOTICE","node_modules/three/LICENSE"]){
  cpSync(join(root,file),join(dest,file+".txt"));
}
const grip="node_modules/@rb/arcade/src/presentation.js";
cpSync(join(lab,grip),join(dest,grip));
const metadata="node_modules/@rb/arcade/package.json";
cpSync(join(lab,metadata),join(dest,metadata));
console.log(dest);
