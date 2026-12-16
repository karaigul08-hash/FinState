import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// These source files use named imports and exports only. Keep the editable
// modules and generate a classic script that also works from file:// URLs.
const files=['core','services','academics','data','icons','storage','app'];
const known=new Set();
let bundle="// FinState browser bundle. Source modules are listed in build.mjs.\n(()=>{\n'use strict';\nconst modules=Object.create(null);\n";
for(const name of files){
  let source=await readFile(new URL(`./dist/${name}.js`,import.meta.url),'utf8');
  const exports=[...source.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/gm)].map(m=>m[1]);
  source=source.replace(/^import\s*\{([^}]+)\}\s*from\s*['"]\.\/(\w+)\.js['"];?\s*$/gm,(_,bindings,dependency)=>{
    if(!known.has(dependency))throw new Error(`Unknown dependency: ${name} → ${dependency}`);
    const destructuring=bindings.split(',').map(binding=>binding.trim().replace(/\s+as\s+/,':')).join(',');
    return `const {${destructuring}}=modules[${JSON.stringify(dependency)}];`;
  });
  source=source.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|class)\s)/gm,'');
  if(/^\s*(?:import|export)\s/m.test(source))throw new Error(`Unsupported module syntax in ${name}`);
  bundle+=`\n// ${name}.js\nmodules[${JSON.stringify(name)}]=(()=>{\n${source}\nreturn {${exports.join(',')}};\n})();\n`;
  known.add(name);
}
bundle+='})();\n';
await writeFile(new URL('./dist/finstate.js',import.meta.url),bundle);
console.log(`Built ${fileURLToPath(new URL('./dist/finstate.js',import.meta.url))}`);
