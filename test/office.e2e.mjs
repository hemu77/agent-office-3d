import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {builtin} from '../catalog.js';
import {Market} from '../market.js';
import {demoProvider} from '../providers.js';
import {httpMarket} from '../server.js';

// Use a temporary in-memory server. Hold each plan until the visible worker is checked.
let resume;
const market=new Market({
  filename:':memory:',demo:true,catalog:{agents:builtin,skills:[]},
  providers:{codex:demoProvider(),claude:demoProvider()},
  call:async({stage,agent})=>{
    if(stage==='plan')await new Promise(resolve=>{resume=resolve});
    return {message:agent.name+' '+stage,question:''};
  }
});
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));
assert.ok(executablePath,'Set CHROME_PATH to the local Chrome executable.');
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
const server=httpMarket(market).listen(0,'127.0.0.1');
await once(server,'listening');
try {
  const base='http://127.0.0.1:'+server.address().port+'/';
  // Exercise reduced motion on hosted software-rendered Chrome and animation on desktop.
  const page=await browser.newPage({viewport:{width:1120,height:740},
    reducedMotion:process.env.GITHUB_ACTIONS?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(30000);
  await page.goto(base);
  await page.locator('.office-world.rendered canvas').waitFor();
  for(const [section,brief,provider] of [
    ['Frontend','Build a responsive React form','codex'],
    ['Backend','Design the storage API','claude'],
    ['Research','Compare the supplied studies','codex'],
    ['General','Write a product announcement','claude']
  ]){
    const name='New '+section+' lead';
    await page.locator('nav a[href="#agents"]').click();
    await page.locator('[data-action=add-agent]').first().click();
    const form=page.locator('#agent-form');
    await form.locator('[name=name]').fill(name);
    await form.locator('[name=provider]').selectOption(provider);
    await form.locator('[name=assignment]').fill(brief);
    await form.locator('[name=approval]').uncheck();
    const before=market.tasks.length;
    await form.locator('button[type=submit]').click();
    await page.locator('[data-action=start]').waitFor();
    assert.equal(market.tasks.length,before);
    assert.equal(market.custom.at(-1).section,section);
    assert.equal(await page.locator('[data-room='+section+'] small').textContent(),'3');
    assert.ok((await page.locator('#dialog').innerText()).includes(section+' team'));
    await page.locator('.person-tip').filter({hasText:name}).waitFor();
    await page.locator('[data-action=start]').click();
    await page.locator('.work-note').filter({hasText:name+' · planning'}).waitFor();
    assert.equal(await page.locator('.department.busy').getAttribute('data-room'),section);
    await page.locator('.person-tip').waitFor({state:'hidden',timeout:2000});
    resume();
    await page.locator('#progress .result').waitFor();
    const task=market.tasks[0],lead=market.custom.at(-1).id;
    const reviewer=(provider==='codex'?'claude':'codex')+'-'+section.toLowerCase();
    assert.equal(task.status,'done');
    assert.deepEqual(task.events.filter(e=>e.agent).map(e=>[e.type,e.agent]),[
      ['plan',lead],['work',lead],['review',reviewer],['result',lead]
    ]);
    console.log(section,'✓ room, lead, review, result');
  }
  assert.deepEqual(errors,[]);
} finally {
  resume?.();
  await browser.close();
  server.close();
  market.close();
}
