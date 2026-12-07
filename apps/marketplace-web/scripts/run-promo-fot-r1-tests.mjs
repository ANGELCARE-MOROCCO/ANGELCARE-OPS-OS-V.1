import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
const dir=mkdtempSync(join(process.cwd(),'.fot-test-'))
try{
 for(const name of ['model','fot-catalog','fot-data','fot-pdf']){
 const text=readFileSync('angelcare-marketplace/promo-studio/'+name+'.ts','utf8').replace(/from '(\.\/[^']+)'/g,"from '$1.ts'")
 writeFileSync(join(dir,name+'.ts'),text)
 }
 const test=readFileSync('scripts/verify-promo-fot-r1.test.mjs','utf8').replaceAll('../angelcare-marketplace/promo-studio/','./')
 writeFileSync(join(dir,'verify.test.mjs'),test)
 const result=spawnSync(process.execPath,['--experimental-strip-types','--test',join(dir,'verify.test.mjs')],{stdio:'inherit'})
 if(result.error)throw result.error
 process.exitCode=result.status??1
}finally{rmSync(dir,{recursive:true,force:true})}
