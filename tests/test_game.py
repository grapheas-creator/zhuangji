"""Run with python tests/test_game.py (Playwright for Python and Chromium)."""
import hashlib
import json
import shutil
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class ReleaseTests(unittest.TestCase):
    def test_client_release(self):
        build = json.loads((ROOT / "apk/version.json").read_text())["content"]
        wc = ROOT / "wc"
        self.assertIn(f"APP_BUILD='{build}'", (wc / "assets/game.js").read_text())
        self.assertIn(f'boot.js?v={build}" data-build="{build}"', (wc / "index.html").read_text())
        files = json.loads((wc / "assets/resources.json").read_text())
        self.assertEqual(len(files), len({f["path"] for f in files}))
        for item in files:
            with self.subTest(path=item["path"]):
                data = (wc / item["path"]).read_bytes()
                hint = "Run node tools/prepare-boot-media.mjs after changing game assets"
                self.assertEqual(item["size"], len(data), hint)
                self.assertEqual(item["sha256"], hashlib.sha256(data).hexdigest(), hint)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass  # Navigating away stops the opening video.


class GameTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        cls.url = f"http://127.0.0.1:{server.server_port}/wc/"
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.p = self.browser.new_page()
        self.addCleanup(self.p.close)
        self.p.set_default_timeout(30000)
        self.p.add_init_script("window.WCBridge={shellVersion:()=>1238}")
        self.errors = []
        self.p.on("pageerror", lambda err: self.errors.append(str(err)))
        self.js = self.p.evaluate
        self.p.goto(self.url)
        self.wait_ready()

    def wait_ready(self):
        self.p.wait_for_function("window.__bootStillDone===true")
        self.p.locator("#bootStill").wait_for(state="detached")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_browser_redirect_and_legacy_export(self):
        page=self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("localStorage.setItem('pcbs2_biz_v17','{}')")
        page.goto(self.url)
        page.locator("#btnApk").wait_for()
        self.assertEqual(page.locator("#btnPlay").count(),0)
        self.assertEqual(page.locator("#saves a").count(),1)
        self.assertEqual(page.evaluate("typeof APP_BUILD"),"undefined")

    def test_cached_boot_does_not_redownload_resources(self):
        requests=[]
        self.p.on("request",lambda req:requests.append(req.url) if "?sha=" in req.url else None)
        self.p.reload()
        self.wait_ready()
        self.assertEqual(requests,[])
        self.assertTrue(self.js("WCAssets.url('assets/robbery.webp').startsWith('blob:')"))
        self.assertTrue(self.js("Object.keys(window.PART_PHOTO).length>100"))

    def test_only_corrupt_cached_file_is_replaced(self):
        damaged = self.js("""async ()=>{
          const cache=await caches.open('wc-verified-v1');
          const key=(await cache.keys()).find(k=>k.url.includes('/gramo.webp?'));
          const bytes=new Uint8Array(await (await cache.match(key)).arrayBuffer());
          bytes[0]^=1;
          await cache.put(key,new Response(bytes));
          return key.url;
        }""")
        requests=[]
        self.p.on("request",lambda req:requests.append(req.url) if "?sha=" in req.url else None)
        self.p.reload()
        self.wait_ready()
        self.assertEqual(requests,[damaged])

    def test_android_boot_retry_and_corrupt_download(self):
        page = self.browser.new_page(
            viewport={"width": 360, "height": 800}, is_mobile=True, has_touch=True,
            user_agent="Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 "
                       "Version/4.0 Chrome/118.0.0.0 Mobile Safari/537.36 WCShell/1238",
        )
        self.addCleanup(page.close)
        page.set_default_timeout(15000)
        page.add_init_script("window.WCBridge={shellVersion:()=>1238}")
        bad_path="**/assets/art-extra-2.js*"
        page.route(bad_path, lambda route:route.fulfill(body="broken"))
        page.goto(self.url, wait_until="domcontentloaded")
        page.locator("#bootRetry").wait_for()
        self.assertEqual(page.evaluate("typeof APP_BUILD"),"undefined")
        self.assertLess(page.locator("#bootProgress").evaluate("el=>el.value"),100)
        self.assertIn("MB",page.locator("#bootSize").inner_text())
        page.unroute(bad_path)
        page.evaluate("""localStorage.setItem('pcbs2_biz_v17', JSON.stringify({
          v:3,state:{date:'2026-12-01',day:7,cash:5432,jobs:[],inv:[],tut:{done:{},guideOff:true}}
        }))""")
        page.on("pageerror", lambda err: self.errors.append(str(err)))
        with page.expect_navigation(wait_until="domcontentloaded"):
            page.locator("#bootRetry").tap()
        page.wait_for_function("window.__bootStillDone===true",timeout=30000)
        page.locator("#bootStill").wait_for(state="detached")
        self.assertEqual(page.evaluate("Object.keys(PORTRAIT_VIDS).length"), 0)
        page.locator("#tLoad").tap()
        page.locator("[data-load-auto]").tap()
        page.locator("#mYes").tap()
        page.wait_for_function("window.__inGame && state.day===7 && state.cash===5432")
        self.assertEqual(page.evaluate("autoSaveData().state.cash"), 5432)

    def test_new_game_first_order(self):
        self.p.set_viewport_size({"width": 360, "height": 800})
        self.p.locator("#tStart").click()
        self.p.locator("#plotEvent").wait_for()
        self.js("""()=>{
          const plot=document.getElementById('plotEvent');
          for(let i=0;i<100;i++)plot.click();
        }""")
        self.p.locator("#chatPop.on").wait_for()
        self.js("""async()=>{
          const chat=document.getElementById('chatPop');
          for(let i=0;i<40&&chat.classList.contains('on');i++){
            chat.click();
            await new Promise(resolve=>setTimeout(resolve,110));
          }
        }""")
        self.p.locator("#mask.on #mYes").wait_for()
        # The opening plot may be followed by chat and a dialog. It must release
        # its curtain before the welcome card even when those overlays are open.
        self.assertFalse(self.js("!!document.querySelector('#storyCurtain.on')"))
        self.p.locator("#mask.on #mYes").click()
        self.p.locator("#spTake").click()
        self.p.wait_for_function("state.activeId && job().status==='taken'")
        self.assertEqual(self.js("autoSaveData().state.activeId"), self.js("state.activeId"))
        self.assertEqual(self.js("state.day"), 1)

        self.p.locator("#storyPop").wait_for(state="detached")
        self.p.locator("#tutGal.on").wait_for(timeout=4000)
        self.assertEqual(self.js("coachStep().k"), "buy:mb")
        self.assertFalse(self.js("!!document.querySelector('#storyCurtain.on,body.scene-mode,body.story-curtain')"))
        self.p.wait_for_function("""()=>{
          const b=tutBuyEl('mb');
          if(!b)return false;
          const r=b.getBoundingClientRect();
          return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b;
        }""",timeout=2000)
        self.p.evaluate_handle("tutBuyEl('mb')").as_element().click(timeout=2500)
        self.p.locator("#mask.buyConfirm.on").wait_for(timeout=2500)
        self.p.locator("#mYes").click()
        self.p.wait_for_function("coachStep().k==='install:mb' && state.panel==='inv'")
        self.assertTrue(self.js("!!tutInvEl('mb')"))

    def test_story_chain_keeps_its_curtain(self):
        self.assertTrue(self.js("""()=>{
          _storyChain=true;
          storyCurtain(true);
          Scene.begin();
          Scene.enter('plot');
          Scene.exit();
          Scene.end();
          const covered=!!document.querySelector('#storyCurtain.on');
          _storyChain=false;
          storyCurtain(false);
          return covered && !document.querySelector('#storyCurtain.on,body.story-curtain');
        }"""))

    def test_ram_and_machine_inventory(self):
        self.assertEqual(self.js("""()=>{
          state.inv=[];uidSeq=1;
          build.mb={part:{dimm:4,m:'DDR4'}};build.cooler={};build.paste=true;
          const ram={cap:8,m:'DDR4',mult:2};
          placePart('ram',ram,200,'tb');
          save();
          const data=autoSaveData();applyState(data.state,data.build);
          placePart('ram',ram,220,'tb');
          const ids=new Set(build.rams.map(s=>s.kitId)).size;
          // 已经撞号的旧存档也不能一拆全没。
          build.rams.forEach(s=>s.kitId='k1');
          const total=ramTotal();
          removeSlot('ram3');
          const remaining=ramTotal();
          const snapshot={rams:build.rams};
          const n=machineToParts(addMachine(null,null,snapshot));
          build=newBuild();
          const failed=machineToBench(addMachine(null,null,snapshot));
          return [ids,total,remaining,state.inv[0].paid,n,failed.fail,state.inv.length,machinesInInv().length];
        }"""), [2, 32, 16, 220, 1, 1, 3, 0])

    def test_restart_keeps_only_manual_save(self):
        self.js("""()=>{
          hideTitle();save();localStorage.setItem(SLOT_KEY(1),localStorage.getItem(SAVE));
          gameOver();
        }""")
        with self.p.expect_navigation():
            self.js("document.getElementById('goRestart').click()")
        self.wait_ready()
        self.assertTrue(self.js("!localStorage.getItem(SAVE)&&!!slotData(1)"))

    def test_import_from_title(self):
        self.p.set_viewport_size({"width": 390, "height": 844})
        self.js("""()=>{
          localStorage.setItem(SAVE,'{"state":{"jobs":true}}');
          localStorage.setItem(SLOT_KEY(2),'{"state":{"jobs":{}}}');
        }""")
        self.p.reload()
        self.wait_ready()
        self.p.locator("#tLoad").click()
        self.assertEqual(self.p.locator("[data-load-auto]").count(), 0)
        data = self.js("({v:3,state:{...state,cash:4321},build})")
        self.p.locator("#fileInput").set_input_files({
            "name":"save.json", "mimeType":"application/json",
            "buffer":json.dumps(data).encode()
        })
        self.p.locator("#mYes").click()
        self.p.wait_for_function("window.__inGame && state.cash===4321")
        self.assertTrue(self.js("titleScr.classList.contains('hide') && autoSaveData().state.cash===4321"))

    def test_batch_and_bench_overnight(self):
        self.js("""()=>{
          hideTitle();state.day=7;state.story.flags.reopen=true;state.tut.guideOff=true;
          const j={...state.jobs[0],id:'repair',story:false,dueDay:12};
          state.jobs=[j,{...j,id:'batch',bulkQty:6,bulkDone:0,bulkUnitBudget:1400,
            bulkUnitCost:1200,partBudget:8400,labor:1320,dueDay:null}];
          state.dayTotal=2;
          acceptJob(j.id);
          state.diag[j.id]={dust:true,mistakes:1};
          const md=addMachine(j.id,null,{mb:{part:B[0]}});
          machineToBench(md);
          acceptJob('batch');
        }""")
        self.assertEqual(self.js("state.activeId"), "repair")
        self.assertEqual(self.js("slotMeta(autoSaveData()).done"), 0)
        self.js("btnClose.onclick();daySkip.onclick()")
        progress=self.js("state.jobs.find(j=>j.id==='batch').bulkDone")
        self.assertIn(progress, [3,4,5])
        self.assertEqual(self.js("state.cash"), 8000)
        self.assertTrue(self.js("state.diag.repair.dust&&state.benches.repair.mb&&machinesInInv().length===0"))
        self.p.reload()
        self.wait_ready()
        # Isolate settlement from unrelated random same-day orders and their late fees.
        self.js("""()=>{
          hideTitle();
          state.jobs=state.jobs.filter(j=>['batch','repair'].includes(j.id));
          state.dayTotal=state.jobs.length;
          btnClose.onclick();
        }""")
        self.assertEqual(self.js("autoSaveData().state.cash"), 8000)
        self.assertIn("2,520", self.js("dayCard.innerText"))
        self.js("daySkip.onclick()")
        self.assertEqual(self.js("state.cash"), 10520)
        self.assertFalse(self.js("state.jobs.some(j=>j.id==='batch')"))
        self.assertEqual(self.js("state.done.filter(j=>j.id==='batch').length"), 1)

    def test_update_does_not_interrupt_play(self):
        build=json.loads((ROOT/"apk/version.json").read_text())["content"]
        self.assertEqual(self.js("APP_BUILD"), build)
        self.p.route("**/apk/version.json*", lambda route: route.fulfill(json={"content":"99999"}))
        self.js("window.dispatchEvent(new Event('online'))")
        self.p.get_by_text("发现新版本", exact=False).first.wait_for()
        self.js("hideTitle()")
        self.p.wait_for_timeout(1200)
        self.assertEqual(self.p.url, self.url)
        self.assertTrue(self.js("window.__inGame"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
