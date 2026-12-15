// Rebuild documentation from the checked-in read-only database snapshot.
import fs from 'node:fs';
import {menus} from '../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-menu.mjs';
const root=new URL('../',import.meta.url);
const db=JSON.parse(fs.readFileSync(new URL('tests/fixtures/products.json',root),'utf8'));
const used=new Set(),rows=[];
for(const item of new Map(Object.values(menus).flat().map(x=>[x.name,x])).values()){
 const p=db.find(x=>x.id===item.productId);if(p)used.add(p.id);
 const situations=[];
 if(!p)situations.push('ausente no Supabase');else{
  if(item.name!==p.name)situations.push('nome diferente');
  if(item.price!==p.price_cents)situations.push('preço diferente');
  if(!situations.length)situations.push('igual');
 }
 rows.push({site:item.name,site_price_cents:item.price,supabase:p?.name||null,supabase_price_cents:p?.price_cents??null,product_id:p?.id||null,situation:situations.join('; '),review:item.mappingReviewed?'mapeado':'pendente de conferência'});
}
for(const p of db.filter(p=>!used.has(p.id)))rows.push({site:null,site_price_cents:null,supabase:p.name,supabase_price_cents:p.price_cents,product_id:p.id,situation:'ausente no site',review:'pendente de conferência'});
fs.writeFileSync(new URL('docs/product-reconciliation.json',root),JSON.stringify(rows,null,2)+'\n');
const money=n=>n===null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const counts=Object.fromEntries([...new Set(rows.map(r=>r.situation))].map(k=>[k,rows.filter(r=>r.situation===k).length]));
fs.writeFileSync(new URL('docs/product-reconciliation.md',root),'# Conferência de produtos — 2026-12-15\n\nFonte: consulta somente de leitura ao catálogo de produção utilizado pelo Coffee 1178 OS (vljmywnyzgbssqeyxtbq). Nomes e preços do site sincronizados por UUID. Em 2026-12-04, o proprietário autorizou a correção para Morango Tropical e os preços das tábuas: G/Para Compartilhar a R$ 53,90 e P/Individual a R$ 35,90. As duas descrições incluem os acompanhamentos e frutas confirmados, sem ovo de codorna. Incluídos Brownie Meio Amargo com Nutella e Morango a R$ 15,90 e chás de Erva-doce/Erva-cidreira separados a R$ 5,90 cada com UUIDs reais, autorizados pelo proprietário. Fotos aprovadas da prévia aplicadas a Morango Tropical e Limão Tropical, preservando a foto real do Jamerson. Gin Rickey sincronizado com o cadastro atual do app a R$ 23,90. Gin Beefeater com Morango cadastrado a R$ 25,90 com receita confirmada e montagem autorizada. Chás com sachê dentro da xícara e sem ramos ao lado. Em 2026-12-09 foi cadastrada Empada de Frango com Bacon por R$ 7,90, como item separado da tortinha, com UUID real no catálogo compartilhado e imagem baseada nas fotos enviadas pelo proprietário. Em 2026-12-09, o proprietário também atualizou o Del Valle (cadastro Suco de Uva em Lata) de R$ 7,00 para R$ 8,00. Foram incluídos também os sabores Del Valle Pêssego e Manga, cada um por R$ 8,00 e com UUID próprio. Tial Kids e refrigerantes permanecem inalterados. Em 2026-12-15 foram adicionados Espresso Tônica (sem álcool), R$ 14,90, e Berlin Mango (com vodka), R$ 23,90, com UUIDs reais. A versão sem vodka do Berlin aguarda nome e preço e não foi duplicada. QR Codes e código do aplicativo operacional preservados.\n\n'+rows.length+' produtos únicos conferidos. Resultado: '+JSON.stringify(counts)+'.\n\nO cadastro antes chamado Absolut & Red Bull agora é Jamerson Pêssego & Lime, R$ 29,90. A fotografia anterior não representa esse produto e foi retirada; a foto original enviada pelo proprietário foi adicionada em 2026-12-02. O antigo drink de maçã verde agora é Morango Tropical; a descrição antiga não foi reaproveitada para uma receita diferente e a foto aprovada de morango foi aplicada. As fotos dos demais produtos foram preservadas por UUID.\n\n| Produto do site | Preço do site | Produto Supabase | Preço Supabase | Situação | Associação |\n|---|---:|---|---:|---|---|\n'+rows.map(r=>`| ${(r.site||'—').replaceAll('|','\\|')} | ${money(r.site_price_cents)} | ${(r.supabase||'—').replaceAll('|','\\|')} | ${money(r.supabase_price_cents)} | ${r.situation} | ${r.review} |`).join('\n')+'\n');
