const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const app=path.resolve(__dirname,'../..');
module.exports=function loader(mocks={}){
 const cache=new Map();
 function load(file){if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},reportDiagnostics:true});
  const diagnostics=(compiled.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);if(diagnostics.length)throw Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>app,getNewLine:()=> '\n'}));
  new Function('require','module','exports',compiled.outputText)(name=>{
   if(Object.hasOwn(mocks,name))return mocks[name];if(name==='server-only')return{};
   if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
   if(name.startsWith('.')||name.startsWith('@/')){const base=name.startsWith('@/')?path.join(app,name.slice(2)):path.resolve(path.dirname(file),name);const target=[base,base+'.ts',base+'.tsx'].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());if(!target)throw Error('Missing source '+base);return load(target);}
   return require(name);
  },m,m.exports);return m.exports;
 }
 return relative=>load(path.isAbsolute(relative)?relative:path.join(app,relative));
};
