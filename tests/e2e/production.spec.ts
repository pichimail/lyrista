import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Midi } from "@tonejs/midi";

const fixture="tests/fixtures/piano-g.ogg";
const base=process.env.LYRISTA_QA_URL||"http://127.0.0.1:4381";

for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:768,height:1024}]){
  test("responsive routes "+viewport.width,async({page},info)=>{
    await page.setViewportSize(viewport);
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    for(const path of ["/","/workspace","/studio","/docs","/login"]){
      const res=await page.goto(path,{waitUntil:"domcontentloaded"});
      expect(res?.status()).toBe(200);
      await page.waitForTimeout(700);
      expect(await page.locator("body").evaluate(b=>b.scrollWidth <= innerWidth+2),path+" horizontal overflow").toBeTruthy();
      const broken=await page.locator("img").evaluateAll(imgs=>imgs.filter(n=>{const i=n as HTMLImageElement;return i.complete&&i.naturalWidth===0&&i.getBoundingClientRect().width>0;}).map(n=>(n as HTMLImageElement).src));
      expect(broken,path+" visible broken images").toEqual([]);
      await page.screenshot({path:info.outputPath(path.replaceAll("/","_")+".png"),fullPage:false});
    }
    expect(errors).toEqual([]);
  });
}

test("recorded piano to MIDI in browser",async({page})=>{
  await page.goto("/workspace");
  await page.getByRole("button",{name:"New job",exact:true}).click();
  const input=page.locator('input[type="file"]').first();
  await input.setInputFiles(fixture);
  await page.getByRole("button",{name:"Extract MIDI locally"}).click();
  await expect(page.getByRole("button",{name:"Download MIDI",exact:true})).toBeVisible({timeout:30000});
  const downloading=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download MIDI",exact:true}).click();
  const download=await downloading;const bytes=await readFile((await download.path())!);
  const midi=new Midi(new Uint8Array(bytes));
  expect(midi.tracks.flatMap(t=>t.notes).some(n=>n.midi===79)).toBeTruthy();
});

test("DAW demo playback, mute, WAV and MIDI export",async({page})=>{
  await page.goto("/studio?job=demo-local-01");
  await expect(page.getByRole("button",{name:"Mute drums",exact:true}).first()).toBeVisible();
  await page.waitForTimeout(3000);
  const mute=page.getByRole("button",{name:"Mute drums",exact:true}).first();
  await mute.click();await expect(mute).toHaveAttribute("aria-pressed","true");await mute.click();
  await page.getByRole("button",{name:"Play (Space)",exact:true}).click();
  await expect(page.getByRole("button",{name:"Pause (Space)",exact:true})).toBeVisible();
  await page.waitForTimeout(600);await page.getByRole("button",{name:"Pause (Space)",exact:true}).click();
  await page.getByRole("button",{name:"Export",exact:true}).click();
  let dl=page.waitForEvent("download",{timeout:65000});
  await page.getByRole("menuitem",{name:"Mixdown · WAV",exact:true}).click();
  const wav=await readFile((await (await dl).path())!);expect(wav.subarray(0,4).toString()).toBe("RIFF");expect(wav.length).toBeGreaterThan(44000);
  let signal=false;for(let i=44;i+1<wav.length;i+=2){if(Math.abs(wav.readInt16LE(i))>100){signal=true;break;}}expect(signal).toBeTruthy();
  await page.getByRole("button",{name:"Export",exact:true}).click();dl=page.waitForEvent("download");
  await page.getByRole("menuitem",{name:"MIDI · .mid",exact:true}).click();
  const midi=new Midi(new Uint8Array(await readFile((await (await dl).path())!)));expect(midi.tracks.flatMap(t=>t.notes).length).toBeGreaterThan(0);
});

