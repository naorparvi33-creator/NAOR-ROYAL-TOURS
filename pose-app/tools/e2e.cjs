const {chromium}=require('playwright');
(async()=>{
  const [pose, y4m, out] = process.argv.slice(2);
  const b = await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+y4m,'--use-gl=angle','--use-angle=swiftshader']});
  const ctx = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,permissions:['camera']});
  const p = await ctx.newPage();
  p.on('pageerror',e=>console.log('PAGEERR',e.message)); p.on('console',m=>{ if(['error','warning'].includes(m.type())) console.log('CONSOLE',m.type(),m.text().slice(0,200)); });
  await p.goto('http://localhost:8791/?pose='+pose);
  await p.waitForSelector('#dLoading[hidden]',{state:'attached',timeout:60000});
  await p.waitForTimeout(800);
  await p.screenshot({path:out+'_detail.png'});
  await p.click('#detail .cta');
  const t0=Date.now(); let sc='--', scores=[];
  while(Date.now()-t0<(+process.env.T||90000)){ await p.waitForTimeout(1000); const st=await p.evaluate(()=>({s:document.querySelector('#scoreNum').textContent,h:document.querySelector('#hint').textContent,scr:document.querySelector('.screen.on').id,mp:!document.querySelector('#mpState').hidden, mpt:document.querySelector('#mpState').textContent})); scores.push(st.scr+':'+st.s); if(st.scr==='camera' && scores.length>3 && scores.length<6){ console.log('state',JSON.stringify(st)); await p.screenshot({path:out+'_cam.png'}); } if(st.scr==='result'){ console.log('AUTO-CAPTURED'); await p.screenshot({path:out+'_result.png'}); break;} }
  console.log(scores.join(' '));
  await b.close();
})();
