const feature=k=>EDITION.features.includes(k);
function archiveFields(globe,kind){
  if(kind==='link')return '';
  const color=(name,title,value)=>`<label>${title}<input type="color" name="${name}" value="${value}"></label>`;
  const range=(name,title,min,max,value)=>`<label>${title}<input type="range" name="${name}" min="${min}" max="${max}" value="${value}"></label>`;
  const select=(name,title,values)=>`<label>${title}<select name="${name}">${Object.entries(values).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>`;
  let html='';
  if(globe&&kind!=='button'){
    if(feature('labels'))html+=select('font','Font',{Montserrat:'Montserrat',Poppins:'Poppins',Raleway:'Raleway',Arial:'Arial',Georgia:'Georgia',Times:'Times New Roman',Palatino:'Palatino Linotype',Verdana:'Verdana'})+select('label','Label appearance',{outline:'White city names',two:'City and region'});
    if(feature('view'))html+='<h4>Advanced Globe Settings</h4>'+range('zoom','Initial zoom',75,180,100)+range('tilt','Axial tilt',-90,90,16);
    if(feature('light'))html+=range('brightness','Brightness',30,160,100)+range('intensity','Halo intensity',0,100,80)+range('blur','Halo blur',1,30,12)+color('halo','Halo color','#a8ddff');
    if(feature('colors'))html+='<label>Custom map colors<input name="custom" type="checkbox"></label>'+color('land','Land color','#56a9d4')+color('sea','Ocean color','#063460');
  }
  if(feature('dots')&&['globe','map'].includes(kind))html+='<h4>Recent Location Animation Settings</h4>'+color('recent','Recent locations','#ff1717')+range('radius','Animation radius',2,24,9)+range('pulse','Animation speed',0,10,5);
  return html;
}
function applyArchive(page,main,widgets){
  const $=s=>document.querySelector(s);
  const make=(type,text)=>{const el=document.createElement(type);if(text)el.textContent=text;return el};
  const link=(route,label)=>{const a=make('a',label||widgets[route]?.[0]||route);a.href='?target='+route;return a};
  const block=(title,body)=>{const section=make('section');section.append(make('h2',title),make('p',body));return section};
  if(feature('home')){
    const mini=make('div');mini.className='mini';$('.mini').replaceWith(mini);
    const thumb=make('span');thumb.style='display:block;width:36px;margin:auto';mini.append(thumb);
    RM.mount(thumb,{kind:'button',static:true,stats:'?target=stats&i=demo'});
    if(page==='home'){
      const quick=make('div');quick.className='note';
      quick.append('Other sizes and designs · ',link('setup','Classic Globe'),' · ',link('setup2d','Classic 2D Map'),' · ',link('setupmini','Classic Mini Globe'));
      main.insertBefore(quick,$('#pricing'));
    }
  }
  if(feature('gallery')&&page==='gallery'){
    const details=[
      ['Responsive sizing and transparent backgrounds','Drag to rotate and double-click to zoom','Country flags and recent locations'],
      ['Fixed width and dark background','Counter with public statistics'],
      ['Compact rotating globe for sidebars','Configurable colors and rotation'],
      ['Compact globe on a dark background','Minimal labels'],
      ['Every location is visible at once','Rectangular map with city labels'],
      ['Classic map colors','Compact visitor counter'],
      ['Small animated globe','Links directly to statistics'],
      ['Text only','Links to the public map'],
      ['Visits grouped by hour','Current hour highlighted']
    ];
    document.querySelectorAll('.row').forEach((row,i)=>{
      const ul=make('ul');for(const text of details[i])ul.append(make('li',text));
      row.lastChild.insertBefore(ul,row.lastChild.lastChild);
      const a=link(Object.keys(widgets)[i],'Configure this widget');a.className='note';row.firstChild.append(a);
    });
  }
  if(feature('mobile')){
    document.body.classList.add('archive-mobile');
    if(page==='home'){
      const mobile=make('div');mobile.className='mobile-gallery';
      for(const key of ['setupgl','setupminigl','setupplain','setupbutton','setuplink','setup24']){
        const a=link(key);a.append(make('span',widgets[key][4]));mobile.append(a);
      }
      main.insertBefore(mobile,$('#pricing'));
    }
  }
  if(feature('help')&&page==='faq'){
    main.prepend(link('faq#combine_widgets','Use multiple widgets'),' · ',link('faq#update','Update a map'));
    for(const [id,q,a] of [
      ['combine_widgets','Can multiple widgets share visits?','Set the same widget ID on both. Each embedded widget load increments that counter, so place one counting widget per page.'],
      ['update','How can I change a widget without losing its count?','Find the 24-character ID in the old snippet. Enter it in the new configurator before copying the replacement. This applies to maps on this service only.'],
      ['blogger','Blogger and blog layouts','Use an HTML/JavaScript gadget where you want the map to appear. Paste the snippet and check the published page.'],
      ['wordpress','WordPress and other site builders','Use a custom HTML block on a site that accepts JavaScript. If the editor strips scripts, share your public statistics link instead.'],
      ['wix','Embedded HTML and Wix','Place the snippet inside an HTML embed. Set enough height for the chosen globe width.'],
      ['https','Does the widget support HTTPS?','Use the HTTPS URL from your production domain. Allow that domain in your page’s script and frame policies.'],
      ['render','What if the globe is blank?','Enable JavaScript and canvas rendering. If your browser blocks the embedded frame, open its public statistics directly.']
    ]){const item=make('section');item.id=id;item.append(make('h3',q),make('p',a));main.append(item)}
  }
  if(feature('tools')){
    if(page==='stats'){
      const map=new URLSearchParams(location.search).get('i');
      const edit=link('setupgl','Configure a globe');
      if(/^[a-f0-9]{24}$/.test(map))edit.href+='&i='+map;
      main.append(edit,' · ',link('gallery','All widgets'));
    }
    if(page==='colorpicker'){
      const hex=make('input');hex.maxLength=7;hex.value=$('#picker').value;hex.setAttribute('aria-label','Hex color');
      hex.oninput=()=>{if(/^#?[a-f0-9]{6}$/i.test(hex.value)){$('#picker').value='#'+hex.value.replace('#','');$('output').textContent=$('#picker').value}};
      $('#picker').addEventListener('input',()=>hex.value=$('#picker').value);
      main.append('Hex value ',hex,make('p','Choose a color here or use the color inputs in the widget settings.'),link('setupgl','Open widget settings'));
    }
  }
  if(feature('history')){
    if(page==='news'){
      const old=make('section');old.append(make('h2','From the original service archive'));
      for(const [date,title] of [['25 July 2019','The creators announced their Repings server monitoring service.'],['15 July 2019','IPv6 location estimates returned to the original service.'],['15 March 2017','The Standard GL globe received an update.'],['8 December 2016','A text link joined the widget gallery.']]){
        const when=make('span',date);when.className='note';old.append(when,make('p',title));
      }
      main.append(old);
    }
    if(page==='info'){
      $('h1').textContent='About the RevolverMaps Service';
      main.prepend(block('Web','This site provides visitor globes and live statistics for websites and blogs.'));
      if(EDITION.contact){const mail=main.querySelector('a[href^="mailto:"]');main.append(make('h2','Email'),mail)}
      main.append(make('h2','Credits'),make('p','Original design and service by Daniel Seifert, Karma Implementor. This independent project uses its own visitor data.'));
    }
  }
  for(const rule of EDITION.rules){
    if(rule.page!==page)continue;
    const {kind,target,key,value}=rule;
    if(kind==='style'){for(const el of document.querySelectorAll(target))el.style.setProperty(key,value);continue}
    const expandable=['question','disclosure'].includes(kind);
    const el=make(expandable?'details':'section');el.append(make(expandable?'summary':kind==='heading'?'h2':'h3',key));
    if(['list','instructions','links'].includes(kind)){
      const items=make(kind==='instructions'?'ol':'ul');
      for(const line of value.split('|')){
        const li=make('li');li.append(kind==='links'?link(line):line);items.append(li);
      }
      el.append(items);
    }else if(kind==='comparison'){
      const table=make('table');
      for(const row of value.split('|')){const tr=table.insertRow();for(const v of row.split('='))tr.insertCell().textContent=v}
      el.append(table);
    }else el.append(make('p',value));
    if(target==='start')main.prepend(el);
    else if(target==='after-title')$('.hero').after(el);
    else if(target==='before-footer')$('footer').before(el);
    else main.append(el);
  }
}
