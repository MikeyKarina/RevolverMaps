(() => {
  const script=document.currentScript;
  const url=new URL(script.src);
  const kind=url.searchParams.get('kind');
  const width=Math.max(40,Math.min(900,Number(url.searchParams.get('s'))||320));
  const frame=document.createElement('iframe');
  frame.title='RevolverMaps visitor statistics · Recreated by Michael Karina';
  frame.style.cssText='display:block;border:0;margin:auto;max-width:100%;width:'+(url.searchParams.get('s')==='0'?'100%':width+'px')+';'+
    (kind==='link'?'height:30px;':'height:auto;aspect-ratio:'+(['map','chart'].includes(kind)?'2':'1'));
  frame.src=url.origin+'/widget.html'+url.search;
  frame.referrerPolicy='origin';
  script.parentNode.insertBefore(frame,script);
})();
