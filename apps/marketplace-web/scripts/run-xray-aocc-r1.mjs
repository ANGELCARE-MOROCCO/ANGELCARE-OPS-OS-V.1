import {mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
const dir=mkdtempSync(join(process.cwd(),'.xray-aocc-'))
try{
 for(const name of ['catalog','contract','model','geo','render']){
 const src=readFileSync('angelcare-marketplace/store-xray/reporting/'+name+'.ts','utf8').replace(/from '(\.\/[^']+)'/g,"from '$1.ts'")
 writeFileSync(join(dir,name+'.ts'),src)}
 const test=readFileSync('scripts/xray-aocc-r1.test.mjs','utf8')
 writeFileSync(join(dir,'verify.test.mjs'),test)
 const run=spawnSync(process.execPath,['--experimental-strip-types','--test',join(dir,'verify.test.mjs')],{stdio:'inherit'});if(run.error)throw run.error;process.exitCode=run.status??1
}finally{rmSync(dir,{recursive:true,force:true})}
