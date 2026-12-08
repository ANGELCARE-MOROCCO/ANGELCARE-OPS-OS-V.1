import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
const dir=mkdtempSync(join(process.cwd(),'.bd-fot-test-'))
try{
 for(const name of ['contract','visual','counter','fot-catalog','fot-data','fot-pdf']){
 const src=readFileSync('angelcare-marketplace/bd-network/'+name+'.ts','utf8').replace(/from '(\.\/[^']+)'/g,"from '$1.ts'")
 writeFileSync(join(dir,name+'.ts'),src)}
 writeFileSync(join(dir,'verify.test.mjs'),readFileSync('scripts/bd-network-r1/fot.test.mjs','utf8'))
 const result=spawnSync(process.execPath,['--experimental-strip-types','--test',join(dir,'verify.test.mjs')],{stdio:'inherit'});if(result.error)throw result.error;process.exitCode=result.status??1
}finally{rmSync(dir,{recursive:true,force:true})}
