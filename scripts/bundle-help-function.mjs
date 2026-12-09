// Bundle the new function in an isolated build workspace, then expose only
// the finished ESM artifact to Netlify's no-op function packager.
import {mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const target='/tmp/coffee1178-help-preview-functions/menu-help';
const {build}=await import(pathToFileURL(target+'/node_modules/esbuild/lib/main.js'));
const output=new URL('../.netlify/help-functions/',import.meta.url);
await mkdir(output,{recursive:true});
await build({absWorkingDir:target,entryPoints:['menu-help.mjs'],bundle:true,platform:'node',format:'esm',target:'node22',outfile:fileURLToPath(new URL('menu-help.mjs',output)),banner:{js:"import { createRequire as coffeeCreateRequire } from 'node:module'; const require = coffeeCreateRequire(import.meta.url);"}});
