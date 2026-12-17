import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const b=await chromium.launch({channel:"msedge"})
try{
for(const width of [390,1366]){
const p=await b.newPage({viewport:{width,height:950},deviceScaleFactor:width===390?1:0.6})
await p.goto(pathToFileURL('Preview.html').href)
await p.locator('.hero img').evaluate(el=>el.decode())
await p.screenshot({path:'artwork/theme-'+width+'.jpg',quality:85})
}
}finally{await b.close()}
