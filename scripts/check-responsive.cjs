async(page)=>{
 const check=(c,m)=>{if(!c)throw Error(m);};
 await page.evaluate(()=>localStorage.removeItem('ai-prompty-v1'));
 await page.reload();
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height] of [[375,812],[768,1024],[1024,768],[1440,1080],[812,375]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,{},{timeout:5000});
   check(await page.getByRole('heading',{name:'Znajdź właściwe słowa.',exact:true}).isVisible(),'Heading missing '+width);
   if(width===375)await page.screenshot({path:'output/playwright/mobile.png',fullPage:false});
 }
 await page.setViewportSize({width:375,height:812});
 await page.getByRole('button',{name:'Otwórz menu',exact:true}).click();
 await page.getByRole('button',{name:'Ustawienia AI',exact:true}).click();
 check(await page.getByRole('dialog',{name:'Ustawienia AI'}).isVisible(),'Mobile settings failed');
 await page.getByRole('button',{name:'Zamknij okno',exact:true}).click();
 await page.getByRole('button',{name:'Zamknij nawigację',exact:true}).click();
 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.context().setOffline(true);
 await page.reload();
 check(await page.getByRole('heading',{name:'Znajdź właściwe słowa.',exact:true}).isVisible(),'Offline library failed');
 check(await page.getByText('Offline',{exact:true}).isVisible(),'Offline status missing');
 await page.getByRole('textbox',{name:'Szukaj promptów',exact:true}).fill('10x lepsze');
 check(await page.locator('.prompt-card').count()===1,'Offline search failed');
 await page.context().setOffline(false);
 await page.getByRole('textbox',{name:'Szukaj promptów',exact:true}).fill('');
 await page.setViewportSize({width:1440,height:1080});
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:'output/playwright/desktop.png'});
 console.log('PASS 5 viewports, mobile menu/settings, reduced motion, offline reload and search');
}
