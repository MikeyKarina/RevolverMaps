// The candidate runs inside a limited worker in an opaque, sandboxed document.
// It gets hourly totals only and can return only three short strings.
function runInsight(host,code,data,ready=()=>{}){
  const frame=document.createElement('iframe');
  frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');
  frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'; base-uri 'none'"><script>
  onmessage=function(e){
    const port=e.ports[0];
    const url=URL.createObjectURL(new Blob([e.data.script],{type:'text/javascript'}));
    const w=new Worker(url);
    const stop=()=>{w.terminate();URL.revokeObjectURL(url)};
    w.onmessage=m=>{
      const value=m.data;
      if(value&&['title','value','detail'].every(k=>typeof value[k]==='string'&&value[k].length<400))
        port.postMessage([value.title,value.value,value.detail]);
      stop();
    };
    w.onerror=stop;setTimeout(stop,600);
  }
  </script>`;
  const pipe=new MessageChannel();
  const done=setTimeout(()=>{frame.remove();pipe.port1.close();host.textContent='Preview unavailable.';ready(false)},2500);
  pipe.port1.onmessage=e=>{
    clearTimeout(done);frame.remove();pipe.port1.close();host.replaceChildren();
    ['h3','strong','p'].forEach((tag,i)=>{const el=document.createElement(tag);el.textContent=e.data[i];host.append(el)});
    ready(true);
  };
  frame.onload=()=>{
    const script='"use strict";postMessage((function(hours,total){\n'+code+'\n})('+JSON.stringify(data.hours)+','+Number(data.total)+'));';
    frame.contentWindow.postMessage({script},'*',[pipe.port2]);
  };
  document.body.append(frame);
}
