// Build-only snapshot of the single canonical public menu, never hand-maintained.
import {writeFile} from 'node:fs/promises';
import {menus} from '../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-menu.mjs';
const {helpEditorial}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-help-editorial.mjs');
const {publicHours,publicHoursText}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-public-hours.mjs');
await writeFile(new URL('../netlify/functions/menu-help/catalog.generated.mjs',import.meta.url),'// Generated from customer-menu.mjs; do not edit.\nexport const menus='+JSON.stringify(menus)+';\nexport const helpEditorial='+JSON.stringify(helpEditorial)+';\nexport const publicHours='+JSON.stringify(publicHours)+';\nexport const publicHoursText=()=>'+JSON.stringify(publicHoursText())+';\n');