test("local audio survives reload via IndexedDB",async({page})=>{
  await page.goto("/studio");
  await page.locator('input[type="file"][accept*="audio"]').first().setInputFiles(fixture);
  await expect(page.getByRole("button",{name:"Mute piano-g",exact:true}).first()).toBeVisible();
  await page.reload();await expect(page.getByRole("button",{name:"Mute piano-g",exact:true}).first()).toBeVisible();
  await expect.poll(async()=>page.evaluate(async()=>{
    const raw=localStorage.getItem("lyrista:studio");if(!raw)return false;
    const id=JSON.parse(raw).state.project.tracks[0].clips[0].source;
    return await new Promise<boolean>((res,rej)=>{const r=indexedDB.open("lyrista-studio-media-v1",1);r.onerror=()=>rej(r.error);r.onsuccess=()=>{const db=r.result;const q=db.transaction("audio").objectStore("audio").get(id);q.onsuccess=()=>{res(q.result instanceof Blob&&q.result.size>0);db.close();};q.onerror=()=>rej(q.error);};});
  })).toBeTruthy();
  await page.waitForTimeout(1500);
  await page.getByRole("button",{name:"Export",exact:true}).click();const dl=page.waitForEvent("download");
  await page.getByRole("menuitem",{name:"Mixdown · WAV",exact:true}).click();
  const wav=await readFile((await (await dl).path())!);expect(wav.subarray(0,4).toString()).toBe("RIFF");
  let signal=false;for(let i=44;i+1<wav.length;i+=2){if(Math.abs(wav.readInt16LE(i))>100){signal=true;break;}}expect(signal).toBeTruthy();
});

test("private project and disk asset ownership, stale revision rejected",async({browser})=>{
  test.skip(process.env.LYRISTA_QA_DISK!=="1","Requires isolated local test database and media directory.");
  const contexts=[await browser.newContext(),await browser.newContext()];
  try{
    for(const ctx of contexts){
      const page=await ctx.newPage();await page.goto(base+"/signup");
      await page.locator("#s-name").fill("QA User");await page.locator("#s-email").fill(randomUUID()+"@example.invalid");await page.locator("#s-password").fill("QA-only-password-2026");
      await page.getByRole("button",{name:"Create account",exact:true}).click();
      await expect(page).toHaveURL(/\/workspace/);
    }
    const [a,b]=contexts.map(c=>c.pages()[0]),id=randomUUID(),project=randomUUID(),payload=Array.from(await readFile(fixture));
    const upload=await a.evaluate(async({id,payload})=>{const r=await fetch("/api/studio/assets/local?id="+id,{method:"POST",body:new Uint8Array(payload)});return r.status;},{id,payload});
    expect(upload).toBe(200);
    expect(await a.evaluate(async id=>(await fetch("/api/studio/assets/"+id)).status,id)).toBe(200);
    expect(await b.evaluate(async id=>(await fetch("/api/studio/assets/"+id)).status,id)).toBe(404);
    const document={name:"QA project",bpm:120,snap:"1/4",loop:{on:false,start:0,end:8},tracks:[{id:"track1",name:"Piano",kind:"audio",color:"#a88bff",gain:0,pan:0,mute:false,solo:false,fx:{lpf:20000,hpf:20,reverb:0,delay:0,chorus:0,phaser:0,drive:0,comp:.18},clips:[{id:"clip1",kind:"audio",name:"Piano",start:0,offset:0,duration:1.5,source:"/api/studio/assets/"+id,gain:1,fadeIn:0,fadeOut:0,rate:1,transpose:0}]}]};
    const body={id:project,revision:0,document};
    const save=(page:typeof a)=>page.evaluate(async body=>{const r=await fetch("/api/studio/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});return r.status;},body);
    expect(await save(a)).toBe(200);expect(await save(a)).toBe(409);expect(await save(b)).toBe(400);
    expect(await b.evaluate(async()=>{const r=await fetch("/api/studio/projects");return (await r.json()).projects.length;})).toBe(0);
  }finally{await Promise.all(contexts.map(c=>c.close()));}
});

test("actual HT-Demucs ONNX model runs inside browser",async({page})=>{
  test.skip(process.env.LYRISTA_TEST_ONNX!=="1","Explicit opt-in downloads the integrity-pinned model.");
  test.setTimeout(360000);
  await page.goto("/workspace");await page.getByRole("button",{name:"New job",exact:true}).click();await page.locator('input[type="file"]').first().setInputFiles(fixture);
  await page.getByRole("button",{name:"Separate stems locally"}).click();
  await expect(page.getByRole("button",{name:"Download vocals",exact:true})).toBeVisible({timeout:330000});
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download vocals",exact:true}).click();
  const wav=await readFile((await (await download).path())!);expect(wav.subarray(0,4).toString()).toBe("RIFF");
  await page.getByRole("button",{name:"Open stems in Studio",exact:true}).click();await expect(page).toHaveURL(/studio\?browserStems=1/);
  await expect(page.getByRole("button",{name:"Mute vocals",exact:true}).first()).toBeVisible();
});
