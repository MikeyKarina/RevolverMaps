import {Script} from 'node:vm';
import {randomUUID} from 'node:crypto';
export const files=['index.html','style.css','app.js','globe.js','widget.js','widget.html','frame.js','archive.js'];
export const routes='home gallery setupgl setup setupminigl setupmini setupplain setup2d setupbutton setuplink setup24 stats faq news info colorpicker ip terms privacy imprint'.split(' ');
// Reference observations from the 2024 archive. Each feature connects to working site code.
export const targets=[
 ['home','Home and footer','320 px left globe, live miniature statistics link, embed controls, alternate widget links and five footer columns.'],
 ['size','Responsive embeds','GL defaults to automatic width. Offer 320, 270 and 220 px presets plus a custom width.'],
 ['labels','Globe labels','Font selector and label variants for pins, outlines, light and dark bubbles with rounded or square corners.'],
 ['view','Globe camera','Wheel zoom, initial zoom, initial axial tilt and signed rotation speed.'],
 ['light','Earth rendering','Brightness, halo intensity, blur and color controls in Advanced Globe Settings.'],
 ['colors','Map palette','Custom land and ocean colors for the globe, with the Blue Marble option retained.'],
 ['dots','Visitor animation','Separate old and recent dot colors, animation radius and speed.'],
 ['gallery','Widget gallery','Nine designs in the original order, 200 px preview column, 230 px offset and feature lists.'],
 ['mobile','Mobile layout','Stacked gallery with bordered previews, a full-width code area and a compact widget gallery on the homepage.'],
 ['help','Help and installation','Expanded platform-specific help, linked sections for shared IDs and updating an embed, troubleshooting and HTTPS.'],
 ['tools','Tools and statistics','Color picker with six digit hex values, public widget statistics and navigation back to setup.'],
 ['history','News and contact','Dated historical service news, site information, email and credits, clearly separate from current operator details.']
];
export const revision=()=>({id:'base',title:'Initial website',features:[],rules:[],patches:[]});
const text=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u0008\u000b-\u001f]/.test(v);
const colors=/^#[0-9a-f]{6}$/i;
const dims=/^(?:0|[1-9]\d?(?:\.\d)?px)$/;
const allowed={color:colors,'background-color':colors,'border-color':colors,'font-size':/^(?:1[2-9]|2\d|3[0-6])px$/,'font-weight':/^(normal|bold|400|700)$/,'text-align':/^(center|left|right)$/,'line-height':/^(1|1\.[1-9]|2)$/,'border-radius':dims,'padding-top':dims,'padding-bottom':dims,'margin-top':dims,'margin-bottom':dims,gap:dims};
export const selectors=['header','.brand','#main a','#tabs a','.hero','h1','#summary','main','h2','h3','p','.demo','.note','.embed','textarea','.row','.setup','.setup label','.stats','td','th','details','summary','footer','footer h2','.end'];
export const kinds=['style','paragraph','question','links','list','heading','disclosure','instructions','comparison'];
export function checkRule(r){
  if(!r||!routes.includes(r.page)||!kinds.includes(r.kind)||!text(r.key,55)||!r.key.trim()||!text(r.value,650)||!r.value.trim())throw Error('Bad rule');
  if(r.kind==='style'){
    const pattern=Object.hasOwn(allowed,r.key)?allowed[r.key]:null;
    if(!selectors.includes(r.target)||!pattern?.test(r.value))throw Error('Invalid style');
  }else{
    if(!['start','end','after-title','before-footer'].includes(r.target)||/[<>]|https?:|www\.|@/i.test(r.key+r.value))throw Error('Invalid section');
    if(r.kind==='links'&&!r.value.split('|').every(v=>routes.includes(v)))throw Error('Invalid link');
  }
}
export function applyRules(doc,rules){
  if(!Array.isArray(rules)||rules.length>8)throw Error('Invalid change set');
  for(const r of rules){
    checkRule(r);
    const same=x=>x.page===r.page&&x.kind===r.kind&&x.key===r.key&&(x.kind!=='style'||x.target===r.target);
    const pos=doc.rules.findIndex(same);
    const item={page:r.page,kind:r.kind,target:r.target,key:r.key,value:r.value};
    if(pos>=0)doc.rules[pos]=item;
    else if(doc.rules.filter(x=>x.page===r.page&&x.kind!=='style').length>=5&&r.kind!=='style')throw Error('Section limit');
    else doc.rules.push(item);
  }
  if(doc.rules.length>450)throw Error('Rule limit');
}
export function compile(base,doc){
  if(!Array.isArray(doc.features)||!doc.features.every(k=>targets.some(t=>t[0]===k)))throw Error('Unknown feature');
  doc.rules.forEach(checkRule);
  const out={...base};
  for(const edit of doc.patches){
    const {file,before,after}=edit;
    if(!files.includes(file)||typeof before!=='string'||typeof after!=='string'||before.length<6||before.length>5000||after.length>9000||before===after)throw Error('Invalid edit');
    const current=out[file],at=current.indexOf(before);
    if(at<0||at!==current.lastIndexOf(before))throw Error('Source changed or ambiguous');
    out[file]=current.slice(0,at)+after+current.slice(at+before.length);
  }
  for(const f of files){
    if(!out[f]||out[f].length>125000)throw Error('Missing or large source');
    if(f.endsWith('.js'))new Script(out[f],{filename:f});
  }
  for(const [file,markers] of Object.entries({'index.html':['<main','account.js','app.js','globe.js','archive.js','build.js','style.css'],'app.js':['RM.subscribe','RM.mount','pricing','setupgl','widget.js'],'frame.js':['RM.subscribe'],'widget.html':['frame.js','globe.js'],'widget.js':['widget.html'],'globe.js':['/api/visits','requestAnimationFrame']})){
    for(const m of markers)if(!out[file].includes(m))throw Error('Required integration missing: '+m);
  }
  if(JSON.stringify(doc).length>650000)throw Error('Commit the source changes before continuing');
  return out;
}
export function candidate(current,phase,ai,base){
  const next=structuredClone(current);
  const gap=targets.find(([k])=>!next.features.includes(k));
  const automatic=phase==='replica';
  if(!automatic&&phase!=='review')throw Error('Invalid phase');
  if(automatic&&gap)next.features.push(gap[0]);
  if(ai){
    if(!text(ai.title,100)||!text(ai.summary,420)||!Array.isArray(ai.patches)||ai.patches.length>5)throw Error('Invalid proposal');
    if(automatic&&ai.patches.length)throw Error('Source changes require approval');
    applyRules(next,ai.rules);
    next.patches.push(...ai.patches);
  }
  if(JSON.stringify(current)===JSON.stringify(next))return null;
  if(!automatic)compile(base,next);
  const title=[automatic&&gap?.[1],ai?.title].filter(Boolean).join(' · ');
  const summary=[automatic&&gap?.[2],ai?.summary].filter(Boolean).join(' ');
  next.id=randomUUID();next.title=title;
  return {id:next.id,previous:current.id,title,summary,next,changes:{features:next.features.slice(current.features.length),rules:ai?.rules||[],patches:ai?.patches||[]}};
}
