import {networkInterfaces} from 'node:os';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const types={'.html':'text/html; charset=utf-8','.woff2':'font/woff2','.css':'text/css','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const root=resolve('dist');
const port=Number(process.env.PORT)||4173;
const lan=process.env.DEMO_LAN==='1';
const local=process.argv.includes('--local');
const ips=Object.values(networkInterfaces()).flat().filter(x=>x.family==='IPv4'&&!x.internal).map(x=>x.address);
const host=local?'127.0.0.1':process.env.DEMO_HOST||ips.find(ip=>ip.startsWith('192.168.'))||ips.find(ip=>ip.startsWith('10.'))||'127.0.0.1';
const config={publisher:'http://'+host+':'+(port+1),maps:'http://'+host+':'+port};
async function handle(req,res){
  try{
    let path=new URL(req.url,'http://localhost').pathname;
    if(lan&&path==='/demo-config.js'){res.setHeader('Content-Type','text/javascript');return res.end('window.DEMO='+JSON.stringify(config)+';')}
    if(lan&&path.startsWith('/api/')&&!['/api/visits','/api/account'].includes(path)){res.statusCode=403;return res.end('{}')}
    if(path==='/api/paystack'){
      const request=new Request('http://localhost/api/paystack',{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})});
      const response=await (await import('../api/paystack.js')).default.fetch(request);
      res.statusCode=response.status;return res.end();
    }
    if(/^\/api\/(admin|account|visits|ip|rebuild)$/.test(path)){
      let body='';for await(const b of req){body+=b;if(body.length>16000)throw Error('Large request')}
      req.body=body?JSON.parse(body):{};
      await (await import('..'+path+'.js')).default(req,res);return;
    }
    if(path==='/')path='/index.html';
    if(path==='/admin')path='/admin.html';
    const file=resolve(root,'.'+path);
    if(!file.startsWith(root+sep))throw Error();
    const body=await readFile(file);res.setHeader('Content-Type',types[extname(file)]||'text/plain');res.end(body);
  }catch{res.statusCode=404;res.end('Not found')}
}
createServer(handle).listen(port,lan&&!local?'0.0.0.0':'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
if(lan)createServer(handle).listen(port+1,local?'127.0.0.1':'0.0.0.0',()=>console.log('Example publisher '+config.publisher));
