import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const root=resolve('dist');
const port=Number(process.env.PORT)||4173;
createServer(async(req,res)=>{
  try{
    let path=new URL(req.url,'http://localhost').pathname;
    if(/^\/api\/(admin|visits|ip|rebuild)$/.test(path)){
      let body='';for await(const b of req)body+=b;
      req.body=body?JSON.parse(body):{};
      await (await import('..'+path+'.js')).default(req,res);return;
    }
    if(path==='/')path='/index.html';
    if(path==='/admin')path='/admin.html';
    const file=resolve(root,'.'+path);
    if(!file.startsWith(root+sep))throw Error();
    const body=await readFile(file);res.setHeader('Content-Type',types[extname(file)]||'text/plain');res.end(body);
  }catch{res.statusCode=404;res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
