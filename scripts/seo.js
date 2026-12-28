import {writeFile,readFile} from 'node:fs/promises';
export const pages={
  "home": [
    "",
    "3D Visitor Globe and Website Visitor Map",
    "Add a RevolverMaps 3D visitor globe, flag counter or interactive world map to your website. Try all 12 widgets free for seven days."
  ],
  "gallery": [
    "widgets",
    "Website visitor widgets",
    "Try RevolverMaps widgets for blogs and websites. See a 3D visitor globe, flag counter, hit counter and traffic statistics before you embed."
  ],
  "setupgl": [
    "visitor-globe",
    "Interactive visitor globe",
    "Configure a responsive 3D globe with flags, city labels and animated markers. Get installation instructions for your website."
  ],
  "setup": [
    "classic-globe",
    "Classic 3D visitor map",
    "Set a fixed width for your globe, choose a texture and adjust rotation for a page with a dark background."
  ],
  "setupminigl": [
    "mini-globe",
    "Mini visitor globe",
    "Fit a small rotating visitor map into your blog sidebar with a compact globe and adjustable markers."
  ],
  "setupmini": [
    "classic-mini",
    "Classic mini globe widget",
    "Install a compact visitor globe with a dark background for a narrow blog column."
  ],
  "setupplain": [
    "visitor-map",
    "2D website visitor map",
    "Display geographical visitor information on a flat world map. Customize labels, dot size and colors."
  ],
  "setup2d": [
    "classic-map",
    "Classic map with a visitor counter",
    "Add a compact flat map to your site with an optional visit counter and a link to public statistics."
  ],
  "setupbutton": [
    "globe-button",
    "Visitor statistics button",
    "Place a small globe button on a website and link readers to the map’s public statistics."
  ],
  "setuplink": [
    "visitor-counter",
    "Website visitor counter link",
    "Display visits in a text link to your map. See which embed formats work in your page editor."
  ],
  "setupcard": ["visitor-stats-card","Website visitor statistics widget","Embed a traffic stats card with your visit count, hourly activity and peak hour. Set the width, background and chart color."],
  "setupcounter": ["hit-counter","Website hit counter and visit counter","Add a compact HTML hit counter to a website or blog. Customize the digits and background, then embed it with an iframe or script."],
  "setupflags": ["flag-counter","Flag counter for website visitors","Show your top visitor countries with flags and visit totals. Preview the flag counter, customize its colors and copy the website embed code."],
  "setup24": [
    "hourly-chart",
    "Hourly website visitor chart",
    "Show visits by hour in a chart covering up to 24 hours in UTC. Choose a width and bar color."
  ],
  "install": [
    "installation",
    "How to embed a visitor map",
    "Install an HTML visitor map widget using a JavaScript snippet, iframe or URL. Copy working examples and troubleshoot blank maps."
  ],
  "styles": [
    "globe-styles",
    "Customize a visitor globe",
    "Preview ten visitor globe styles including Blue Marble, Night and Aqua. Choose a texture and adjust marker colors for your site."
  ],
  "pricing": [
    "pricing",
    "Visitor map pricing and trial",
    "Explore Starter, Pro and Agency map allowances and proposed USD pricing. Try the widgets for seven days without a card."
  ],
  "news": [
    "news",
    "RevolverMaps service news",
    "See the latest site build time, widget availability and visitor storage status."
  ],
  "faq": [
    "help",
    "Visitor map installation help",
    "Learn how visits are counted, why locations vary, how trial access works and how to troubleshoot an embedded map."
  ],
  "colorpicker": [
    "color-picker",
    "HTML color picker for map markers",
    "Choose a marker color and get its hex value for your website visitor widget."
  ],
  "terms": [
    "terms",
    "Terms of service",
    "Read the rules for publishing visitor maps, using trial access and submitting reviews."
  ],
  "privacy": [
    "privacy",
    "Visitor map privacy policy",
    "Learn how approximate location, website loads, account data and reviews are handled and what visitors can request."
  ],
  "imprint": [
    "imprint",
    "Imprint and credits",
    "Find the service operator and credits for the original design, Earth imagery, flags and geographical data."
  ],
  "info": [
    "contact",
    "About RevolverMaps and contact",
    "Learn how a 3D visitor map works, who operates the service and where to find credits."
  ],
  "stats": [
    "statistics",
    "Visitor statistics",
    "Read hourly widget loads and recent approximate locations for a public visitor map."
  ],
  "ip": [
    "my-ip",
    "My IP address",
    "Display your network address on request and learn how mobile networks and VPNs can affect it."
  ]
};
export const base='https://revolvermaps-live-mk.vercel.app';
export async function publish(html){

  const urls=[];
  const links=['gallery','install','styles','pricing','faq','privacy'].map(k=>`<a href="/${pages[k][0]}.html">${pages[k][1]}</a>`).join(' · ');
  for(const [key,[slug,label,desc]] of Object.entries(pages)){
    const address=base+'/'+(slug?slug+'.html':'');
    const title=slug?label+' | RevolverMaps':'RevolverMaps | '+label;
    const privateRoute=['stats','ip'].includes(key);
    if(!privateRoute)urls.push(address);
    const schema={'@context':'https://schema.org','@type':slug?'WebPage':'WebSite',name:slug?label:'RevolverMaps',url:address,description:desc,publisher:{'@type':'Person',name:'Michael Karina'}};

    if(!slug){
      schema.image=base+'/share.jpg';
      schema.alternateName='Revolver Maps';
      schema.about={'@type':'WebApplication',name:'RevolverMaps',url:base+'/',applicationCategory:'WebApplication',operatingSystem:'Web browser',description:desc};
    }else if(!privateRoute){
      const items=key.startsWith('setup')?['home','gallery',key]:['home',key];
      schema.breadcrumb={'@type':'BreadcrumbList',itemListElement:items.map((id,i)=>({
        '@type':'ListItem',position:i+1,name:id==='home'?'Home':pages[id][1],item:base+'/'+(id==='home'?'':pages[id][0]+'.html')
      }))};
    }
    const related=key==='home'?['setupgl','setupflags','setupcounter','setupcard','setupplain','install']:key==='gallery'?Object.keys(pages).filter(k=>k.startsWith('setup')):key.startsWith('setup')?['gallery','install','faq','pricing']:['setupgl','setupflags','setupcounter','gallery'];
    const browse=related.map(id=>`<a href="/${pages[id][0]}.html">${pages[id][1]}</a>`).join(' ');
    const head=`<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${address}">
${['home','gallery','styles','setupgl','setup','setupmini','setupminigl','setupplain','setup2d'].includes(key)?'<link rel="preload" as="image" href="/earth.png" fetchpriority="high">':''}
${privateRoute?'<meta name="robots" content="noindex,follow">':'<meta name="robots" content="index,follow,max-image-preview:large">'}
<meta property="og:site_name" content="RevolverMaps">
<meta property="og:locale" content="en_US">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${base}/share.jpg">
<meta property="og:image:alt" content="RevolverMaps interactive Earth with city flags and visitor markers">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image:alt" content="RevolverMaps 3D globe with flags and city markers">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${base}/share.jpg">
<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
    const output=html.replace(/<title>[\s\S]*?<meta name="description".*?>/,head)
      .replace('<body>',`<body data-page="${key}">`).replace('<h1></h1>',`<h1>${label}</h1>`)
      .replace('<main></main>',`<main><p>${desc}</p><nav class="quickLinks" aria-label="Explore visitor widgets">${browse}</nav><noscript>${links}<p>Enable JavaScript to interact with the globe and generate code.</p></noscript></main>`);
    await writeFile('dist/'+(slug||'index')+'.html',output);
  }
  for(const file of ['account','widget','admin','demo','example']){
    const path='dist/'+file+'.html';
    await writeFile(path,(await readFile(path,'utf8')).replace('<head>','<head><meta name="robots" content="noindex,nofollow">'+(file==='account'?`<meta property="og:title" content="Try RevolverMaps for seven days"><meta property="og:description" content="Create your own 3D visitor globe and embed it on your website."><meta property="og:image" content="${base}/share.jpg"><meta property="og:type" content="website">`:'')));
  }
  await writeFile('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url=>`<url><loc>${url}</loc></url>`).join('\n')}\n</urlset>`);
  await writeFile('dist/robots.txt','User-agent: *\nDisallow: /api/\nSitemap: '+base+'/sitemap.xml\n');
}
