// Isolate server bundling from a pre-existing invalid repository-root package.json.
// Never modify that file or any operational code.
import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {menus} from '../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-menu.mjs';
const target='/tmp/coffee1178-help-preview-functions/menu-help';
await mkdir(target,{recursive:true});
for(const file of ['menu-help.mjs','policy.mjs','package.json','package-lock.json'])await copyFile(new URL('../netlify/functions/menu-help/'+file,import.meta.url),target+'/'+file);
const {helpEditorial}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-help-editorial.mjs');
const {publicHours,publicHoursText}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-public-hours.mjs');
await writeFile(target+'/catalog.generated.mjs','// Generated from the canonical public menu; do not edit.\nexport const menus='+JSON.stringify(menus)+';\nexport const helpEditorial='+JSON.stringify(helpEditorial)+';\nexport const publicHours='+JSON.stringify(publicHours)+';\nexport const publicHoursText=()=>'+JSON.stringify(publicHoursText())+';\n');
