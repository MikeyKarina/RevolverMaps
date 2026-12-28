
(()=>{
  const root=document.documentElement;
  const storageKey='revolvermaps-theme';
  const initial=()=>{try{return localStorage.getItem(storageKey)}catch{return null}};
  root.dataset.theme=initial()==='light'?'light':'dark';
  document.addEventListener('DOMContentLoaded',()=>{
    const wrap=document.querySelector('header .wrap');
    if(!wrap)return;
    const toggle=document.createElement('button');
    toggle.type='button';toggle.className='modeSwitch';
    const render=theme=>{
      root.dataset.theme=theme;
      const dark=theme==='dark';
      toggle.title='Switch to '+(dark?'light':'dark')+' mode';
      toggle.setAttribute('aria-label',toggle.title);
      toggle.innerHTML=`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z"/>'}</svg>`;
    };
    render(root.dataset.theme);
    toggle.onclick=()=>{
      render(root.dataset.theme==='dark'?'light':'dark');
      try{localStorage.setItem(storageKey,root.dataset.theme)}catch{}
    };
    window.addEventListener('storage',e=>{if(e.key===storageKey)render(e.newValue==='light'?'light':'dark')});
    wrap.append(toggle);
  });
})();
