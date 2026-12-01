const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const root=path.resolve(__dirname,'../..');
const resolve=Module._resolveFilename;
Module._resolveFilename=function(request,parent,...args){if(request.startsWith('@/'))request=path.join(root,request.slice(2));return resolve.call(this,request,parent,...args)};
require.extensions['.ts']=require.extensions['.tsx']=function(module,file){const src=fs.readFileSync(file,'utf8');module._compile(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022,resolveJsonModule:true}}).outputText,file)};
require.extensions['.css']=function(module){module.exports=new Proxy({},{get:(_,key)=>key==='__esModule'?false:String(key)})};
const load=Module._load;
Module._load=function(request,parent,...args){
 if(request.includes('CareOrbitLink')){const R=require('react');return {__esModule:true,default:({children,onNavigate,...props})=>R.createElement('a',props,children)}}
 if(request.includes('marketplace-imagery/ManagedImage')){const R=require('react');return{ManagedImage:({slot,...props})=>R.createElement('img',props)}}
 return load.call(this,request,parent,...args)
};
module.exports={root};
