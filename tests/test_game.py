"""Run with python tests/test_game.py (Playwright for Python and Chromium)."""
import hashlib
import importlib.util
import json
import runpy
import shutil
import subprocess
import sys
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class ReleaseTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "Node.js required for chart validation")
    def test_rhythm_charts_and_grading(self):
        subprocess.run(["node", ROOT / "tests/rhythm-score.js"], cwd=ROOT, check=True)

    @unittest.skipUnless(all(importlib.util.find_spec(name) for name in ("numpy", "scipy", "soundfile")),
                         "Install tools/audio dependencies to match notes against instruments")
    def test_rhythm_source_instruments(self):
        for command in (["charts.py", "--check"], ["check_charts.py"]):
            subprocess.run([sys.executable, "-B", *command],
                           cwd=ROOT / "tools/audio", check=True)

    @unittest.skipUnless(shutil.which("node"), "Node.js required for dialogue route checks")
    def test_story_flow_combinations_and_continuous_reading(self):
        subprocess.run(["node", ROOT / "tests/story-flow.mjs"], cwd=ROOT, check=True)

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

    @unittest.skipUnless(shutil.which("node"), "Node.js required for the street script export")
    def test_street_script_matches_voice_importer(self):
        rows = json.loads(subprocess.check_output(["node", ROOT / "tools/street-lines.mjs"]))
        location = runpy.run_path(str(ROOT / "tools/import-voices.py"))["location"]
        self.assertEqual(len(rows), 107)
        self.assertEqual(len(set(r["group"] for r in rows)), 10)
        self.assertEqual(len({r["id"] for r in rows}), len(rows))
        self.assertEqual(len({(r["scope"], r["person"], r["text"]) for r in rows}), len(rows))
        self.assertEqual({r["person"] for r in rows}, {"旺财", "墨桀", "陈默", "周芹", "不是阿妈", "刘警官"})
        for r in rows:
            with self.subTest(line=r["id"]):
                self.assertEqual(location(r["source"]), ("street", r["scope"]))
                self.assertEqual(r["file"], r["id"] + ".wav")
                self.assertTrue(r["spoken"] and r["voice"])
        self.assertEqual([r["text"] for r in rows if r["condition"]], ["你看，还是这招管用。"])

    @unittest.skipUnless(shutil.which("node"), "Node.js required for the people script export")
    def test_people_script_matches_voice_importer(self):
        rows = json.loads(subprocess.check_output(["node", ROOT / "tools/people-lines.mjs"]))
        location = runpy.run_path(str(ROOT / "tools/import-voices.py"))["location"]
        self.assertEqual(len(rows), 173)
        self.assertEqual(len({r["group"] for r in rows}), 18)
        shop = json.loads(subprocess.check_output(["node", ROOT / "tools/people-lines.mjs", "--shop"]))
        self.assertEqual([r["page"] for r in shop], [i for i in range(1, 14) if i != 4])
        self.assertEqual({r["person"] for r in shop}, {"旺财", "某菇"})
        rows.extend(shop)
        raw = (ROOT / "wc/assets/voice/catalog.js").read_text().split("window.WC_VOICES=", 1)[1]
        clips = {r["id"]: r for r in json.loads(raw.strip().removesuffix(";"))}
        self.assertFalse({r["id"] for r in rows} - clips.keys())
        self.assertEqual({k for k,c in clips.items() if c['bank']=='mini'}, {r["id"] for r in shop})
        self.assertNotIn('people_mini_after_04', clips)  # The fourth page is narration.
        self.assertEqual(len({r["id"] for r in rows}), len(rows))
        self.assertEqual(len({(r["scope"], r["person"], r["text"]) for r in rows}), len(rows))
        self.assertEqual({r["person"] for r in rows}, {"旺财", "墨桀", "陈默", "爸爸", "不是阿妈", "某菇"})
        for r in rows:
            with self.subTest(line=r["id"]):
                bank, scope = location(r["source"])
                self.assertEqual(scope, r["scope"])
                c = clips[r["id"]]
                self.assertEqual((c["bank"], c["scope"], c["who"], c["text"]),
                                 (bank, scope, r["person"], r["text"]))
                self.assertEqual(r["file"], r["id"] + ".wav")
                self.assertTrue(r["spoken"] and r["voice"])

    def test_nocturne_pack(self):
        import gzip
        import struct
        path=ROOT/"wc/assets/nocturne.bin"
        data=gzip.decompress(path.read_bytes())
        self.assertEqual(data[:4],b'MG03')
        size,=struct.unpack_from('<I',data,4)
        header=json.loads(data[8:8+size])
        groups=header['groups']
        keys=header['keys']
        self.assertEqual((header['fps'],header['length']),(15,180))
        self.assertEqual(len(set(groups)),18)
        self.assertEqual(keys[-1],'Warmth')
        self.assertTrue({'Head','Treasure','FoldedArms'}<=set(groups))
        self.assertEqual(len(header['fingers']),15)
        for k,bone in enumerate(header['fingers']):
            self.assertEqual(len(bone),6)
            if k%3:
                self.assertEqual(header['fingers'][k-1][3:],bone[:3])
        at=8+size
        stride=2*(7*len(groups)+len(keys))
        for clip in range(2):
            end=at+header['length']*stride
            first=struct.unpack_from(f'<{stride//2}h',data,at)
            last=struct.unpack_from(f'<{stride//2}h',data,end)
            self.assertLessEqual(max(abs(a-b) for a,b in zip(first,last)),7)
            at=end+stride
        triangles=0
        for name in groups:
            n,count,changes=struct.unpack_from('<III',data,at)
            self.assertTrue(0<n<=65535 and count>0 and count%3==0,name)
            self.assertLessEqual(max(data[at+26:at+12+15*n:15]),169)
            if name=='FoldedArms':
                arm=data[at+26:at+12+15*n:15]
            at+=12+15*n
            prev=0
            for (diff,) in struct.iter_unpack('<H',data[at:at+2*count]):
                prev=(prev+diff)&65535
                self.assertLess(prev,n)
            at+=2*count
            triangles+=count//3
            for index,key,*_ in struct.iter_unpack('<HBhhh',data[at:at+9*changes]):
                self.assertLess(index,n)
                self.assertLess(key,len(keys)-1)
            at+=9*changes
        self.assertEqual(len(data)-at,7*header['weights'])
        seen=set()
        digits=set()
        for index,ab,cd,b,c,d in struct.iter_unpack('<HBBBBB',data[at:]):
            self.assertNotIn(index,seen)
            self.assertEqual(arm[index],167)
            self.assertGreaterEqual(255-b-c-d,b-2)
            self.assertTrue(b>=c>=d)
            seen.add(index)
            digits.add(ab>>4)
        self.assertEqual(set(range(1,16))-digits,set())
        self.assertLess(triangles,180000)
        self.assertLess(path.stat().st_size,1600000)

    def test_figure_packs(self):
        import gzip
        import struct

        for name in ("figure.bin", "figure-story.bin"):
            with self.subTest(name=name):
                data = gzip.decompress((ROOT / "wc/assets" / name).read_bytes())
                self.assertEqual(data[:4], b"MJ48")
                at = 4
                triangles = []
                vertices = []
                for _ in range(3):  # common mesh and the two interchangeable outfits
                    n, count = struct.unpack_from("<II", data, at)
                    self.assertTrue(0 < n <= 65535 and count > 0 and count % 3 == 0)
                    vertices.append(n)
                    triangles.append(count // 3)
                    at += 8 + 12 * n
                    prev = 0
                    for (diff,) in struct.iter_unpack("<H", data[at:at + 2 * count]):
                        prev = (prev + diff) & 65535
                        self.assertLess(prev, n)
                    at += 2 * count
                self.assertEqual(len(data), at)
                self.assertLess(triangles[0] + max(triangles[1:]), 65536)
                rig_file = ROOT / "wc/assets" / name.replace(".bin", "-rig.bin")
                rig = json.loads(gzip.decompress(rig_file.read_bytes()))
                self.assertEqual(rig["fps"], 30)
                self.assertEqual(list(map(len, rig["groups"])), vertices)
                joints = [b[0] for b in rig["bones"]]
                self.assertEqual(len(set(joints)), len(joints))
                self.assertEqual(joints[0], "Root")
                self.assertLess(len(joints), 256)
                for i, (_, parent, x, y, z) in enumerate(rig["bones"]):
                    self.assertTrue(0 <= parent < i if i else parent == -1)
                for group in rig["groups"]:
                    self.assertTrue(all(0 <= a < len(joints) and 0 <= b < len(joints)
                                        and 0 <= w <= 255 for a, b, w in group))
                if name == "figure.bin":
                    # The two free paws share a skinned mesh across both costumes.
                    parents = {joint: joints[parent] for joint, parent, *_ in rig["bones"] if parent >= 0}
                    weighted = {joints[i] for a, b, w in rig["groups"][0]
                                for i, weight in ((a, w), (b, 255 - w)) if weight}
                    for side in (".R", ".L"):
                        self.assertEqual(parents["Hand" + side], "Forearm" + side)
                        for i in range(1, 5):
                            digit, tip = f"Digit{i}{side}", f"Pad{i}{side}"
                            self.assertEqual(parents[digit], "Hand" + side)
                            self.assertEqual(parents[tip], digit)
                            self.assertTrue({digit, tip} <= weighted)
                self.assertEqual(len(rig["shapes"]), 12)
                for rows in rig["shapes"].values():
                    self.assertTrue(rows and all(0 <= i < vertices[0] for i, x, y, z in rows))
                self.assertEqual(set(rig["moves"]), {"lamp", "vr"} if "story" in name else {"base"})
                for looks in rig["moves"].values():
                    self.assertEqual(set(looks), {"idle", "hello", "laugh", "startled", "shy"})
                    neutral = {}
                    for action in looks.values():
                        for key, curve in action["curves"].items():
                            self.assertIn(key, set(joints) | rig["shapes"].keys() | {"Shift"})
                            self.assertEqual([curve[0][0], curve[-1][0]], [0, action["n"]])
                            self.assertTrue(all(a[0] < b[0] for a, b in zip(curve, curve[1:])))
                            width = 2 if key in rig["shapes"] else 4
                            self.assertTrue(all(len(row) == width for row in curve))
                            self.assertEqual(neutral.setdefault(key, curve[0][1:]), curve[-1][1:])
                            self.assertEqual(curve[0][1:], curve[-1][1:])
                    for action in looks.values():
                        for key, value in neutral.items():
                            if any(value):
                                self.assertIn(key, action["curves"])

    def test_mogu_chinese_captions(self):
        raw = (ROOT / "wc/assets/voice/catalog.js").read_text().split("window.WC_VOICES=", 1)[1]
        clips = json.loads(raw.strip().removesuffix(";"))
        captions = {c["id"]: c["text"] for c in clips if c["who"] == "某菇"}
        self.assertEqual(len(captions), 60)
        self.assertFalse(any(c["who"] == "神秘人" for c in clips))
        for text in captions.values():
            self.assertRegex(text, r"[一-龥]")
            self.assertNotRegex(text, r"[ぁ-んァ-ヶ]")
        self.assertEqual(captions["soft_legendoffer_06"], "一首。")
        self.assertEqual(captions["soft_rhythm_g5_after_07"], "这是我的号码。想听那张碟了，就打给我。")
        self.assertEqual(captions["people_encore_after_10"], "……再来两遍。")

    def test_voice_packs(self):
        folder = ROOT / "wc/assets/voice"
        raw = (folder / "catalog.js").read_text().split("window.WC_VOICES=", 1)[1]
        entries = json.loads(raw.strip().removesuffix(";"))
        original = [e for e in entries if not e["id"].startswith("soft_")]
        rhythm = [e for e in entries if e["id"].startswith("soft_")]
        self.assertEqual(len(original), 275)
        self.assertEqual(len(rhythm), 525)
        self.assertTrue(all(c["bank"].startswith("soft-") for c in rhythm))
        self.assertNotIn("旁白", {r["who"] for r in entries})
        notes = {r["id"]: r["text"] for r in entries if r["who"] == "父亲的便笺"}
        self.assertEqual(notes, {"gift_03": "「店里就你一个人，嫌静了就放点歌。」",
                                 "gift_05": "「碟自己买——爸」"})
        self.assertEqual(len({r["id"] for r in entries}), len(entries))
        self.assertEqual(len({(r["scope"], r["who"], r["text"]) for r in entries}), len(entries))
        self.assertEqual(sum(r["fmt"] == "flac" for r in original), 16)
        packs = {f.stem: f.read_bytes() for f in folder.glob("*.bin")}
        offsets = dict.fromkeys(packs, 0)
        for row in entries:
            with self.subTest(clip=row["id"]):
                bank = row["bank"]
                self.assertEqual(row["at"], offsets[bank])
                magic = {"flac": b"fLaC", "ogg": b"OggS"}[row["fmt"]]
                self.assertTrue(packs[bank].startswith(magic, row["at"]))
                self.assertTrue(0 < row["gain"] <= 1 and row["ms"] > 0)
                offsets[bank] += row["size"]
        self.assertEqual(offsets, {k: len(data) for k, data in packs.items()})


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

    def track_effects(self):
        # Effects use a sprite offset and a duration. Whole voice clips have no offset.
        self.js("""()=>{
          window.starts=[];
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(...args){
            if(this.buffer?.numberOfChannels===1&&args.length===3){
              starts.push(Object.keys(WC_EFFECTS).find(k=>WC_EFFECTS[k][0]===args[1]));
            }
            return start.apply(this,args);
          };
        }""")

    def test_browser_redirect_and_legacy_export(self):
        page=self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("localStorage.setItem('pcbs2_biz_v17','{}')")
        page.goto(self.url)
        page.locator("#btnApk").wait_for()
        self.assertEqual(page.locator("#btnPlay").count(),0)
        self.assertEqual(page.locator("#saves a").count(),1)
        self.assertEqual(page.evaluate("typeof APP_BUILD"),"undefined")

    def rhythm_run(self, case, route=0):
        source = (ROOT / "tests/rhythm-client.js").read_text()
        return self.js(source, {"caseName": case, "route": route})

    def test_story_exit_resumes_the_page_without_skipping(self):
        self.p.click('#tStart')
        self.p.click('#modeRhythm')
        self.p.wait_for_selector('#plotEvent [data-story-back]')
        self.js("""()=>{document.body.classList.add('no-motion');
            const ov=document.querySelector('#plotEvent');ov.click();ov.click();}""")
        point=self.js("JSON.parse(localStorage.pcbs2_rhythm_v1).r.reading")
        self.p.click('#plotEvent [data-story-back]')
        self.p.click('#mNo')
        self.p.wait_for_selector('#mask',state='hidden')
        self.js('window.__WC_BACK()')
        self.p.click('#mYes')
        self.p.wait_for_selector('#titleScr:not(.hide)')
        self.p.click('#tRhythm')
        self.p.wait_for_selector('#plotEvent')
        self.assertEqual(self.js("JSON.parse(localStorage.pcbs2_rhythm_v1).r.reading"),point)
        self.assertEqual(self.p.locator('#rhHome .rh-ticket').count(),0)
        self.js("""async()=>{for(let n=0;n<70;n++){
          const ov=document.querySelector('#plotEvent');if(!ov)break;
          ov.click();await new Promise(r=>setTimeout(r,25));
        }}""")
        self.p.wait_for_selector('#wxWake',state='detached')
        self.p.click('#chatPop [data-story-back]')
        self.p.click('#mYes')
        self.p.wait_for_selector('#titleScr:not(.hide)')
        self.p.click('#tRhythm')
        self.p.wait_for_selector('#chatPop .chatRow')
        self.assertEqual(self.p.locator('#wxWake,.rh-ticket').count(),0)
        self.assertEqual(self.p.locator('#chatPop .chatRow').count(),1)
        self.assertEqual(self.js("state.cash"),0)

    def test_rhythm_full_collection_and_records(self):
        self.assertEqual(self.rhythm_run("steps"),[42,6])
        self.js("""()=>{
          WCRhythm.back();
          const data=JSON.parse(localStorage.pcbs2_rhythm_v1);
          data.state.journal.completed.mini={id:'mini',day:1,choice:0};
          data.state.journal.completed.seat={id:'seat',day:1,choice:0};
          data.state.story.done.g5=1;
          data.state.story.flags.reopen=1;
          data.state.gramo={own:{},intro:1,phone:1,shop7:1};
          data.state.cash=100000;
          data.r.cursor=42;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(data);
        }""")
        self.p.click('#tRhythm')
        self.p.click('.rh-nav [data-tab=shelf]')
        self.p.click('[data-disc=legend]')
        self.assertIn('680',self.p.locator('#mBody').inner_text())
        self.p.click('#mNo')
        self.p.wait_for_selector('#mask',state='hidden')
        self.assertEqual(self.js('state.cash'),100000)
        self.p.click('[data-disc=seven]')
        self.assertIn('契约',self.p.locator('#mBody').inner_text())
        self.p.click('#mYes')
        self.p.wait_for_selector('#mask',state='hidden')
        self.assertEqual(self.js('state.cash'),98720)
        self.p.click('#rhHome [data-act=figure]')
        def hit(selector):
            self.p.click('#figureView '+selector,timeout=60000)
        def ready():
            self.p.wait_for_function("""()=>{const node=document.querySelector('#figureView .fig-strip [role=status]');
              return node && node.innerText && !node.textContent.includes('正在');}""",timeout=70000)
        for k in ['wangcai','ama']:
            hit('[data-style='+k+']')
            self.assertTrue(self.p.locator('#figureView canvas').is_hidden())
            self.assertTrue(self.p.locator('#figureView [data-duet]').is_hidden())
            hit('[data-buy-figure]')
            hit('[data-pay]')
            hit('[data-keep]')
            ready()
            if k=='wangcai':
                self.assertTrue(self.p.locator('#figureView [data-form=four]').is_hidden())
        self.assertEqual(self.js('state.cash'),19120)
        hit('[data-duet]')
        ready()
        hit('[data-form=four]')
        ready()
        self.p.wait_for_function('state.life.catTogether===true',timeout=50000)
        hit('[data-place]')
        hit('[data-back]')
        self.p.click('.rh-nav [data-tab=book]')
        self.p.click('[data-collection=shorts]')
        self.assertEqual(self.p.locator('#rhHome [data-short]').count(),23)
        self.assertTrue(self.js("state.life.figureForms.ama==='four'&&state.journal.figurine==='ama'"))
        self.p.reload()
        self.wait_ready()
        self.p.click('#tRhythm')
        self.assertEqual(self.js('state.cash'),19120)
        self.assertTrue(self.js('state.life.catTogether&&state.gramo.own.seven&&WCFriends.together(state)'))

        # Old four-legged saves retain the chosen display. Sitting is an
        # additional pose of the same owned figure, with no second charge.
        self.assertTrue(self.js("WCFriends.form(state,'ama')===true"))
        self.p.click('#rhHome .rh-figure')
        ready()
        self.assertEqual(self.p.locator('#figureView [data-form=four]').get_attribute('aria-pressed'), 'true')
        hit('[data-form=rest]')
        ready()
        self.assertEqual(self.p.locator('#figureView [data-form=rest]').get_attribute('aria-pressed'), 'true')
        self.assertEqual(self.p.locator('#figureView [data-form=four]').get_attribute('aria-pressed'), 'false')
        self.assertEqual(self.p.locator('#figureView [data-act=cheer]').inner_text(), '扑光')
        hit('[data-act=cheer]')
        hit('[data-duet]')
        ready()
        self.assertEqual(self.js('state.cash'),19120)
        hit('[data-back]')
        self.p.reload()
        self.wait_ready()
        self.p.click('#tRhythm')
        self.assertTrue(self.js("""()=>state.life.figureForms.ama==='rest' && state.cash===19120
          && WCFriends.path('ama',WCFriends.form(state,'ama'))==='figure-ama-rest'
          && WCFriends.form(state,'wangcai')===false && state.journal.figurine==='ama'"""))
        self.p.click('#rhHome .rh-figure')
        ready()
        hit('[data-form=standing]')
        ready()
        self.assertEqual(self.p.locator('#figureView [data-form=standing]').get_attribute('aria-pressed'), 'true')
        self.assertEqual(self.js('state.cash'),19120)

    def test_rhythm_job_scenes_and_routes(self):
        self.assertEqual(self.rhythm_run("steps"), [42, 6])

    def test_rhythm_new_tunes_on_legacy_save(self):
        self.rhythm_run('steps')
        self.js("""()=>{
          WCRhythm.back();
          if(WCAudio.muted)WCAudio.toggleMute();
          const d=JSON.parse(localStorage.pcbs2_rhythm_v1);
          d.r.cursor=42;
          d.r.best.c1d4_0={score:991000,grade:'S',combo:21};
          d.r.best.c1d4_1_v2={score:835000,grade:'B',combo:36};
          d.r.best.c1d4_2_invite={score:904000,grade:'A',combo:80};
          d.r.best.song_invite_2_v2={score:980000,grade:'S',combo:198};
          d.r.best.song_invite_0={score:1000000,grade:'AP',combo:80};
          d.r.best.song_title_0={score:1000000,grade:'AP',combo:60};
          localStorage.pcbs2_rhythm_v1=JSON.stringify(d);
        }""")
        p=self.p
        p.set_viewport_size({"width":390,"height":844})
        p.click('#tRhythm')
        p.click('.rh-nav [data-tab=tunes]')
        self.assertEqual(p.locator('[data-song]').count(),42)
        self.assertIn('AP',p.locator('[data-song=title]').inner_text())
        self.assertIn('AP',p.locator('[data-song=invite]').inner_text())
        p.click('.rh-badges [data-level="2"]')
        self.assertIn('旧谱 S',p.locator('[data-song=invite]').inner_text())
        p.click('.rh-badges [data-level="0"]')
        self.assertTrue(self.js("""async()=>{
          const images=Array.from(document.querySelectorAll('[data-listen] img'));
          await Promise.all(images.map(im=>{im.loading='eager';return im.decode();}));
          return images.length===42&&images.every(im=>im.naturalWidth>0);
        }"""))
        p.click('[data-rank=新曲]')
        self.assertEqual(p.locator('[data-song]').count(),34)
        p.click('[data-listen=invite]')
        p.click('[data-listen=watch]')
        p.wait_for_function("rhHome.dataset.audition==='watch'&&WCAudio.status.theme==='rhythm'")
        self.assertEqual(p.locator('[data-listen][aria-pressed=true]').count(),1)
        p.click('[data-rank=挑战]')
        self.assertTrue(self.js("!rhHome.dataset.audition&&WCAudio.status.theme==='shop'"))
        self.assertTrue(self.js("""Array.from(document.querySelectorAll('[data-song]')).every(
            el=>WCBeat.songDifficulty[el.dataset.song]==='挑战')"""))
        p.click('[data-listen=orbit]')
        p.click('[data-act=shuffle]')
        self.assertNotEqual(p.locator('.rh-order h2').inner_text(),'失重派对')
        self.assertIn('挑战',p.locator('.rh-ticket .rh-difficulty').inner_text())
        p.click('.rh-ticket [data-tab=tunes]')
        self.assertEqual(p.locator('[data-rank=挑战]').get_attribute('aria-pressed'),'true')
        p.click('.rh-nav [data-tab=book]')
        text=p.locator('[data-repeat=c1d4]').inner_text()
        self.assertIn('旺财 旧曲 S',text)
        self.assertIn('墨桀 旧曲 B',text)
        self.assertIn('某菇 旧谱 A',text)
        p.click('[data-repeat=c1d4]')
        self.assertIn('旧曲 S',p.locator('.rh-ticket').inner_text())
        self.assertEqual(self.js('state.cash'),0)
        self.assertEqual(self.errors,[])

    def test_rhythm_courtyard_and_archived_scenes(self):
        # A pre-01470 clear. The player can catch up from the last entry.
        self.rhythm_run("steps")
        self.js("""()=>{
          WCRhythm.back();
          const d=JSON.parse(localStorage.pcbs2_rhythm_v1),r=d.r;
          r.cursor=42;delete r.story70;
          const missing=new Set(['wrist','lowangle',...WCCourtyard.order]);
          r.read=Object.fromEntries(WCRhythmBook.extras.filter(([,k])=>!missing.has(k)).map(([,k])=>[k,1]));
          d.state.journal.completed.night={choice:1};
          d.state.life.figures={wangcai:true,ama:true};
          d.state.life.catTogether=true;
          d.state.cash=951;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(d);
        }""")
        self.p.click('#tRhythm')
        self.p.click('.rh-nav [data-tab=book]')
        self.assertIn('快了七分钟', self.p.locator('[data-fill]').inner_text())
        self.assertEqual(self.p.locator('[data-replay]').count(),42)
        self.p.click('[data-side=curtain]')
        seen = self.js("""async()=>{
          const pause=ms=>new Promise(r=>setTimeout(r,ms));
          async function read(){
            const scenes=new Set();
            for(let n=0;n<350;n++){
              const box=document.querySelector('#plotEvent');
              if(!box)return [...scenes];
              if(box.style.opacity==='0'){await pause(45);continue;}
              scenes.add(box.dataset.story);
              const who=document.querySelector('#galWho').textContent;
              if(['惠晴','茶水狐'].includes(who))await document.querySelector('#galAv img').decode();
              box.click();await pause(8);
            }
            throw Error('无法结束剧情 '+[...scenes]);
          }
          const arc=await read();
          for(const key of ['c1d5','c1d6']){
            document.querySelector('[data-replay="'+key+'"]').click();await read();
          }
          if(document.querySelector('[data-fill]'))throw Error('手记遗漏');
          document.querySelector('[data-collection=shorts]').click();
          const keys=[...document.querySelectorAll('#rhHome [data-short]')].map(el=>el.dataset.short);
          for(const k of keys){
            document.querySelector('[data-short="'+k+'"]').click();
            const scenes=await read();
            if(scenes.length!==(k.startsWith('from_')?2:1))throw Error('打不开番外 '+k);
          }
          return [arc,keys.length];
        }""")
        self.assertEqual(seen,[['rhythm_shadow_before','rhythm_shadow_after','rhythm_tea_ride',
                                'rhythm_yard','rhythm_curtain'],23])
        self.p.click('.rh-nav [data-tab=shelf]')
        self.assertEqual(self.p.locator('#rhHome [data-photo]').count(),2)
        self.assertEqual(self.js('[state.cash,JSON.parse(localStorage.pcbs2_rhythm_v1).r.cursor]'),[951,42])

    def test_rhythm_shuffle_rounds(self):
        self.rhythm_run('steps')
        self.js("""()=>{
          WCRhythm.back();
          const d=JSON.parse(localStorage.pcbs2_rhythm_v1);
          d.r.cursor=42;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(d);
        }""")
        self.p.click('#tRhythm')
        self.p.click('.rh-nav [data-tab=tunes]')
        result=self.js("""()=>{
          const click=s=>document.querySelector(s).click();
          const draw=()=>{
            click('[data-act=shuffle]');
            const title=document.querySelector('.rh-order h2').textContent;
            click('.rh-ticket [data-tab=tunes]');
            return title;
          };
          const first=[draw()];
          click('[data-rank=挑战]');
          const hard=Array.from(document.querySelectorAll('[data-song] b'),b=>b.textContent);
          const part=hard.map(draw);
          click('[data-rank=全部]');
          for(let i=1;i<42;i++)first.push(draw());
          const second=first.map(draw);
          return [new Set(first).size,new Set(second).size,
                  first[41]!==second[0],hard.length>1&&hard.sort().join()===part.sort().join()];
        }""")
        self.assertEqual(result,[42,42,True,True])
        self.assertEqual(self.errors,[])

    def test_rhythm_rewards_resume_and_business_save(self):
        self.p.set_viewport_size({"width": 390, "height": 844})
        self.js("localStorage.pcbs2_biz_v17=JSON.stringify({day:8,cash:123456})")
        self.assertEqual(self.rhythm_run("payment"), 2400)
        self.p.reload()
        self.wait_ready()
        self.assertGreater(self.rhythm_run("resume"), 2400)
        self.assertEqual(self.js("JSON.parse(localStorage.pcbs2_biz_v17).cash"), 123456)

    def test_rhythm_story_bookmarks_and_legacy_saves(self):
        def reload():
            self.p.reload()
            self.wait_ready()
        self.p.set_viewport_size({"width": 390, "height": 844})
        self.assertGreaterEqual(self.rhythm_run('bookmarks'), 1)
        reload()
        self.assertEqual(self.rhythm_run('reload'), 3)
        reload()
        self.assertIn('robberyCase', self.rhythm_run('chatSave'))
        reload()
        self.assertIn('chat_chenmo_gpu', self.rhythm_run('recover'))
        self.js("""() => {
          document.querySelector('#rhHome [data-tab=orders]').click();
          WCRhythm.back();
          if(WCRhythm.active)throw Error('未返回标题页面');
          const data=JSON.parse(localStorage.pcbs2_rhythm_v1);
          delete data.r.read.reopen;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(data);
        }""")
        reload()
        self.assertIn('reopen', self.rhythm_run('old'))
        self.js("""() => {
          document.querySelector('#rhHome [data-tab=orders]').click();
          WCRhythm.back();
          if(WCRhythm.active)throw Error('未返回标题页面');
          const data=JSON.parse(localStorage.pcbs2_rhythm_v1);
          data.r.cursor=2;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(data);
        }""")
        reload()
        self.assertTrue(self.rhythm_run('returning'))

    def test_first_night_reveals_the_recording_after_the_phone(self):
        self.p.set_viewport_size({"width": 390, "height": 844})
        values = self.js("""async () => {
          hideTitle();
          state.story.flags.robbery = 1;
          if (!playPlotEvent('robberyCase')) throw Error('第一晚没有开始');
          const stage = plotEvent.querySelector('.scene-stage');
          const read = () => {
            const src = galCg.getAttribute('src');
            const art = src === PLOT_CG_PORTRAIT ? 'shop' :
              Object.keys(PLOT_ARTS).find(k => PLOT_ARTS[k] === src);
            return [art, stage.dataset.actor || '', plotEvent.dataset.music];
          };
          const next = () => {
            if (galHint.innerText.includes('全文')) plotEvent.click();
            plotEvent.click();
          };
          const log = [];
          for (let i = 0; i < 10; i++) {
            if (i) next();
            if (i === 2) {
              await galCg.decode();
              if (galView.hidden || !galCg.naturalWidth) throw Error('账本插画不可看');
              galView.click();
              if (!plotEvent.classList.contains('view-art')) throw Error('不能展开账本');
              plotEvent.click();
              if (plotEvent.classList.contains('view-art')) throw Error('不能收起账本');
            }
            if (i === 5 && !reducedMotion() && !stage.querySelector('.scene-dusk'))
              throw Error('缺少从打烊到天亮的过场');
            if (i === 6 && stage.querySelector('.scene-dusk')) throw Error('快进残留上一幕');
            log.push(read());
          }
          for (let i = 8; i >= 0; i--) {
            galPrev.click();
            if (JSON.stringify(log[i]) !== JSON.stringify(read()) || stage.querySelector('.scene-dusk'))
              throw Error('回翻串场 ' + i);
          }
          return log;
        }""")
        self.assertEqual([x[0] for x in values],
                         ['shop', 'shop', 'ledger', 'locked', 'locked', 'broken', 'broken'] + ['robbery'] * 3)
        self.assertEqual([x[1] for x in values], ['', 'wangcai', '', '', '', '', 'wangcai', '', '', ''])
        self.assertEqual([x[2] for x in values], ['story'] * 5 + ['night'] * 5)

    def test_used_gpu_memory_restarts_old_story_without_rebilling(self):
        self.p.set_viewport_size({"width": 390, "height": 844})
        self.rhythm_run("steps")
        self.js("""() => {
          WCRhythm.back();
          const v = JSON.parse(localStorage.pcbs2_rhythm_v1);
          Object.assign(v.r,{cursor:1,pending:null,read:{opening:1,chat_chenmo_d1:1,reopen:1},heard:{c1d1:true},
            reading:{key:'c1d2',phase:'side:mojie2',line:7}});
          v.state.cash=573;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(v);
          tRhythm.click();
        }""")
        self.p.wait_for_selector("#plotEvent[data-story=mojie2]")
        result = self.js("""() => {
          const data=()=>JSON.parse(localStorage.pcbs2_rhythm_v1).r.reading;
          const read=()=>[data().part,data().line,galText.dataset.line];
          const lines=[read()];
          for(let i=1;i<=5;i++){
            if(galHint.innerText.includes('全文'))plotEvent.click();
            plotEvent.click();
            const row=read();
            if(row[1]!==i) throw Error('多余的翻页 '+i);
            if((i===2 || i===3) && galCg.getAttribute('src')!==PLOT_ARTS.list) throw Error('商品图错误');
            if(i===5 && galCg.getAttribute('src')!==PLOT_ARTS.chat) throw Error('卖家聊天错误');
            lines.push(row);
          }
          return [lines[0].slice(0,2),lines.map(x=>x[2]).join('')];
        }""")
        self.assertEqual(result[0], ['usedCard', 0])
        self.assertIn("二手显卡", result[1])
        self.assertIn("1060", result[1])
        self.assertIn("无信号", result[1])
        self.assertNotRegex(result[1], "封套|唱片|口哨")
        self.p.reload()
        self.wait_ready()
        self.p.click("#tRhythm")
        self.p.wait_for_selector("#plotEvent[data-story=mojie2]")
        self.assertEqual(self.js("""() => {
          document.body.classList.add('no-motion');
          const start=JSON.parse(localStorage.pcbs2_rhythm_v1).r.reading.line;
          const art=galCg.getAttribute('src')===PLOT_ARTS.chat;
          for(let i=5;i<10;i++){
            if(galHint.innerText.includes('全文'))plotEvent.click();
            plotEvent.click();
          }
          return [start,art,state.cash,state.jobs.length,state.inv.length,
                  plotEvent.querySelector('.scene-stage').dataset.pose,galText.dataset.line.includes('开箱录像')];
        }"""), [5,True,573,0,0,'shaken',True])

    def test_first_night_resumes_legacy_bookmarks_once(self):
        self.rhythm_run('steps')
        self.js("""() => {
          WCRhythm.back();
          if (WCRhythm.active) throw Error("写入旧档前尚未退出游戏");
          const data = JSON.parse(localStorage.pcbs2_rhythm_v1), r = data.r;
          r.cursor = 0;
          r.read = {opening:1, chat_chenmo_d1:1};
          r.heard.c1d1 = true;
          r.pending = {key:'c1d1', level:0, after:true};
          r.reading = {key:'c1d1', phase:'side:reopen', part:'robbery', line:2};
          r.catchup = {key:'reopen', part:'robbery', line:1};
          r.serial = {key:'c1d1/reopen', part:'robbery', line:3};
          data.state.cash = 1437;
          data.state.journal.total = 1;
          localStorage.pcbs2_rhythm_v1 = JSON.stringify(data);
        }""")
        for _ in range(2):
            self.p.reload()
            self.wait_ready()
            self.p.click('#tRhythm')
            self.p.wait_for_selector('#plotEvent[data-story=robberyCase]')
            result = self.js("""() => {
              const {r, state:s} = JSON.parse(localStorage.pcbs2_rhythm_v1);
              return [[r.reading, r.catchup, r.serial].map(m => [m.part, m.line]),
                      s.cash, s.journal.total, r.cursor, galText.dataset.line.includes('一只手'),
                      galCg.getAttribute('src') === PLOT_ARTS.robbery];
            }""")
            self.assertEqual(result, [[['firstNight', i] for i in (8, 7, 9)], 1437, 1, 0, True, True])

    def test_rhythm_continuous_reading_and_old_first_night(self):
        self.assertEqual(self.rhythm_run("steps"), [42,6])
        for mode in ("lead", "fill", "serial"):
            with self.subTest(mode=mode):
                self.js("""mode=>{
                  if(WCRhythm.active){
                    document.querySelector('#rhHome [data-tab=orders]')?.click();
                    WCRhythm.back();
                  }
                  if(WCRhythm.active)throw Error('未返回标题');
                  const s=JSON.parse(localStorage.pcbs2_rhythm_v1);
                  s.r.cursor=1;s.state.cash=1234;s.state.journal.total=1;
                  s.r.read=mode==='lead'?{opening:1,chat_chenmo_d1:1}:{};
                  if(mode!=='lead')s.r.heard.c1d2=1;
                  localStorage.pcbs2_rhythm_v1=JSON.stringify(s);
                }""",mode)
                self.p.reload()
                self.wait_ready()
                scenes=self.rhythm_run(mode)
                self.assertIn('robberyCase',scenes)
                self.assertIn('reopen',scenes)

    def test_rhythm_story_video_pause_reload_and_skip(self):
        self.rhythm_run('steps')
        self.js("""()=>{
          WCRhythm.back();
          if(WCRhythm.active)throw Error('正在游戏中，旧档不能写入');
          const s=JSON.parse(localStorage.pcbs2_rhythm_v1);
          Object.assign(s.r,{cursor:1,heard:{c1d1:true,c1d2:true},
            pending:{key:'c1d2',level:0,after:true},
            reading:{key:'c1d2',phase:'side:firstshot',part:'capture',line:0}});
          s.state.journal.total=2;s.state.cash=6000;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(s);
        }""")
        self.p.reload()
        self.wait_ready()
        business=self.js("localStorage.pcbs2_biz_v17")
        for again in (False, True):
            self.p.click('#tRhythm')
            self.p.wait_for_function("document.querySelector('#postFilm')?.getAnimations().length>0")
            self.assertEqual(self.js("JSON.parse(localStorage.pcbs2_rhythm_v1).r.reading.part"),'capture')
            if not again:
                self.js("window.dispatchEvent(new Event('pagehide'))")
                self.p.wait_for_timeout(200)
                self.assertTrue(self.js("""()=>{
                  const f=document.querySelector('#postFilm');
                  return f&&f.getAnimations({subtree:true}).every(a=>a.playState==='paused'||a.playState==='finished');
                }"""))
                self.js("window.dispatchEvent(new Event('pageshow'))")
                self.p.wait_for_function("document.querySelector('#postFilm')?.getAnimations()[0]?.playState==='running'")
                self.p.reload()
                self.wait_ready()
        self.p.click('#postSkip')
        self.p.locator('#plotEvent[data-story=lockShop]').wait_for()
        self.assertEqual(self.js("""()=>{
          const s=JSON.parse(localStorage.pcbs2_rhythm_v1);
          return [s.r.reading.part,s.state.journal.total,s.state.cash,s.r.cursor];
        }"""), ['lock',2,6000,1])
        self.assertEqual(business,self.js("localStorage.pcbs2_biz_v17"))

    def test_rhythm_calibration_and_pause_with_held_note(self):
        self.assertTrue(self.rhythm_run('clock'))
        self.assertEqual(self.js((ROOT / "tests/rhythm-clock.js").read_text()), 3600)

    def test_rhythm_gestures_both_controls(self):
        self.p.set_viewport_size({"width": 390, "height": 844})
        self.rhythm_run("steps")
        src = (ROOT / "tests/rhythm-input.js").read_text()
        touch = self.js(src, {})
        self.p.set_viewport_size({"width": 1366, "height": 768})
        keys = self.js(src, {"keyboard": True})
        self.assertEqual(touch, keys)
        self.assertEqual(keys["count"], 16)
        for gesture in ["flick", "lift", "slide", "catch"]:
            self.assertGreater(keys["stats"][gesture], 0)

    def test_rhythm_entire_story_unlocks(self):
        self.p.set_viewport_size({"width": 1366, "height": 768})
        self.assertEqual(self.rhythm_run("journey", 1), [42, 42, 10, 6])
        self.p.reload()
        self.wait_ready()
        self.assertIn("chat_chenmo_d1", self.rhythm_run("complete"))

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

    def test_mid_download_release_reloads_once_before_running_any_game_code(self):
        current=json.loads((ROOT/"wc/assets/resources.json").read_text())
        old=[dict(x) for x in current]
        js=next(x for x in old if x["path"]=="assets/game.js")
        js.update(size=js["size"]-50,sha256="a"*64)
        manifests=[]
        def swap(route):
            manifests.append(route.request.url)
            route.fulfill(json=old if len(manifests)==1 else current)
        self.p.route("**/assets/resources.json*",swap)
        self.js("save();sessionStorage.setItem('beforeSwitch',localStorage.getItem(SAVE))")
        self.p.goto(self.url+"?debug=1",wait_until="domcontentloaded")
        self.wait_ready()
        self.assertEqual(len(manifests),3)
        self.assertTrue(self.js("""()=>location.search==='?debug=1'&&
          sessionStorage.getItem('beforeSwitch')===localStorage.getItem(SAVE)&&
          typeof window.__DBG_FINISH_TUT==='function'"""))

    def test_interrupted_resource_only_retries_missing_file_and_keeps_the_save(self):
        seen=[]
        self.js("""async()=>{
          save();sessionStorage.setItem('beforeOffline',localStorage.getItem(SAVE));
          const cache=await caches.open('wc-verified-v1');
          const k=(await cache.keys()).find(x=>x.url.includes('/opening-print.webp?'));
          await cache.delete(k);
        }""")
        block="**/assets/opening-print.webp*"
        self.p.on("request",lambda r:seen.append(r.url) if "?sha=" in r.url else None)
        self.p.route(block,lambda r:r.abort("internetdisconnected"))
        self.p.reload(wait_until="domcontentloaded")
        self.p.locator('#bootRetry').wait_for()
        self.assertEqual(len(seen),2)
        self.assertEqual(self.js("typeof APP_BUILD"),"undefined")
        self.assertIn("网络",self.p.locator("#bootMessage").inner_text())
        self.p.unroute(block)
        with self.p.expect_navigation(wait_until="domcontentloaded"):
            self.p.locator("#bootRetry").click()
        self.wait_ready()
        self.assertTrue(self.js("sessionStorage.getItem('beforeOffline')===localStorage.getItem(SAVE)"))
        self.assertEqual(len(seen),3)
        self.assertTrue(all("opening-print.webp" in u for u in seen))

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
        self.track_effects()
        self.p.locator("#tStart").click()
        self.p.locator("#modeBusiness").click()
        self.p.locator("#plotEvent").wait_for()
        self.js("""()=>{
          const plot=document.getElementById('plotEvent');
          for(let i=0;i<100;i++)plot.click();
        }""")
        self.p.locator("#chatPop.on").wait_for()
        # A tap during the first 150 ms cancels the notification. Exercise the
        # normal arrival so a fast test runner cannot skip the sound we check.
        self.p.wait_for_function("starts.includes('message')",timeout=4000)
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
        self.p.wait_for_function("WCAudio.status.voice==='order_c1d1_01'",timeout=4000)
        self.p.locator("#spTake").click()
        self.p.wait_for_function("state.activeId && job().status==='taken'")
        self.assertEqual(self.js("autoSaveData().state.activeId"), self.js("state.activeId"))
        self.assertEqual(self.js("state.day"), 1)

        self.p.locator("#storyPop").wait_for(state="detached")
        self.p.locator("#tutGal.on").wait_for(timeout=4000)
        self.assertEqual(self.js("coachStep().k"), "buy:mb")
        self.p.wait_for_function("WCAudio.status.voice==='tut_buy_mb'",timeout=4000)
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
        self.assertEqual(self.js("starts"),["message"])  # No tap, page, order or purchase sounds.

    def begin_first_build(self):
        self.js("""()=>{
          hideTitle();
          state.story.flags.opening=1;
          state.story.seen={chat_chat_chenmo_d1:1,c1d1:true};
          state.tut.onboarded=1;
          state.panel='jobs';
          renderAll();
        }""")
        self.p.wait_for_function("_coachKey==='accept' && !_coachFrozen")
        self.js("tutTargetEl().click()")
        self.assertTrue(self.js("_coachKey==='buy:mb' && tutLocked() && _coachEl===tutBuyEl('mb')"))

    def test_guide_purchase_and_install_transitions(self):
        self.p.set_viewport_size({"width": 320, "height": 568})
        self.begin_first_build()
        # Compare the sticky bar, guide and product before and during confirmation.
        layout = """()=>[mobileBar,tutGal,tutTargetEl().closest('.item')].map(el=>{
          const r=el.getBoundingClientRect();return [r.y,r.height].map(Math.round);
        })"""
        self.p.wait_for_function("!_coachFrozen")
        before=self.js(layout)
        cash=self.js("state.cash")
        self.js("tutTargetEl().click()")
        self.p.locator("#mask.on.guide-confirm").wait_for()
        self.assertEqual(self.js(layout),before)
        self.assertTrue(self.js("tutGal.matches('.resting[inert]') && !tutLocked()"))
        self.js("()=>{mNo.click();mYes.click()}")  # Cancel wins even during the fade.
        self.p.wait_for_function("_coachKey==='buy:mb'")
        self.assertEqual(self.js("state.cash"),cash)
        self.assertEqual(self.js(layout),before)
        self.js("()=>{tutTargetEl().click();mYes.click();mYes.click()}")
        self.p.wait_for_function("!mask.classList.contains('on')")
        self.assertEqual(self.js("_coachKey"),"install:mb")
        self.assertTrue(self.js("""cash=>{
          const el=tutTargetEl(), item=state.inv.find(x=>x.uid===state.tut.buyUid.mb);
          return el.dataset.install===String(item.uid)&&state.cash===cash-item.paid&&
            el===_coachEl&&el.closest('.guide-item')!==null&&tutLocked();
        }""",cash))
        self.assertEqual(self.js(layout)[:2],before[:2])

        # The next row is ready under the close-up, but the guide and voice wait.
        self.js("tutTargetEl().click()")
        self.p.wait_for_function("buildFlash.matches('.on.ready') && state.panel==='shop'")
        self.assertEqual(self.js("bfPart.textContent"),self.js("autoSaveData().build.mb.part.n"))
        self.assertTrue(self.js("""!_coachKey&&tutGal.classList.contains('resting')&&
          getComputedStyle(actionBar).visibility==='hidden'&&
          tutBuyEl('cpu').classList.contains('tut-glow')&&!WCAudio.status.voice"""))
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.assertTrue(self.js("_coachKey==='buy:cpu' && tutLocked() && !_benchDemoOn"))

        # Skipping before the staging timer must also advance exactly once.
        self.js("()=>{tutTargetEl().click();mYes.click()}")
        self.p.wait_for_function("_coachKey==='install:cpu'")
        self.js("()=>{tutTargetEl().click();buildFlash.click()}")
        self.assertTrue(self.js("_coachKey==='paste' && _coachEl===btnPaste && !_benchDemoOn"))
        self.assertFalse(self.p.locator("#caseInfo").is_visible())
        self.js("()=>{btnPaste.click();bfImg.dispatchEvent(new Event('error'))}")
        self.assertTrue(self.js("_coachKey==='buy:cooler' && autoSaveData().build.paste && tutLocked()"))

    def test_guide_resume_during_closeup(self):
        self.p.set_viewport_size({"width": 320, "height": 568})
        self.begin_first_build()
        for cat in ("mb","cpu"):
            self.js("()=>{tutTargetEl().click();mYes.click()}")
            self.p.wait_for_function("cat=>_coachKey==='install:'+cat",arg=cat)
            self.js("tutTargetEl().click()")
            if cat=="mb":
                self.js("buildFlash.click()")
        saved=self.js("autoSaveData()")
        self.assertEqual(saved["build"]["cpu"]["part"]["n"],"Intel Core i5-4590")
        # The retired motion switch must not keep an old client stuck in static mode.
        self.js("localStorage.setItem('pcbs2_motion','0')")
        self.p.reload()
        self.wait_ready()
        self.js("d=>localStorage.setItem(SAVE,JSON.stringify(d))",saved)
        self.p.locator("#tLoad").click()
        self.p.locator("[data-load-auto]").click()
        self.p.locator("#mask.on #mYes").click()
        self.p.wait_for_function("_coachKey==='paste'")
        self.assertEqual(self.js("state.cash"),saved["state"]["cash"])
        self.assertTrue(self.js("""!reducedMotion() && _coachEl===btnPaste && !_benchDemoOn &&
          getComputedStyle(actionBar).visibility==='hidden' &&
          Math.abs(mNav.getBoundingClientRect().top-tutGal.getBoundingClientRect().bottom-8)<1"""))

    def test_portrait_guide_and_receipt(self):
        self.p.set_viewport_size({"width": 390, "height": 844})
        self.p.emulate_media(reduced_motion="reduce")
        self.begin_first_build()
        self.p.locator("#tutVoice").click()
        self.assertEqual(self.p.locator("#tutVoice").get_attribute("aria-pressed"), "false")
        self.p.locator("#tutSkip").click()
        self.p.locator("#mask.on #mNo").click()
        self.p.locator("#tutGal.on").wait_for()
        self.assertFalse(self.js("!!state.tut.guideOff"))
        # Use the actual target at screen coordinates. A visible sticky tab can
        # otherwise swallow the tap even when the guide looks correctly placed.
        targets = self.js("TUT_SCRIPT.map(s=>s.k).slice(1)")
        self.assertEqual(targets[0], "buy:mb")
        self.assertEqual(targets[-2:], ["deliver","close"])
        for key in targets:
            with self.subTest(step=key):
                if key=="buy:cpu":
                    self.p.set_viewport_size({"width": 320, "height": 568})
                self.p.wait_for_function("""key=>{
                  if(!document.querySelector('#tutGal.on')||_coachKey!==key||
                     _coachFrozen||_benchDemoOn||document.querySelector('#mask.on'))return false;
                  const target=tutTargetEl(),r=target?.getBoundingClientRect();
                  if(!r?.height)return false;
                  // The guide is transparent to taps away from its buttons. A
                  // successful hit test alone doesn't guarantee a visible part.
                  if(key!=='deliver'&&key!=='close'){
                    const box=(target.closest('.item')||target).getBoundingClientRect();
                    if(box.top<mobileBar.getBoundingClientRect().bottom||
                       box.bottom>tutGal.getBoundingClientRect().top)return false;
                  }
                  return target.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
                }""",arg=key,timeout=9000)
                if key=="paste":
                    self.p.wait_for_function("document.querySelector('#art2d img').complete")
                    self.assertLess(self.js("btnPaste.getBoundingClientRect().bottom"),
                                    self.js("tutGal.getBoundingClientRect().top"))
                if key=="deliver":
                    cost=self.js("totalCost()")
                    self.assertGreater(cost,0)
                self.p.evaluate_handle("tutTargetEl()").as_element().click(timeout=9000)
                if key.startswith("buy:"):
                    self.p.locator("#mask.buyConfirm.on #mYes").click()
                elif key.startswith("install:") or key=="paste":
                    self.assertTrue(self.js("!_benchDemoOn && _coachKey===coachStep().k"))
                elif key=="deliver":
                    self.p.locator("#mask.on #mYes").wait_for()
                    self.assertIn(f"成本 ¥{cost}", self.p.locator("#mBody").inner_text())
                    self.p.locator("#mYes").click()
                    self.p.locator("#mask.on .receipt").wait_for()
                    self.p.wait_for_function("WCAudio.status.voice==='after_c1d1'",timeout=4000)
                    data=self.js("autoSaveData().state.done.at(-1)")
                    self.assertEqual(data["cost"],cost)
                    self.assertEqual([data["atCost"],data["rewardMoney"],data["budget"],data["income"]],
                                     [True,0,cost,100])
                    self.assertEqual(self.js("state.cash"),8000+data["income"])
                    self.assertEqual(self.p.locator(".receipt-bonus").count(),0)
                    self.assertIn(f"¥{data['income']}",self.p.locator(".receipt-profit").inner_text())
                    self.p.locator("#mask.on #mYes").click()
        self.p.locator("#dayCard").wait_for()
        self.assertIn(f"¥{data['income']}",self.p.locator("#dayNet").inner_text())

    def test_release_notes_wait_for_title_action(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          localStorage.setItem('wc_seen_build','01436');
          sessionStorage.setItem('wczj_updated_to',APP_BUILD);
        }""")
        self.p.reload()
        self.wait_ready()
        self.p.locator("#tLoad").click()
        self.p.locator("#smask.on").wait_for()
        self.p.wait_for_timeout(1700)
        self.assertFalse(self.p.locator("#mask.on").count())
        self.assertIn("已更新",self.p.locator("#runModeBadge").inner_text())
        self.assertFalse(self.js("document.body.innerText.includes('游戏已更新到')"))
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.p.locator("#smask.on").wait_for(state="detached")
        self.p.locator("#runModeBadge").click()
        self.assertIn(self.js("APP_BUILD"), self.p.locator("#mask.on .build-notes").inner_text())
        self.assertFalse(self.p.locator("#mNo").is_visible())
        self.p.locator("#mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.p.locator("#tLoad").click()
        self.p.locator("#smask.on").wait_for()

    def test_title_does_not_run_daily_events_or_credit_twice(self):
        raw=self.js("""()=>{
          Object.assign(state,{day:31,cash:12345,hireN:2,hirePerDay:950,
            rent:{month:0,util:1000,lastDay:1},jobs:[],dayTotal:0});
          state.story.flags={reopen:1,reopenDay:17};
          state.tut.guideOff=true;
          save();
          return localStorage.getItem(SAVE);
        }""")
        self.p.reload()
        self.wait_ready()
        self.p.wait_for_timeout(1450)
        self.assertEqual(self.js("localStorage.getItem(SAVE)"), raw)
        self.assertFalse(self.js("!!document.querySelector('#plotEvent,#storyCurtain.on,#mask.on,#tbMask.on')"))
        self.p.locator("#tLoad").click()
        self.p.locator("[data-load-auto]").click()
        self.p.locator("#mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.assertEqual(self.js("[state.cash,state.todayIn,state.todayOut]"),[12345,0,0])
        self.assertEqual(self.js("""()=>{
          __ARC.onNewDay();__ARC.onNewDay();
          return [state.cash,state.todayIn,state.todayOut,state.rent.lastDay];
        }"""), [13245,1900,1000,31])
        self.assertEqual(self.js("autoSaveData().state.cash"),13245)

    def test_reopened_modal_survives_previous_close(self):
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          modal('第一步','',()=>modal('第二步','保留此页'));
          mNo.textContent='临时文字';
          mYes.click();
        }""")
        self.p.wait_for_timeout(350)
        self.assertEqual(self.p.locator("#mask.on #mTitle").inner_text(), "第二步")
        self.assertEqual(self.p.locator("#mNo").inner_text(), "取消")
        self.js("()=>{mNo.click();openSave();closeSave();openSave()}")
        self.p.wait_for_timeout(350)
        self.assertTrue(self.js("!!document.querySelector('#smask.on:not(.off)')"))

    def test_load_buttons_stay_under_finger_during_open(self):
        self.p.set_viewport_size({"width": 360, "height": 800})
        self.js("()=>{save();tLoad.click()}")
        for selector in ("[data-load-auto]", "#mYes"):
            with self.subTest(selector=selector):
                # Sample the same on-screen point at the start and end of the fade.
                hit = self.js("""sel=>{
                  const button=document.querySelector(sel);
                  const animations=button.closest('.mask').getAnimations({subtree:true});
                  animations.forEach(a=>{a.pause();a.currentTime=0});
                  const r=button.getBoundingClientRect();
                  animations.forEach(a=>a.finish());
                  return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                }""", selector)
                self.assertTrue(hit)
            if selector == "[data-load-auto]":
                self.p.locator(selector).click()
                self.p.locator("#mask.on #mYes").wait_for()

    def test_dialogue_framing_previous_and_long_lines(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          PLOT_EVENTS.check={lines:[
            '墨桀：拿着，先把店开起来。赔了算我的，赚了算你的。',
            '刘警官：监控我调了。','我：好的。','很长的一段旁白。'.repeat(18)]};
          window.ended=0;
          playPlotEvent('check',()=>window.ended++);
          plotEvent.click();
        }""")
        self.assertEqual(self.js("galText.innerText.split('\\n')"),
                         ["拿着，先把店开起来。","赔了算我的，赚了算你的。"])
        self.assertTrue(self.js("galPrev.disabled"))
        self.assertTrue(self.js("""()=>{
          const name=galName.getBoundingClientRect(),text=galText.getBoundingClientRect();
          const box=document.querySelector('#plotEvent .scene-dialog');
          return name.bottom<text.top && text.width>innerWidth*.72 &&
            galVid.clientHeight>innerHeight*.8 && text.bottom<galHint.getBoundingClientRect().top &&
            getComputedStyle(box).backgroundImage.split('data:image/webp').length===9;
        }"""))
        self.js("plotEvent.click()")
        self.p.wait_for_function("galSprite.complete&&galSprite.naturalHeight>0&&galWho.innerText==='刘警官'")
        self.p.locator("#galPrev").click()
        self.assertEqual(self.js("galWho.innerText"),"墨桀")
        self.assertTrue(self.js("galPrev.disabled"))
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("()=>{document.body.classList.add('no-motion');plotEvent.click();plotEvent.click()}")
        self.assertEqual(self.js("galWho.innerText"),"旺财")
        self.assertTrue(self.js("galVid.style.display==='none'&&galSprite.style.display!=='none'"))
        self.js("plotEvent.click()")
        self.assertEqual(self.js("galHint.getAttribute('aria-label')"),"轻触翻页")
        self.assertFalse(self.p.locator("#galName").is_visible())
        self.js("plotEvent.click()")
        self.assertTrue(self.js("galText.scrollTop>0 && !window.ended"))
        self.js("()=>{const o=plotEvent;for(let i=0;i<24;i++)o.click()}")
        self.p.locator("#plotEvent").wait_for(state="detached")
        self.assertEqual(self.js("window.ended"),1)

    def test_refund_portrait_matches_the_line_and_replay(self):
        self.prepare_street(2)
        for won,pose,words in [(True,"shaken","嗯。现在敢把那段开箱录像删了。"),
                               (False,"serious","下回拆包，先把序列号拍清楚。")]:
            self.js("""won=>{
              state.story.flags.gpuWon=won;
              __ARC.ownGpuStory(()=>{});
              for(let i=0;i<PLOT_EVENTS.mojie2.lines.length+2;i++)galHint.click();
            }""",won)
            for _ in range(2):
                self.p.wait_for_function('galSprite.complete&&galSprite.naturalWidth&&galAv.firstChild?.naturalWidth')
                self.assertEqual(self.js("""pose=>[galWho.textContent,galText.textContent.split('\\n').join(''),
                  plotEvent.querySelector('.scene-stage').dataset.pose,galAv.dataset.pose,
                  galSprite.src===SPRITES.wangcai[pose]&&galSprite.src===galAv.firstChild.src,
                  galHint.innerText,galPrev.innerText.trim()]""",pose),
                  ["旺财",words,pose,pose,True,"结束","回看"])
                self.p.locator("#galPrev").click()
                self.assertEqual(self.js("galWho.textContent"),"墨桀")
                self.p.locator("#galHint").click()
            self.js("galHint.click()")
            self.p.locator("#plotEvent").wait_for(state="detached")

    def test_parts_shop_tab_and_fast_navigation(self):
        self.prepare_street(2)
        self.p.set_viewport_size({"width":320,"height":640})
        self.js('state.activeId=null;renderAll()')
        shop=self.p.locator('#mNav [data-view=shop]')
        shop.click()
        self.assertTrue(self.js("""state.panel==='shop'&&!job()&&!!shopList.querySelector('[data-buy]')&&
          document.querySelector('#mNav .on').dataset.view==='shop'"""))
        self.assertTrue(self.js("""()=>{
          const rects=[...mNav.querySelectorAll('button')].filter(b=>b.offsetWidth).map(b=>b.getBoundingClientRect());
          return rects.length===5&&rects.every((r,i)=>r.width>48&&r.top===rects[0].top&&r.right<=innerWidth&&(!i||r.left>=rects[i-1].right));
        }"""))
        self.p.locator('#mNav [data-view=docs]').click()
        self.assertEqual(self.js("state.panel"),"jobs")
        self.js("""()=>{
          const j=buildStoryJob(STORY[3]);j.status='taken';state.jobs=[j];state.activeId=j.id;
          state.benches[j.id]=build=newBuild();
          curCat='cpu';renderAll();
          const tab=v=>mNav.querySelector('[data-view='+v+']').click();
          tab('bench');tab('checks');tab('shop');
        }""")
        self.p.wait_for_timeout(360)
        self.assertTrue(self.js("""mView==='docs'&&document.body.dataset.view==='docs'&&state.panel==='shop'&&
          !document.querySelector('.viewOut')&&document.querySelector('#mNav [aria-current=page]').dataset.view==='shop'&&
          state.activeId==='S3'&&curCat==='cpu'&&!!shopList.offsetWidth"""))
        self.js("mViewSet('bench',true)")
        self.p.locator('.slot[data-k=case] [data-go=shop]').click()
        self.assertEqual(self.js("[curCat,state.panel,document.querySelector('#mNav .on').dataset.view]"),
                         ["case","shop","shop"])
        self.p.locator('#modes [data-panel=inv]').click()
        self.assertEqual(self.js("[state.panel,document.querySelector('#mNav .on').dataset.view]"),["inv","docs"])
        shop.click()
        self.assertTrue(self.js("state.panel==='shop'&&curCat==='case'&&state.activeId==='S3'"))

    def test_recordings_match_story_branches_and_guide(self):
        unmatched = self.js("""()=>{
          // Capture the lines actually assembled for each choice, including temporary scenes.
          const all=new Set();
          function match(scope,who,text){
            const clip=WC_VOICES.find(c=>c.scope===scope&&c.who===who&&c.text===text);
            if(who==='旁白'){
              if(clip)throw new Error('Narration has audio: '+text);
              return;
            }
            if(!clip)throw new Error(JSON.stringify([scope,who,text]));
            all.add(clip.id);
          }
          hideTitle();
          state.tut.guideOff=true;
          window.playPlotEvent=(id,cb,extra=[])=>{
            const ev=PLOT_EVENTS[id];
            for(const row of [...ev.lines,...extra]){
              const found=row.match(/^([^：]{1,5})：(.*)$/);
              const who=found?.[1]||'旁白';
              match('plot:'+(ev.voiceScene||id),who==='我'?'旺财':who,found?found[2]:row);
            }
            return true;
          };
          for(const id of ['opening','robberyCase','policeCaseVisit','chenmoPickup'])playPlotEvent(id);
          function resume(step){
            state.story.flags.arcStep=step;
            if(!__ARC.resume())throw new Error(step);
          }
          resume('case');
          resume('videoIntro');
          for(const difficulty of ['wangcai','mojie','mogu','486']){
            state.diff=difficulty;
            resume('result');
            resume('reopen');
          }
          for(const won of [true,false]){
            state.story.flags.gpuWon=won;
            resume('gpu');
          }
          for(const id of ['chat_chenmo_d1','chat_chenmo_gpu']){
            const chat=CHAT_SCENES[id];
            for(const [side,text] of chat.lines)match('chat:'+id,side==='me'?'旺财':side==='nar'?'旁白':chat.who,text);
          }
          for(const id of ['c1d1','c3d1']){
            const card=storyDef(id);
            for(const text of card.lines)match('order:'+id,card.who,text);
            match('after:'+id,card.who,card.after);
          }
          window.tutPick=()=>({n:'Intel Core i5-4590'});
          for(const step of TUT_SCRIPT)match('guide:'+step.k,'旺财',typeof step.text==='function'?step.text():step.text);
          if(all.size!==90)throw new Error('Missing opening, guide or story recordings');
          // Only the newly dubbed pages have recordings in the following stories.
          // Test both branches, alternate machines and the actual in-game captions.
          function collect(scope,lines,speaker){
            for(const row of lines){
              const found=row.match(/^([^：]{1,5})：(.*)$/);
              const who=speaker||(found?.[1]==='我'?'旺财':found?.[1]);
              const text=found?found[2]:row;
              const clip=WC_VOICES.find(c=>c.scope===scope&&c.who===who&&c.text===text);
              if(clip)all.add(clip.id);
            }
          }
          for(const ep of [...WCPeople.chapters,WCPeople.figureIntro]){
            for(const side of ['before','after']){
              if(!ep[side])continue;
              for(const [choice,mode] of [[0],[1],[0,'care']]){
                const cut=WCPeople.scene(ep,side,choice,mode);
                collect('plot:'+cut.options.voiceScene,cut.lines);
              }
            }
          }
          const quiet=WCScreening.episodes.find(ep=>ep.key==='quiet');
          for(const side of ['before','after']){
            const cut=WCScreening.scene(quiet,side);
            collect('plot:'+cut.options.voiceScene,cut.lines);
          }
          collect('plot:mojie27',PLOT_EVENTS.mojie27.lines);
          const g5=storyDef('g5');
          collect('order:g5',g5.lines,g5.who);
          collect('after:g5',[g5.after],g5.who);
          return WC_VOICES.filter(c=>!all.has(c.id)).map(c=>c.id);
        }""")
        script = json.loads(subprocess.check_output(["node", ROOT / "tools/rhythm-lines.mjs"]))
        active = {r["id"] for r in script if r["voiced"] == r["id"]}
        self.assertFalse(set(unmatched) - active)
        self.assertEqual(len(script), 785)
        self.assertEqual(sum(r["who"] in ("惠晴", "茶水狐") for r in script), 24)
        self.assertEqual(sum(bool(r["voiced"]) for r in script), 205 + len(active))
        # A reused role or an identical sentence in another scene cannot claim a recording.
        actual = self.js("WC_VOICES.filter(c=>c.id.startsWith('soft_')).map(c=>[c.id,c.scope,c.who,c.text])")
        self.assertCountEqual(actual, [[r["id"], r["scope"], r["who"], r["text"]] for r in script
                                       if r["id"] in active])

    def test_rhythm_pack_decodes_with_the_in_game_offsets(self):
        self.js("""async () => {
          const context = new OfflineAudioContext(1, 128, 48000);
          const rows = WC_VOICES.filter(c=>c.id.startsWith('soft_'));
          for (let start=0; start<rows.length; start+=6) {
            await Promise.all(rows.slice(start,start+6).map(async c => {
              const pack = WCAssets.pack('assets/voice/'+c.bank+'.bin');
              if (!pack || c.at+c.size>pack.size) throw Error('语音包不完整 '+c.id);
              const data = await pack.slice(c.at,c.at+c.size).arrayBuffer();
              const wav = await context.decodeAudioData(data);
              if (wav.numberOfChannels!==1 || Math.abs(wav.duration*1000-c.ms)>2)
                throw Error('声道或时长不符 '+c.id+' '+wav.duration);
              let peak=0;
              for (const sample of wav.getChannelData(0)) peak=Math.max(peak,Math.abs(sample)*c.gain);
              if (!(peak>.001 && peak<.96)) throw Error('音量超出范围 '+c.id+' '+peak);
            }));
          }
        }""")

    def test_soft_chat_new_takes_resume_without_replaying_earlier_lines(self):
        self.rhythm_run('steps')
        self.js("""() => {
          WCRhythm.back();
          // The chapter-walk helper silences audio during simulation.
          if(WCAudio.muted)WCAudio.toggleMute();
          const data=JSON.parse(localStorage.pcbs2_rhythm_v1);
          Object.assign(data.r,{cursor:0, read:{opening:1,chat_chenmo_d1:1},
            pending:{key:'c1d1',level:0,after:true},
            reading:{key:'c1d1',phase:'side:reopen',part:'news',line:6}});
          data.r.heard.c1d1=true;
          localStorage.pcbs2_rhythm_v1=JSON.stringify(data);
        }""")
        self.p.reload()
        self.wait_ready()
        self.js("document.body.classList.add('no-motion')")
        self.p.click('#tRhythm')
        self.p.wait_for_selector('#chatPop.on[data-scene=chat_chenmo]')
        self.assertEqual(self.p.locator('#chatPop .chatRow').count(), 6)
        self.assertIsNone(self.js('WCAudio.status.voice'))
        self.js('chatPop.click()')
        self.assertTrue(self.js("wxNarText.textContent.includes('删掉')&&!WCAudio.status.voice"))
        for end in ['08','09','10']:
            self.p.wait_for_timeout(115)
            self.js("chatPop.click()")
            self.p.wait_for_function("id=>WCAudio.status.voice===id",arg='soft_chat_chenmo_'+end,timeout=5000)
        self.assertEqual(self.p.locator('#chatPop .chatRow').count(), 9)
        self.assertEqual(self.js("JSON.parse(localStorage.pcbs2_rhythm_v1).r.reading.line"),10)
        self.js("dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'))")
        self.assertEqual(self.js("[WCAudio.status.voice,WCAudio.status.duck]"),[None,1])

    def test_opening_voice_waits_for_audio_and_replays_previous(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          document.body.classList.add('no-motion');
          window.spoken=[];
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(...args){
            if(this.buffer.numberOfChannels===1 && args.length===1){
              spoken.push({start:args[0],seconds:this.buffer.duration});
            }
            return start.apply(this,args);
          };
        }""")
        self.p.locator("#tStart").click()
        self.p.locator("#modeBusiness").click()
        self.p.locator("#plotEvent.on").wait_for()
        self.assertTrue(self.js("galText.textContent.startsWith('红布')&&!spoken.length&&!WCAudio.status.voice"))
        self.p.locator("#plotEvent .story-auto").click()
        self.p.wait_for_function("WCAudio.status.voice==='plot_opening_02'",timeout=6000)
        self.p.wait_for_function("WCAudio.status.voice==='plot_opening_03'",timeout=5000)
        self.assertTrue(self.js("spoken.length===2 && spoken[1].start>=spoken[0].start+spoken[0].seconds-.02"))
        self.p.locator("#galPrev").click()
        self.p.wait_for_function("WCAudio.status.voice==='plot_opening_02'")
        self.assertFalse(self.js("StoryReader.enabled"))
        self.p.locator("#galPrev").click()
        self.assertEqual(self.js("[WCAudio.status.voice,WCAudio.status.duck]"),[None,1])
        self.js("()=>{for(let i=0;i<7;i++)plotEvent.click()}")
        for speaker,text,key in [
            ("墨桀","我就想问问，你打算吃什么？","plot_opening_08"),
            ("旺财","是啊，吃什么？","plot_opening_08b"),
            ("旺财","……笔借我一下。我给你打个借条。","plot_opening_09")]:
            self.p.wait_for_function("k=>WCAudio.status.voice===k",arg=key,timeout=4000)
            self.assertEqual(self.js("[galWho.textContent,galText.textContent.replaceAll('\\n','')]"),[speaker,text])
            self.js("plotEvent.click()")
        self.assertTrue(self.js("galText.textContent.includes('信纸')&&!WCAudio.status.voice"))
        self.js("plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.voice==='chat_chenmo_d1_01'")
        self.assertEqual(self.js("document.querySelector('.chatRow .cb').textContent"),"开门了没，旺老板")
        self.js("chatPop.click()")
        self.assertTrue(self.js("wxNarText.textContent.includes('视频')&&!WCAudio.status.voice"))
        self.assertEqual(self.js("WCAudio.status.duck"),1)
        self.p.wait_for_timeout(120)  # Chat ignores accidental second taps within 90 ms.
        self.js("chatPop.click()")
        self.p.wait_for_function("WCAudio.status.voice==='chat_chenmo_d1_03'",timeout=3000)
        self.js("dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'))")
        self.assertEqual(self.js("[WCAudio.status.voice,WCAudio.status.duck]"),[None,1])

    def test_voice_reveal_cancel_and_missing_recordings(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.p.locator("#tSet").click()
        self.p.locator("#setOk").click()
        self.p.locator("#setSheet").wait_for(state="detached")
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          const decode=AudioContext.prototype.decodeAudioData;
          const first=WC_VOICES.find(r=>r.id==='plot_opening_02');
          window.pendingDecodes=0;
          AudioContext.prototype.decodeAudioData=function(bytes){
            if(bytes.byteLength===first.size){
              pendingDecodes++;
              return new Promise(resolve=>{window.releaseFirst=()=>resolve(decode.call(this,bytes))});
            }
            return decode.call(this,bytes);
          };
          playPlotEvent('opening');
          plotEvent.click();plotEvent.click(); // Reveal and advance the first silent page.
        }""")
        self.p.wait_for_function("window.pendingDecodes===1")
        self.js("plotEvent.click()")  # Complete the typewriter, don't restart the recording.
        self.assertEqual(self.js("pendingDecodes"),1)
        self.js("plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.voice==='plot_opening_03'")
        self.js("releaseFirst();coachRefresh()")
        self.p.wait_for_timeout(280)
        self.assertEqual(self.js("WCAudio.status.voice"),"plot_opening_03")
        self.js("WCAudio.setVolume('voice',0)")
        self.assertEqual(self.js("[WCAudio.status.voice,WCAudio.status.duck]"),[None,1])
        self.js("""()=>{
          WCAudio.setVolume('voice',1);
          document.body.classList.add('no-motion');
          const lines=PLOT_EVENTS.opening.lines;
          window.unmatched=WCAudio.speak('plot:opening','墨桀','换了一句新台词。');
          window.wrongName=WCAudio.speak('plot:opening','旺财',lines[1].split('：')[1]);
          WCAssets.pack=()=>undefined;
          galPrev.click();galPrev.click();
        }""")
        self.assertTrue(self.js("!unmatched&&!wrongName&&!WCAudio.status.voice"))
        self.p.locator("#plotEvent .story-auto").click()
        self.p.wait_for_function("galWho.textContent==='墨桀'",timeout=7000)
        self.assertTrue(self.js("!WCAudio.status.voice && StoryReader.enabled"))

    def test_gramophone_only_voices_dad_and_keeps_the_signature(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          document.body.classList.add('no-motion');
          state.diff='486';
          __ARC.playReopen(()=>{window.received=true;});
          for(let i=0;i<9&&!document.querySelector('.is-gramo');i++)plotEvent.click();
        }""")
        self.p.locator("#plotEvent.on .is-gramo").wait_for()
        self.assertTrue(self.js("galText.textContent.includes('铜喇叭')&&!WCAudio.status.voice"))
        self.js("plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.voice==='gift_03'",timeout=3000)
        self.assertEqual(self.js("galText.textContent.replaceAll('\\n','')"),"「店里就你一个人，嫌静了就放点歌。」")
        self.assertFalse(self.p.locator("#galName").is_visible())
        self.assertFalse(self.p.locator("#galSprite").is_visible())
        self.js("plotEvent.click()")
        self.assertTrue(self.js("galText.textContent.includes('背面')&&!WCAudio.status.voice&&WCAudio.status.duck===1"))
        self.js("galPrev.click()")
        self.p.wait_for_function("WCAudio.status.voice==='gift_03'",timeout=3000)
        self.js("plotEvent.click();plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.voice==='gift_05'",timeout=3000)
        self.assertEqual(self.js("[galWho.textContent,galText.textContent]"),["","「碟自己买——爸」"])
        self.assertTrue(self.js("galCg.src===WCAssets.url('assets/gramo.webp')&&!state.gramo.intro"))
        self.p.locator("#plotEvent .story-auto").click()
        self.p.wait_for_function("window.received&&state.gramo.intro",timeout=4000)
        self.assertIsNone(self.js("WCAudio.status.voice"))

    def test_voice_fallback_when_web_audio_is_unavailable(self):
        self.p.locator("#tSet").click()
        self.js("""()=>{
          WCAudio.setVolume('music',0);
          WCAudio.setVolume('sfx',0);
          WCAudio.setVolume('voice',.6);
          AudioContext.prototype.decodeAudioData=async()=>{throw Error('decoder unavailable')};
          const c=WC_VOICES.find(x=>x.id==='plot_opening_08b');
          window.fallback=WCAudio.speak(c.scope,c.who,c.text);
        }""")
        self.assertTrue(self.js("fallback.done"))
        self.js("""()=>{
          const play=HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play=function(){window.direct=this;return play.call(this)};
          Object.defineProperty(AudioContext.prototype,'state',{get(){return 'suspended'}});
          window.sample=WC_VOICES.filter(c=>c.fmt==='flac').sort((a,b)=>a.ms-b.ms)[0];
          window.flac=WCAudio.speak(sample.scope,sample.who,sample.text);
        }""")
        self.p.wait_for_function("WCAudio.status.voice===sample.id", timeout=5000)
        self.assertAlmostEqual(self.js("direct.volume"), self.js("sample.gain*.6"))
        self.assertTrue(self.js("flac.done"))
        self.assertTrue(self.js("!direct.getAttribute('src') && WCAudio.status.duck===1"))
        self.assertFalse(self.js("""()=>{
          HTMLMediaElement.prototype.play=()=>Promise.reject(Error('playback blocked'));
          return WCAudio.speak(sample.scope,sample.who,sample.text).done;
        }"""))
        self.assertIsNone(self.js("WCAudio.status.voice"))

    def test_auto_read_pauses_and_finishes_long_lines(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.js(r"""()=>{
          hideTitle();state.tut.guideOff=true;
          document.body.classList.add('no-motion');
          window.ended=0;
          playTempPlot(['先停一下。','第二句。','第一行\n第二行\n第三行\n第四行\n第五行'],()=>ended++);
        }""")
        auto=self.p.get_by_role("button",name="自动阅读")
        self.assertEqual(auto.get_attribute("aria-pressed"),"false")
        auto.click()
        self.assertEqual(self.js("galHint.getAttribute('aria-label')"),"轻触暂停")
        self.js("plotEvent.click()")
        self.assertEqual(auto.get_attribute("aria-pressed"),"false")
        self.p.wait_for_timeout(1600)
        self.assertEqual(self.js("galText.textContent"),"先停一下。")
        auto.click()
        self.p.wait_for_function("galText.textContent==='第二句。'",timeout=4000)
        self.p.locator("#galPrev").click()
        self.assertEqual(self.js("[StoryReader.enabled,galText.textContent]"),[False,"先停一下。"])
        auto.click()
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.assertFalse(self.js("StoryReader.enabled"))
        auto.click()
        self.js("()=>{dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'))}")
        self.assertEqual(auto.get_attribute("aria-pressed"),"false")
        self.js("plotEvent.click();plotEvent.click()")
        self.assertEqual(self.js("galHint.getAttribute('aria-label')"),"轻触翻页")
        auto.click()
        self.p.wait_for_function("galText.scrollTop>0 && !ended",timeout=5000)
        self.p.wait_for_function("ended===1",timeout=5000)
        self.assertFalse(self.js("StoryReader.enabled"))

    def test_auto_read_chains_to_chat_and_stops_at_welcome(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          document.body.classList.add('no-motion');
          PLOT_EVENTS.opening.lines=['开张了！'];
          CHAT_SCENES.chat_chenmo_d1.lines=[['them','开门了吗？'],['nar','收到一段视频。'],['me','进来吧。']];
        }""")
        self.p.locator("#tStart").click()
        self.p.locator("#modeBusiness").click()
        self.p.locator("#plotEvent.on .story-auto").click()
        self.p.locator("#chatPop.on .story-auto[aria-pressed=true]").wait_for(timeout=5000)
        self.assertTrue(self.js("""()=>{
          const el=document.querySelector('#chatPop .story-auto'),label=el.querySelector('span');
          const button=el.getBoundingClientRect();
          const title=document.querySelector('.wxTitle').getBoundingClientRect();
          return title.right<button.left && button.right<=innerWidth &&
            label.scrollWidth<=label.clientWidth+1 && label.getBoundingClientRect().right<button.right &&
            getComputedStyle(label).color===getComputedStyle(el).color;
        }"""))
        self.p.locator("#wxNar.show").wait_for(timeout=4000)
        self.assertEqual(self.js("wxNarText.textContent"),"收到一段视频。")
        self.p.locator("#mask.on #mYes").wait_for(timeout=6500)
        self.assertTrue(self.js("!StoryReader.enabled&&!state.activeId&&!document.querySelector('.story-auto')"))

    def test_auto_read_stops_at_difficulty_and_offer(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          document.body.classList.add('no-motion');
          const d=JSON.parse(JSON.stringify({state,build}));
          d.state.day=4;
          d.state.story.flags={arcStep:'case',robbery:1,policeVisit:1,reopenDay:17,opening:1};
          restoreSave(d);
        }""")
        self.p.locator("#plotEvent.on").wait_for()
        self.js("()=>{for(let j=0;j<8;j++)plotEvent.click()}")
        self.assertEqual(self.js("galText.textContent"),"那……店还开吗？")
        self.p.locator("#plotEvent .story-auto").click()
        self.p.locator("#diffPick.on").wait_for(timeout=5000)
        self.assertEqual(self.js("[StoryReader.enabled,state.story.flags.arcStep]"),[False,"choice"])
        self.p.locator('[data-d=mogu]').click()
        self.p.locator('#plotEvent.on .story-auto[aria-pressed=false]').wait_for()
        self.js("""()=>{
          CHAT_SCENES.chat_chenmo_gpu.lines=[['them','到了。']];
          window.finishPlot=()=>{const el=plotEvent;for(let n=0;n<50;n++)el.click()};
        }""")
        for step in ("reopen","gpu"):
            self.js("finishPlot()")
            self.p.wait_for_function("s=>state.story.flags.arcStep===s && document.querySelector('#plotEvent.on')",arg=step)
        self.js("finishPlot()")
        self.p.locator("#chatPop.on .story-auto").click()
        self.p.locator("#storyPop.on #spTake").wait_for(timeout=5000)
        self.assertEqual(self.js("[StoryReader.enabled,state.day,!!state.activeId,state.jobs.length]"),
                         [False,17,False,1])

    def test_486_choice_and_notebook_portrait(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          d.state.day=4;
          d.state.story.flags={arcStep:'choice',robbery:1,policeVisit:1,reopenDay:17,opening:1};
          restoreSave(d);
        }""")
        last=self.p.locator("#diffPick.on .dp-item").last
        self.assertEqual(last.locator(".dp-tag").inner_text(),"486难度")
        last.click()
        self.p.locator("#plotEvent.on").wait_for()
        self.assertEqual(self.js("""()=>{
          const s=autoSaveData().state;
          return [s.diff,s.rent.month,s.rent.util,s.rent.tax,s.debt2.principal,s.debt2.periods];
        }"""),["486",15000,1000,2000,30000,12])
        self.js("""()=>{
          window.nextLine=()=>{
            if(galHint.getAttribute('aria-label')==='轻触显示全文')plotEvent.click();
            plotEvent.click();
            if(galHint.getAttribute('aria-label')==='轻触显示全文')plotEvent.click();
          };
          nextLine();nextLine();nextLine();
        }""")
        for width,height in [(360,800),(320,568)]:
            self.p.set_viewport_size({"width":width,"height":height})
            self.p.wait_for_function("galSprite.complete && galSprite.naturalWidth>0")
            self.assertIn("监控里", self.p.locator("#galText").inner_text())
            self.assertEqual(self.p.locator("#plotEvent .wc-notes").count(),1)
            # A video used to replace the poster with a different pose after decoding.
            self.assertTrue(self.js("""galSprite.getAttribute('src')===SPRITES.wangcai.serious &&
              galVid.style.display==='none' && !PORTRAIT_VIDS.wangcai_serious"""))
            self.p.wait_for_function("""()=>{
              const r=galSprite.getBoundingClientRect();
              return r.width>0 && r.left>=0 && r.top+r.height*546/760<galName.getBoundingClientRect().top;
            }""")
            self.js("nextLine()")
            self.assertEqual(self.js("galWho.innerText"),"刘警官")
            self.assertEqual(self.p.locator("#plotEvent .wc-notes").count(),0)
            self.js("galPrev.click()")

    def test_guide_keeps_clipboard_between_video_poses(self):
        self.js("tutMountPose({k:'buy:mb'})")
        for step in ("checks","deliver"):
            self.js("k=>tutMountPose({k})",step)
            self.assertTrue(self.js("""!_tutVid && tutVid.dataset.pose==='serious' &&
              tutVid.style.backgroundImage.includes(SPRITES.wangcai.serious)"""))
        self.js("tutMountPose({k:'close'})")
        self.assertTrue(self.js("!!_tutVid && tutVid.dataset.pose==='default'"))

    def test_portrait_recovers_current_speaker_after_context_loss(self):
        self.p.set_viewport_size({"width": 360, "height": 800})
        can_lose = self.js("""()=>{
          hideTitle();state.tut.guideOff=true;playPlotEvent('mojie6');
          const gl=galVid.getContext('webgl');
          window.losePortrait=gl?.getExtension('WEBGL_lose_context');
          return !!window.losePortrait;
        }""")
        if not can_lose:
            self.skipTest("This Chromium build cannot simulate WebGL context loss")
        self.p.wait_for_function("!galVid.style.background && !PORTRAIT_VIDS.mojie_default.paused")
        self.js("losePortrait.loseContext()")
        self.p.wait_for_function("""galVid.style.background.includes(SPRITES.mojie.default)
          && PORTRAIT_VIDS.mojie_default.paused""")
        # Continue while the GPU is unavailable. Only the new speaker may resume.
        self.js("""()=>{
          for(let i=0;i<2 && galWho.innerText==='墨桀';i++)plotEvent.click();
        }""")
        self.assertEqual(self.js("galWho.innerText"), "旺财")
        self.assertTrue(self.js("galVid.style.background.includes(SPRITES.wangcai.work)"))
        self.js("losePortrait.restoreContext()")
        self.p.wait_for_function("""!galVid.style.background && PORTRAIT_VIDS.wangcai_work
          && !PORTRAIT_VIDS.wangcai_work.paused""")
        self.assertTrue(self.js("PORTRAIT_VIDS.mojie_default.paused"))

    def test_story_preview_matches_orders_after_reopening(self):
        self.p.set_viewport_size({"width": 320, "height": 568})
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          state.day=17;
          state.story.flags={robbery:1,reopen:1,reopenDay:17,policeDone:1};
          const upgrade=buildStoryJob(storyDef('c3d1'));
          Object.assign(upgrade,{id:'CG1',bornDay:17});
          state.story.seen={c3d1:true};
          state.jobs=[upgrade];state.activeId=null;
        }""")
        self.assertEqual(self.js("storyToday().who"),"陈默")
        self.assertNotIn("教务处主任",self.js("jobsHTML()"))
        self.js("""()=>{
          state.day=18;
          const next=buildStoryJob(storyDef('c1d3'));
          next.bornDay=18;state.jobs.push(next);
          openSave();maybeStoryPopup();
        }""")
        self.assertEqual(self.js("storyToday().who"),"周芹")
        self.assertFalse(self.js("!!document.querySelector('#storyPop')"))
        self.js("closeSave()")
        self.p.locator("#storyPop.on .sp-who").wait_for(timeout=4100)
        self.assertEqual(self.p.locator("#storyPop .sp-who").inner_text(),"周芹")
        self.assertTrue(self.js("""()=>{
          const card=document.querySelector('#storyPop .sp-card');
          const msg=card.querySelector('.sp-message');
          const face=document.querySelector('#storyPop .sp-guest img');
          return face && face.getBoundingClientRect().top<card.getBoundingClientRect().top &&
            msg.scrollWidth<=msg.clientWidth+1 && msg.scrollHeight<=msg.clientHeight+1 &&
            spTake.getBoundingClientRect().bottom<=innerHeight;
        }"""))
        self.p.locator("#spLater").click()
        self.p.locator("#storyPop").wait_for(state="detached")
        self.assertTrue(self.js("!unseenStoryJob()"))

    def test_resume_chapter_without_repeating_inventory_or_loss(self):
        # 01436 saved policeDone before the player had picked a difficulty.
        self.js("""()=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          Object.assign(d.state,{day:4,jobs:[],dayTotal:0});
          d.state.story.flags={
            robbery:1,policeDay:1,policeVisit:1,policeDone:1,reopenDay:17,
            stolenInv:JSON.stringify(d.state.inv)
          };
          d.state.inv=[];
          restoreSave(d);
        }""")
        self.p.locator("#diffPick.on").wait_for(timeout=3000)
        self.assertEqual(self.js("autoSaveData().state.story.flags.arcStep"),"choice")
        self.js("""()=>{
          const btn=document.querySelector('[data-d="wangcai"]');
          btn.click();btn.click();
        }""")
        self.p.locator("#plotEvent.on").wait_for()
        n=self.js("state.inv.length")
        self.assertGreater(n,0)
        self.assertEqual(self.js("autoSaveData().state.story.flags.arcStep"),"result")
        self.p.reload()
        self.wait_ready()
        self.assertFalse(self.js("!!document.querySelector('#plotEvent,#diffPick,#storyCurtain.on')"))
        self.js("restoreSave(autoSaveData())")
        self.p.wait_for_function("state.story.flags.arcStep==='result' && document.querySelector('#plotEvent.on')")
        self.assertEqual(self.js("state.inv.length"),n)
        self.assertEqual(self.js("new Set(state.inv.map(x=>x.uid)).size"),n)
        self.js("""()=>{
          const el=document.getElementById('plotEvent');
          for(let i=0;i<100;i++)el.click();
        }""")
        self.p.wait_for_function("state.story.flags.arcStep==='reopen' && document.querySelector('#plotEvent.on')")
        self.js("""()=>{
          const el=document.getElementById('plotEvent');
          Math.random=()=>0.95;
          for(let i=0;i<100;i++)el.click();
        }""")
        self.p.wait_for_function("state.story.flags.arcStep==='gpu' && document.querySelector('#plotEvent.on')")
        self.assertEqual(self.js("[state.cash,state.todayOut,state.story.flags.gpuWon]"),[7380,620,False])
        self.p.reload()
        self.wait_ready()
        self.js("restoreSave(autoSaveData())")
        self.p.locator("#plotEvent.on").wait_for()
        self.assertEqual(self.js("[state.cash,state.todayOut]"),[7380,620])
        self.js("""()=>{
          const el=document.getElementById('plotEvent');
          for(let i=0;i<100;i++)el.click();
        }""")
        self.p.locator("#chatPop.on").wait_for()
        self.js("""async()=>{
          const chat=document.getElementById('chatPop');
          for(let i=0;i<48&&chat.classList.contains('on');i++){
            chat.click();
            await new Promise(resolve=>setTimeout(resolve,110));
          }
        }""")
        self.p.locator("#storyPop.on").wait_for()
        self.assertEqual(self.js("state.jobs.map(j=>j.id)"),["CG1"])
        self.assertTrue(self.js("!!document.querySelector('#storyCurtain.on')"))
        self.p.locator("#spTake").click()
        self.p.locator("#storyPop").wait_for(state="detached")
        self.assertEqual(self.js("""[
          state.day,state.activeId,state.cash,state.jobs.filter(j=>j.storyId==='c3d1').length,
          !!document.querySelector('#storyCurtain.on,#plotEvent,#chatPop'),__ARC.resume()
        ]"""),[17,"CG1",7380,1,False,False])

    def test_debug_skip_and_normal_skip(self):
        self.p.set_viewport_size({"width":360,"height":800})
        start="""()=>{
          newGame(true);
          hideTitle();
          state.story.flags.opening=1;
          state.story.seen={chat_chat_chenmo_d1:1,c1d1:true};
          state.tut.onboarded=1;
          acceptJob(state.jobs[0].id);
        }"""
        self.js(start)
        self.p.locator("#tutGal.on").wait_for()
        self.assertEqual(self.p.locator("#dbgFinishTut").count(),0)
        self.p.locator("#tutSkip").click()
        self.p.locator("#mask.on #mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.p.locator("#btnClose").click()
        self.p.locator("#mask.on").wait_for()
        self.assertEqual(self.js("[state.day,state.tut.guideOff,job().storyId,!!document.querySelector('#dayOverlay')]"),
                         [1,True,"c1d1",False])
        # The developer button must work even when the tutorial captures touches.
        self.p.goto(self.url+"?debug=1")
        self.wait_ready()
        self.js(start)
        self.p.locator("#tutGal.on").wait_for()
        self.p.locator("#dbgFinishTut").click()
        self.p.locator("#plotEvent.on").wait_for()
        self.assertEqual(self.js("""[
          state.day,state.story.flags.arcStep,state.story.done.c1d1,!!state.customers['陈默'].machine.cpu,
          state.jobs.length,state.cash,!!document.querySelector('#tutGal.on')
        ]"""),[2,"robbery",True,True,0,8000,False])
        self.p.locator("#dbgFinishTut").wait_for(state="hidden")

    def test_chenmo_upgrade_pickup_and_first_free_day(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.p.emulate_media(reduced_motion="reduce")
        self.js("""()=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          Object.assign(d.state,{day:17,jobs:[],dayTotal:0});
          d.state.story.flags={opening:1,robbery:1,reopen:1,reopenDay:17,arcStep:'offer'};
          d.state.tut.guideOff=true;
          restoreSave(d);
        }""")
        self.p.locator("#spLater").click()
        self.p.locator("#storyPop").wait_for(state="detached")
        self.assertEqual(self.js("state.jobs.map(j=>j.id)"),["CG1"])
        self.p.locator("#btnClose").click()
        self.p.locator("#mask.on #mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.js("deliver()")
        self.assertEqual(self.js("[state.day,job().id,!!build.gpu1,!!state.story.done.c3d1]"),
                         [17,"CG1",False,False])
        # Even an empty shop after a total loss must be able to finish this order.
        self.js("state.cash=state.dayStartCash=0;state.inv=[];renderAll()")
        self.p.locator('[data-cards="shop"]').click()
        self.assertTrue(self.js("""()=>{
          const rows=[...document.querySelectorAll('[data-buy]')];
          return rows.length>0 && rows.every(b=>upgradeOptions().fits(G.find(x=>x.n===b.dataset.buy)));
        }"""))
        self.p.locator("#toggleGpuFit").click()
        self.assertTrue(self.js("filt.allGpu"))
        self.p.locator("#toggleGpuFit").click()
        buy=self.p.locator('[data-buy][data-kind="used"]').first
        buy.click()
        self.assertIn("预付款",self.p.locator("#mBody").inner_text())
        self.p.locator("#mNo").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.assertEqual(self.js("[state.inv.length,state.todayIn,state.cash]"),[0,0,0])
        buy.click()
        self.p.locator("#mask.on #mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        price=self.js("state.inv[0].paid")
        self.assertGreater(price,0)
        self.assertEqual(self.js("[state.cash,state.todayIn,state.todayOut,!!build.gpu1,job().gpuAdvance]"),
                         [0,price,price,False,price])
        self.p.locator(".gpu-picked [data-install]").click()
        self.p.locator("#swapCard").wait_for()
        self.assertEqual(self.js("build.gpu1.paid"),price)
        self.p.reload()
        self.wait_ready()
        self.js("restoreSave(autoSaveData())")
        self.assertEqual(self.js("job().gpuAdvance"),price)
        self.assertEqual(self.js("[job().atCost,jobLabor(job())]"),[True,50])
        expected=price+50
        self.js("deliver()")
        self.p.locator("#mask.receipt-open.on").wait_for()
        self.p.wait_for_function("WCAudio.status.voice==='after_c3d1'",timeout=4000)
        paid=self.js("state.cash")
        self.assertAlmostEqual(paid,expected-price)
        self.assertAlmostEqual(self.js("state.todayIn"),expected)
        self.assertEqual(self.js("[state.day,state.jobs.length,autoSaveData().state.story.flags.arcStep]"),
                         [17,0,"pickup"])
        # Quit on the receipt, then again on closing. Neither path should pay twice.
        for step,selector in [("pickup","#plotEvent.on"),("closing","#dayOverlay.after-pickup")]:
            self.p.reload()
            self.wait_ready()
            self.js("restoreSave(autoSaveData())")
            self.p.locator(selector).wait_for()
            self.assertEqual(self.js("[state.story.flags.arcStep,state.day,state.jobs.length,state.cash]"),
                             [step,17,0,paid])
            if step=="pickup":
                self.js("""()=>{
                  const plot=document.getElementById('plotEvent');
                  for(let i=0;i<100;i++)plot.click();
                }""")
                self.p.wait_for_function("state.story.flags.arcStep==='videoIntro'&&document.querySelector('#plotEvent.on')")
                self.js("()=>{const plot=plotEvent;for(let i=0;i<20;i++)plot.click()}")
                self.p.locator("#pcDesk.film-guide.on #pdClose").click()
                self.p.locator("#plotEvent.on").wait_for()
                self.assertTrue(self.js("galText.textContent.includes('锁好')&&galCg.src===PLOT_ARTS.locked"))
                self.js("plotEvent.click()")
                self.p.locator("#dayOverlay.after-pickup").wait_for()
                self.assertTrue(self.js("!state.fans&&!state.story.flags.lastVideoDay&&state.story.flags.videoGuideSeen===1"))
        self.p.locator("#dayGo").click()
        self.p.wait_for_function("state.day===18")
        self.assertEqual(self.js("""[
          state.cash,!!state.story.flags.arcStep,state.jobs.some(j=>!j.story),
          state.jobs.some(j=>j.storyId==='c1d3'),state.jobs.some(isChenmoUpgrade)
        ]"""),[paid,False,True,True,False])

    def test_legacy_reopening_holds_early_orders_and_benches(self):
        self.js("""()=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          const st=d.state;
          st.story.flags={reopenDay:17,robbery:1,reopen:1,opening:1};
          st.story.seen={c3d1:true};
          st.story.done.c1d1=true;
          st.tut.guideOff=true;
          const old={id:'J17-2',status:'taken',bornDay:17,dueDay:17,client:'老客',
            name:'办公机',cat:'办公机',sw:'办公',extra:[],partBudget:1500,target:{ts:0,cs:10,ram:8}};
          const up=Object.assign(buildStoryJob(storyDef('c3d1')),{id:'CG1',bornDay:17});
          Object.assign(st,{day:17,jobs:[old,up],activeId:old.id,dayTotal:2});
          d.build=chenmoStarterPC();
          restoreSave(d);
        }""")
        self.assertEqual(self.js("""[
          state.jobs.map(j=>j.id),state.dayTotal,state.activeId,state.afterChenmo.activeId,
          !!state.benches['J17-2'].cpu
        ]"""),[["CG1"],1,"CG1","J17-2",True])
        self.js("""()=>{
          const d=autoSaveData();
          d.state.story.done.c3d1=true;
          d.state.jobs=[];
          d.state.story.flags.arcStep='closing';
          restoreSave(d);
        }""")
        self.p.locator("#dayGo").click()
        self.p.wait_for_function("state.day===18")
        self.assertEqual(self.js("""[
          state.activeId,job().status,job().dueDay,job().bornDay,!!build.cpu,
          state.jobs.filter(j=>j.id==='J17-2').length,!!state.afterChenmo
        ]"""),["J17-2","taken",18,18,True,1,False])

    def test_resume_welcome_and_flower_frame(self):
        self.p.set_viewport_size({"width":320, "height":568})
        # Simulate an Android process restart after the chat and before acceptance.
        self.js("""()=>{
          state.story.flags={opening:true,introPending:1};
          state.story.seen={plot_opening:1,chat_chat_chenmo_d1:1};
          save();
          restoreSave(autoSaveData());
        }""")
        self.p.locator("#mask.welcome-open.on").wait_for(timeout=3000)
        self.assertFalse(self.js("!!document.querySelector('#plotEvent,#chatPop,#storyPop,#storyCurtain.on')"))
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.assertEqual(self.js("state.tut.onboarded"),1)
        self.p.locator("#spTake").wait_for()
        self.assertTrue(self.js("""()=>{
          const el=document.querySelector('#storyPop .sp-card');
          return getComputedStyle(el).backgroundImage.split('data:image/webp').length===9 &&
            el.clientHeight>=el.scrollHeight-1 && spTake.getBoundingClientRect().bottom<innerHeight;
        }"""))
        self.p.locator("#spTake").click()
        self.p.locator("#tutGal.on").wait_for(timeout=4500)
        self.assertFalse(self.js("!!autoSaveData().state.story.flags.introPending"))
        self.assertTrue(self.js("""()=>{
          const g=document.querySelector('#tutGal .guide-card');
          return getComputedStyle(g).backgroundImage.split('data:image/webp').length===9 &&
              g.getBoundingClientRect().top>tutTargetEl().getBoundingClientRect().bottom;
        }"""))
        self.p.locator("#tutSkip").click()
        self.p.locator("#mask.on #mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.assertTrue(self.js("state.tut.guideOff&&!tutLocked()&&!document.querySelector('#tutGal.on,.guide-item')"))
        # The guide's old filter must not survive in free play.
        self.assertFalse(self.js("!!filt.q"))

    def test_repayment_dialogue_survives_close_and_reload(self):
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;state.day=19;
          state.story.flags={opening:1,reopen:1,reopenDay:17,robbery:1,policeDone:1};
          state.jobs=[];state.cash=16300;state.todayOut=0;
          repayDebt();mYes.click();mYes.click();
        }""")
        self.p.locator("#plotEvent.on").wait_for(timeout=5000)
        self.assertEqual(self.js("[state.cash,state.todayOut,pendingVisit()]"),[8300,8000,'mojie15'])
        self.p.reload()
        self.wait_ready()
        self.assertFalse(self.js("!!document.querySelector('#plotEvent,#storyCurtain.on')"))
        self.js("restoreSave(autoSaveData())")
        self.p.locator("#plotEvent.on").wait_for(timeout=5000)
        self.js("""()=>{
          const el=plotEvent;
          for(let i=0;i<100;i++)el.click();
        }""")
        self.p.locator("#plotEvent").wait_for(state="detached")
        self.assertEqual(self.js("""()=>{
          repayDebt();maybeStoryPopup();
          return [state.cash,state.todayOut,!!pendingVisit(),autoSaveData().state.story.flags.plot_mojie15,
                  !!document.querySelector('#plotEvent,#storyCurtain.on,#mask.on')];
        }"""),[8300,8000,False,True,False])

    def test_auto_repayment_waits_for_monthly_bill(self):
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;state.day=30;
          state.story.flags={opening:1,reopen:1,reopenDay:17,robbery:1,policeDone:1};
          state.jobs=[];state.dayTotal=0;state.cash=13200;state.todayOut=0;
          state.rent={month:0,util:1000,tax:0,lastDay:0};
          btnClose.onclick();daySkip.onclick();
        }""")
        self.p.locator("#dayOpen").click()
        self.p.locator("#mask.on").wait_for()
        self.assertEqual(self.js("[state.day,state.cash,state.todayOut,mTitle.innerText,!!document.querySelector('#plotEvent')]"),
                         [31,4200,9000,"月底账单",False])
        self.js("mYes.click()")
        self.p.locator("#plotEvent.on").wait_for(timeout=5200)
        self.assertEqual(self.js("[pendingVisit(),debtDue(),state.cash]"),["mojie15",False,4200])

    def test_diagnostic_card_and_story_requirements(self):
        self.assertEqual(self.js("""()=>{
          hideTitle();state.tut.guideOff=true;state.hasDiagCard=true;
          state.activeId='repair';
          const list=REPAIR_KB.map(({k})=>{
            state.jobs=[{id:state.activeId,repair:{fault:k}}];
            __ARC.diagCard();
            const [code,message]=diagnoseFault(k);
            return [k,code,mBody.textContent.includes(message) && !!mBody.querySelector('svg')];
          });
          return list;
        }"""),[[k,code,True] for k,code in [
            ('psu','--'),('ram','C1'),('gpu1','25'),('mb','00'),
            ('disk','A2'),('cpu','00'),('dust','A0'),('os','9C')]])
        self.assertEqual(self.js("buildStoryJob(STORY[5]).newFor"),['psu'])
        self.assertTrue(self.js("STORY.slice(1).every(x=>x.lines.length<=4 && x.lines.length && x.tip && x.after)"))

    def test_repairs_only_need_the_advertised_fix(self):
        self.assertEqual(self.js("""()=>{
          hideTitle();state.tut.guideOff=true;state.day=22;
          state.story.flags={reopen:1,reopenDay:17,policeDone:1,robbery:1,opening:1};
          const jobs=STORY.filter(s=>s?.job.repair).map(buildStoryJob);
          state.jobs=jobs;
          return jobs.map(j=>{
            state.activeId=j.id;
            build=repairMachine(j);
            const slots=[build.cpu,build.psu,build.gpu1,...build.rams,...build.sata,...build.m2];
            return [j.id,checks().filter(c=>!c.ok).map(c=>c.m),
                    slots.filter(x=>x?.faulty&&x.part.faulty).length,
                    j.repair.fault!=='disk'||build.sata[0]?.part.kind==='hdd'];
          });
        }"""),[[job,[],count,True] for job,count in [
            ('S8',1),('S9',1),('S10',1),('S11',0),('S12',1),('S15',1)]])
        self.assertEqual(self.js("""()=>{
          const j=state.jobs.find(j=>j.id==='S12');
          state.activeId=j.id;state.benches[j.id]=build=repairMachine(j);
          build.case=null;build.paste=false;save();
          const data=autoSaveData();
          applyState(data.state,data.build);
          const repaired=build.case?.owner===j.id&&build.paste;
          build.case=null;save();
          const next=autoSaveData();applyState(next.state,next.build);
          return [repaired,build.case,build.paste];
        }"""),[True,None,True])

    def test_police_side_job_requires_success_and_queues_bulk_once(self):
        self.js("""()=>{
          hideTitle();document.body.classList.add('no-motion');state.tut.guideOff=true;
          state.day=20;state.jobs=[];state.dayTotal=0;
          state.story.flags={reopen:1,reopenDay:17,policeDone:1,robbery:1,opening:1};
          state.gramo={day3:1,own:{}};
          __GRAMO.onDay(20);__GRAMO.onDay(20);save();maybeStoryPopup();
        }""")
        self.assertEqual(self.js("[pendingVisit(),state.jobs.length]"),["police1",0])
        self.js("()=>{const el=plotEvent;for(let i=0;i<45;i++)el.click()}")
        self.p.locator("#plotEvent").wait_for(state="detached")
        self.assertEqual(self.js("""()=>{
          acceptJob('PL1');deliver();
          return [!!state.gramo.policeBulkDay,job().id,job().dueDay,state.dayTotal];
        }"""),[False,'PL1',22,1])
        self.assertEqual(self.js("""()=>{
          const disk=build.sata[0];
          const {faulty,...part}=disk.part;
          build.sata[0]={part,shop:'tb',paid:60};
          deliver();return autoSaveData().state.gramo.policeBulkDay;
        }"""),22)
        self.js("mYes.click()")
        self.p.locator("#mask.on").wait_for(state="detached")
        self.js("""()=>{
          state.day=22;__GRAMO.onDay(22);__GRAMO.onDay(22);maybeStoryPopup();
        }""")
        self.assertEqual(self.js("pendingVisit()"),"policeBulk")
        self.js("()=>{const el=plotEvent;for(let i=0;i<45;i++)el.click()}")
        self.p.locator("#plotEvent").wait_for(state="detached")
        self.assertEqual(self.js("state.jobs.filter(j=>j.id==='PL2').map(j=>j.bulkQty)"),[3])

    def test_record_seller_contact_requires_the_completed_repair(self):
        self.assertEqual(self.js("""()=>{
          state.gramo={intro:1,phone:1,own:{}};state.cash=5000;
          __GRAMO.finishVisit('legendOffer');
          __GRAMO.askForRecord('legend');
          __GRAMO.buy('legend');
          return [PLOT_EVENTS.legendOffer.lines.at(5), __GRAMO.G().phone, state.cash,
                  __GRAMO.owned(), PLOT_EVENTS.legendOffer.voiceCast['神秘人']];
        }"""),['神秘人：一首。',0,5000,[],'某菇'])
        self.js("state.gramo.own.legend=1")
        self.assertEqual(self.js("[__GRAMO.G().phone,__GRAMO.owned()]"), [0,['legend']])
        self.js("state.story.done.g5=1")
        self.assertEqual(self.js("[__GRAMO.G().phone,__GRAMO.G().shop7]"), [1,1])

    def test_fan_repair_save_and_music_unlock(self):
        self.js("""()=>{
          hideTitle();document.body.classList.add('no-motion');state.tut.guideOff=true;
          state.day=36;state.jobs=[];state.dayTotal=0;
          state.story.flags={reopen:1,reopenDay:17,policeDone:1,robbery:1,opening:1};
          state.gramo={day3:1,policeJob:1,own:{}};
          __GRAMO.onDay(36);__GRAMO.onDay(36);save();
          const data=autoSaveData();
          applyState(data.state,data.build);
          acceptJob('GR5');deliver();
        }""")
        self.assertEqual(self.js("""[
          state.jobs.length,job().dueDay,build.cpu.part.s,build.cpu.faulty,
          !!state.gramo.shop7,!!state.story.done.g5
        ]"""),[1,36,"LGA1151V2",True,False,False])
        self.js("""()=>{
          const {faulty,...part}=build.cpu.part;
          build.cpu={part,paid:200,shop:'tb'};build.sata[0].owner=null;
          deliver();
        }""")
        self.assertFalse(self.js("!!state.gramo.shop7"))
        self.assertIn("原硬盘",self.js("result.textContent"))
        self.js("()=>{build.sata[0].owner=job().id;deliver()}")
        self.assertTrue(self.js("!!autoSaveData().state.gramo.shop7&&!!state.story.done.g5"))
        self.p.locator("#mask.receipt-open.on #mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.js("openLife()")
        self.p.locator("[data-gramo=seven]").click()
        self.assertEqual(self.js("""()=>{
          const before=state.cash,out=state.todayOut;
          mYes.click();mYes.click();__GRAMO.onDay(36);
          return [before-state.cash,state.todayOut-out,__GRAMO.allow().length,state.jobs.length];
        }"""),[2200,2200,28,0])

    def test_report_shots_and_backtracking(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;state.story.flags={robbery:1};
          playPlotEvent('policeCaseVisit');
          window.nextLine=()=>{
            if(galHint.getAttribute('aria-label')==='轻触显示全文')plotEvent.click();
            plotEvent.click();
            if(galHint.getAttribute('aria-label')==='轻触显示全文')plotEvent.click();
          };
        }""")
        self.p.wait_for_function("galCg.complete && galCg.naturalHeight>0")
        self.assertEqual(self.js("""[WCAudio.status.theme,galCg.src===WCAssets.url('assets/aftermath.webp'),
          document.querySelector('.scene-stage').dataset.actor]"""),["report",True,""])
        self.js("nextLine();nextLine()")
        self.p.wait_for_function("galSprite.complete && galSprite.naturalHeight>0")
        self.assertTrue(self.js("""galWho.innerText==='旺财'&&galText.innerText.includes('还剩什么')&&
           galSprite.src===WCAssets.url('assets/wangcai-call.webp')&&galVid.style.display==='none'&&
           document.querySelectorAll('#plotEvent .wc-tears').length===1"""))
        self.js("nextLine()")
        self.assertEqual(self.p.locator("#plotEvent .wc-tears").count(),0)
        self.js("nextLine();nextLine()")
        self.assertTrue(self.js("galSprite.src===WCAssets.url('assets/wangcai-footage.webp')"))
        self.js("galPrev.click();galPrev.click();galPrev.click()")
        self.assertEqual(self.p.locator("#plotEvent .wc-tears").count(),1)
        self.assertTrue(self.js("galSprite.src===WCAssets.url('assets/wangcai-call.webp')"))
        self.js("()=>{const el=plotEvent;for(let i=0;i<40;i++)el.click()}")
        self.p.locator("#plotEvent").wait_for(state="detached")
        self.js("""()=>{
          document.body.classList.add('no-motion');
          playPlotEvent('policeCaseVisit');plotEvent.click();plotEvent.click();
        }""")
        self.assertEqual(self.p.locator("#plotEvent .wc-tears").count(),0)
        self.assertTrue(self.js("galSprite.src===WCAssets.url('assets/wangcai-call.webp')"))

    def test_cafe_portrait_and_skipped_sound(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.track_effects()
        self.js("""()=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          d.state.day=4;
          d.state.story.flags={arcStep:'case',robbery:1,policeVisit:1,reopenDay:17,opening:1};
          restoreSave(d);
          window.advance=()=>{
            if(galHint.getAttribute('aria-label').includes('显示全文'))plotEvent.click();
            plotEvent.click();
          };
        }""")
        self.p.locator("#plotEvent.on .ama-eyes").wait_for()
        self.js("advance()")
        self.p.wait_for_function("galSprite.naturalHeight>0 && galAv.firstChild?.naturalWidth>0")
        for width,height in [(320,568),(360,800),(412,915)]:
            with self.subTest(width=width,height=height):
                self.p.set_viewport_size({"width":width,"height":height})
                self.assertTrue(self.js("""()=>{
                  const r=galSprite.getBoundingClientRect();
                  const panel=document.querySelector('.scene-name').getBoundingClientRect();
                  const eyes=document.querySelector('.ama-eyes').getBoundingClientRect();
                  return Math.abs(eyes.width-r.width)<1 && Math.abs(eyes.height-r.height)<1 &&
                    r.top>0 && r.left+r.width*.91<innerWidth && r.left+r.width*.18>0 &&
                    r.top+r.height*.56<panel.top && galWho.textContent==='不是阿妈';
                }"""))
        self.js("advance();advance()")
        self.p.wait_for_timeout(600)
        self.assertEqual(self.js("starts"),[])
        self.assertEqual(self.p.locator(".ama-eyes").count(),1)
        self.js("for(let i=0;i<4;i++)advance()")
        self.assertEqual(self.p.locator(".ama-eyes").count(),0)
        self.js("galPrev.click()")
        self.assertEqual(self.p.locator(".ama-eyes").count(),1)
        self.js("for(let i=0;i<4;i++)galPrev.click()")
        self.assertEqual(self.p.locator(".ama-eyes").count(),0)
        self.assertFalse(self.js("!!document.querySelector('.scene-stage.portrait')"))
        self.js("galPrev.click();advance()")
        self.p.wait_for_timeout(550)
        self.assertEqual(self.js("starts"),[])  # Don't replay even when the first visit was skipped.

    def test_cafe_three_lines_are_separate_pages(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          document.body.classList.add('no-motion');
          state.story.flags.arcStep='case';
          __ARC.resume();
        }""")
        self.p.locator("#plotEvent.on").wait_for()
        self.js("plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.voice==='cafe_02'",timeout=3000)
        self.assertEqual(self.js("WC_VOICES.find(v=>v.id==='cafe_02').ms"),5470)
        self.assertEqual(self.js("galText.textContent").replace("\n",""),"快，接一下。手都冻麻了。")
        self.js("plotEvent.click()")
        self.assertEqual(self.js("galText.textContent").replace("\n",""),"我把奶茶往桌上一放，进货单上多了两个水印。")
        self.assertTrue(self.js("!WCAudio.status.voice&&galCg.src===PLOT_ARTS.tea&&!plotEvent.querySelector('.portrait')"))
        self.js("plotEvent.click()")
        lines=[("cafe_tank","坦克是没有后视镜的。"),("cafe_gun","枪炮是不长眼的。"),
               ("cafe_language","黑哥们儿的语言是不通的。")]
        def check_line(n):
            clip,text=lines[n]
            self.p.wait_for_function("clip=>WCAudio.status.voice===clip",arg=clip,timeout=5500)
            self.assertEqual(self.js("[galWho.textContent,galText.textContent]"),["不是阿妈",text])
            self.assertTrue(self.js("galText.scrollHeight<=galText.clientHeight+2"))
        check_line(0)
        self.js("plotEvent.click()")
        check_line(1)
        self.js("galPrev.click()")
        check_line(0)
        self.p.locator("#plotEvent .story-auto").click()
        check_line(1)
        check_line(2)
        self.p.wait_for_function("WCAudio.status.voice==='cafe_04'",timeout=5500)
        self.assertTrue(self.js("galText.textContent.startsWith('昨儿')&&StoryReader.enabled"))

    def test_cafe_phone_only_plays_before_first_offer(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.js("""()=>{
          hideTitle();state.day=38;state.date='2027-01-25';state.tut.guideOff=true;
          state.story.flags={opening:1,robbery:1,policeVisit:1,reopen:1,reopenDay:17};
          state.jobs=[];state.tb=null;tbRender();
        }""")
        self.p.locator("#tbMini.on").click()
        self.p.locator("#plotEvent.on .ama-eyes").wait_for()
        self.p.wait_for_function("galSprite.naturalHeight>0 && galAv.firstChild?.naturalWidth>0")
        self.assertTrue(self.js("""galSprite.src===WCAssets.url('assets/ama-phone.webp') &&
          galAv.firstChild.src===WCAssets.url('assets/ama-avatar.webp') &&
          galWho.textContent==='不是阿妈' && WCAudio.status.theme==='cafe'"""))
        self.js("()=>{const el=plotEvent;for(let i=0;i<10;i++)el.click()}")
        self.p.locator("#tbMask.on #tbLater").click()
        self.p.locator("#tbMini.on").click()
        self.p.locator("#tbMask.on").wait_for()
        self.assertTrue(self.js("""!state.tb.bought && autoSaveData().state.story.flags.catCafeIntro===1 &&
            !document.querySelector('#plotEvent') && !StoryReader.enabled"""))

    def test_cafe_score_gift_and_purchase_gates(self):
        self.track_effects()
        self.js("""()=>{
          document.body.classList.add('no-motion');
          const d=JSON.parse(JSON.stringify({state,build}));
          d.state.day=4;
          d.state.story.flags={arcStep:'case',robbery:1,policeVisit:1,reopenDay:17,opening:1};
          restoreSave(d);
          window.skipPlot=()=>{const el=plotEvent;for(let i=0;i<60;i++)el.click()};
        }""")
        self.p.locator("#plotEvent.on").wait_for()
        self.p.wait_for_function("WCAudio.status.theme==='cafe'&&WCAudio.status.clock&&WCAudio.status.position>.05")
        serial=self.js("WCAudio.status.scoreSerial")
        self.js("plotEvent.click()")
        self.p.wait_for_function("galAv.firstChild?.naturalHeight>0 && galSprite.naturalHeight>0")
        self.assertTrue(self.js("""galAv.firstChild.src===WCAssets.url('assets/ama-avatar.webp') &&
            galWho.textContent==='不是阿妈' && galSprite.src===WCAssets.url('assets/ama-cups.webp') &&
            !document.querySelector('.ama-eyes')"""))
        self.js("plotEvent.click()")
        self.assertTrue(self.js("""galCg.src===WCAssets.url('assets/cafe-counter.webp') &&
            !document.querySelector('.scene-stage.portrait') && WCAudio.status.theme==='cafe' &&
            galText.innerText.includes('水印')"""))
        self.p.wait_for_function("starts.includes('tea')",timeout=2200)
        self.js("plotEvent.click()")
        self.assertTrue(self.js("galSprite.src===WCAssets.url('assets/ama-relaxed.webp')"))
        self.js("galPrev.click();galPrev.click()")
        self.assertTrue(self.js("galSprite.src===WCAssets.url('assets/ama-cups.webp')"))
        self.js("skipPlot()")
        self.p.locator("#diffPick.on").wait_for()
        self.assertEqual(self.js("WCAudio.status.theme"),"cafe")
        self.p.locator('[data-d="mogu"]').click()
        self.p.locator("#plotEvent.on").wait_for()
        self.assertEqual(self.js("[WCAudio.status.theme,WCAudio.status.scoreSerial,galWho.innerText]"),["cafe",serial,"不是阿妈"])
        self.assertTrue(self.js("galSprite.src===WCAssets.url('assets/ama-relaxed.webp')"))
        self.assertEqual(self.js("starts"),["tea"])
        self.js("plotEvent.click()")
        self.assertEqual(self.js("WCAudio.status.theme"),"report")
        self.assertFalse(self.js("!!document.querySelector('.scene-stage.portrait')"))
        self.js("galPrev.click()")
        self.assertEqual(self.js("WCAudio.status.theme"),"cafe")
        self.js("skipPlot()")
        self.p.wait_for_function("state.story.flags.arcStep==='reopen' && document.querySelector('#plotEvent.on')")
        self.js("""()=>{
          for(let i=0;i<10&&!document.querySelector('.is-gramo');i++)plotEvent.click();
        }""")
        self.assertTrue(self.js("galCg.src===WCAssets.url('assets/gramo.webp') && !state.gramo.intro"))
        self.js("skipPlot()")
        self.p.wait_for_function("state.story.flags.arcStep==='gpu'")
        self.assertEqual(self.js("""()=>{
          const d=autoSaveData().state, before=state.cash;
          __GRAMO.buy('legend');__GRAMO.buy('seven');
          return [d.gramo.intro,d.life.pc.id,before===state.cash,__GRAMO.allow().length,
                  document.querySelector('#mNav').classList.contains('has-record')];
        }"""),[1,"dad_pc",True,0,True])
        self.assertEqual(self.js("""()=>{
          state.gramo={own:{seven:1}};state.life.pc={id:'custom'};
          __GRAMO.sync();
          return [state.gramo.intro,state.life.pc.id,__GRAMO.allow().length];
        }"""),[1,"custom",28])

    def test_audio_controls_voice_visibility_and_handover(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.p.locator("#tSet").click()
        self.p.wait_for_function("WCAudio.status.bank && WCAudio.status.score==='title'")
        self.p.locator('[data-preview="music"]').click()
        self.p.wait_for_function("WCAudio.status.cues.includes('preview')&&!WCAudio.status.score")
        self.p.locator('[data-preview="sfx"]').click()
        self.p.locator('[data-preview="voice"]').click()
        self.p.wait_for_function("WCAudio.status.voice==='tut_buy_mb'")
        self.assertLess(self.js("WCAudio.status.duck"),.5)
        self.p.locator("#setMute").click()
        self.assertEqual(self.js("""[WCAudio.status.score,WCAudio.status.voice,WCAudio.status.cues,
             WCAudio.status.duck,localStorage.pcbs_audio_muted]"""),[None,None,[],1,"1"])
        self.p.locator("#setMute").click()
        self.p.wait_for_function("WCAudio.status.score==='title'")
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.p.locator("#setSheet").wait_for(state="detached")
        self.track_effects()
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          WCAudio.setVolume('voice',0);
          WCAudio.setVolume('music',0);
          WCAudio.setVolume('sfx',.63);
          for(const cat of ['mb','cpu','disk','cooler','psu','ram','ram','gpu','case'])SFX.install(cat);
        }""")
        self.assertEqual(self.js("starts"),["ram"])
        self.assertEqual(self.js("WCAudio.status.score"),None)
        self.js("""()=>{
          WCAudio.setVolume('music',.7);
          for(let i=0;i<4;i++){
            dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'));
          }
          dispatchEvent(new Event('pagehide'));
        }""")
        self.assertEqual(self.js("[WCAudio.status.hidden,WCAudio.status.score,WCAudio.status.cues]"),[True,None,[]])
        self.js("dispatchEvent(new Event('pageshow'))")
        self.p.wait_for_function("WCAudio.status.score==='shop'")
        self.p.wait_for_timeout(1050)
        self.js("""()=>{
          window.finishedCount=0;
          playHandover(result,'<b>完成</b>',{ts:12,cs:34,ram:16},()=>++finishedCount);
          const ov=hoOverlay;ov.click();ov.click();
        }""")
        self.assertEqual(self.js("[finishedCount,!!document.getElementById('hoOverlay'),starts,WCAudio.status.cues]"),
                         [1,False,["ram","boot"],[]])
        self.p.wait_for_timeout(1810)
        self.js("playHandover(result,'完成',{ts:12,cs:34,ram:16},()=>++finishedCount)")
        self.p.wait_for_function("finishedCount===2",timeout=7000)
        self.assertEqual(self.js("[starts,WCAudio.status.cues]"),[["ram","boot","boot"],[]])
        self.p.reload()
        self.wait_ready()
        self.assertEqual(self.js("[VOL.music,VOL.sfx,VOL.voice]"),[.7,.63,0])


    def test_score_clock_resume_and_decoder_fallback(self):
        self.p.locator("#tSet").click()
        self.p.wait_for_function("WCAudio.status.bank && WCAudio.status.position>.02")
        self.p.locator("#setOk").click()
        self.p.locator("#setSheet").wait_for(state="detached")
        self.js("""()=>{
          window.blocks=[];
          const proto=AudioBufferSourceNode.prototype, start=proto.start, stop=proto.stop;
          proto.start=function(at,offset,...rest){
            if(this.buffer.numberOfChannels===2){
              this.row={at,offset,seconds:this.buffer.duration};
              blocks.push(this.row);
            }
            return start.call(this,at,offset,...rest);
          };
          proto.stop=function(at){
            if(this.row&&at)this.row.end=at;
            return at?stop.call(this,at):stop.call(this);
          };
          state.tut.guideOff=true;
          hideTitle();
        }""")
        self.p.wait_for_function("blocks.length>=2 && WCAudio.status.position>.02")
        self.assertTrue(self.js("""WCAudio.status.clock && WCAudio.status.theme==='shop' &&
          blocks[0].end===blocks[1].at && blocks[0].seconds<9 && blocks[1].seconds<9"""))
        self.p.wait_for_function("WCAudio.status.position>=5.48")
        saved = self.js("""()=>{
          dispatchEvent(new Event('pagehide'));
          blocks.length=0;
          return WCAudio.status.position;
        }""")
        self.p.wait_for_timeout(180)
        self.assertEqual(self.js("WCAudio.status.position"),saved)
        self.js("dispatchEvent(new Event('pageshow'))")
        self.p.wait_for_function("blocks.length>=2 && WCAudio.status.position>6.12")
        self.assertAlmostEqual(self.js("blocks[0].offset"),saved,places=4)
        self.assertTrue(self.js("blocks[0].end===blocks[1].at"))
        # A device that cannot decode an Opus excerpt still has the complete file.
        self.js("""()=>{
          AudioContext.prototype.decodeAudioData=async()=>{throw new Error('decoder unavailable')};
          playTempPlot(['店门口有人。'],null,{musicAt:[[0,'cafe']]});
        }""")
        self.p.wait_for_function("""WCAudio.status.score==='cafe' && !WCAudio.status.clock &&
          WCAudio.status.position>.04""")
        self.assertTrue(self.js("!!document.querySelector('#plotEvent.on')"))

    def prepare_video(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          hideTitle();
          state.tut.guideOff=true;
          state.story.flags={opening:1,robbery:1,reopen:1,reopenDay:17};
          Object.assign(state,{day:17,seed:1,fans:268,cash:8641,activeId:null,jobs:[],dayTotal:0});
          __GRAMO.sync();renderAll();
        }""")

    def start_pickup_scene(self,step,fans=0):
        self.p.set_viewport_size({"width":320,"height":568})
        self.p.emulate_media(reduced_motion="reduce")
        self.js("""([step,fans])=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          Object.assign(d.state,{day:17,seed:1,cash:8641,dayTotal:1,jobs:[],fans});
          d.state.story.flags={opening:1,robbery:1,reopen:1,reopenDay:17,arcStep:step};
          d.state.story.done={c1d1:1,c1d2:1,c3d1:1};
          d.state.tut.guideOff=true;
          restoreSave(d);
        }""",[step,fans])

    def test_video_dialogue_voices_match_pages_and_replay(self):
        self.prepare_video()
        self.p.emulate_media(reduced_motion="reduce")
        self.js("state.story.done.c3d1=1;state.story.flags.lastVideoDay=17;save();__ARC.videoUI()")
        self.p.locator("#postReplay").click()
        self.p.locator("#plotEvent.on").wait_for()
        self.assertIn("桌角的手机",self.p.locator("#galText").inner_text())
        self.assertIsNone(self.js("WCAudio.status.voice"))

        def check_voice(clip,who,text,timeout=4000):
            self.p.wait_for_function("id=>WCAudio.status.voice===id",arg=clip,timeout=timeout)
            self.assertEqual(self.p.locator("#galWho").inner_text(),who)
            self.assertEqual(self.p.locator("#galText").inner_text().replace("\n",""),text)

        self.js("plotEvent.click()")
        check_voice("video_02","陈默","等等，刚才那段再放一遍。")
        self.js("plotEvent.click()")
        check_voice("video_03","旺财","你走进塔里那段？")
        self.assertTrue(self.js("""galSprite.src===SPRITES.wangcai.tease&&galAv.firstChild.src===galSprite.src&&
          plotEvent.querySelector('.scene-stage').dataset.pose==='tease'"""))
        self.js("plotEvent.click()")
        check_voice("video_04","陈默","……往前倒。刚开机那儿。")
        self.js("plotEvent.click()")
        self.assertTrue(self.js("galCg.src===PLOT_ARTS.fan && !WCAudio.status.voice"))
        self.js("galPrev.click()")
        check_voice("video_04","陈默","……往前倒。刚开机那儿。")
        self.js("plotEvent.click();plotEvent.click()")
        check_voice("video_06","陈默","拿我这台拍条视频，发 B 站呗。比发传单管用。")
        self.p.locator("#plotEvent .story-auto").click()
        check_voice("video_07","旺财","成。那你先别走，帮我举个灯。",timeout=7200)
        self.assertTrue(self.js("galSprite.src===SPRITES.wangcai.work"))
        self.p.locator("#postFilm").wait_for(timeout=6500)
        self.assertIsNone(self.js("WCAudio.status.voice"))
        self.assertEqual(self.js("[state.fans,state.story.flags.lastVideoDay]"),[268,17])

    def test_first_video_guide_waits_for_player_and_resumes_after_post(self):
        self.start_pickup_scene("videoIntro")
        self.p.locator("#plotEvent.on").wait_for()
        self.js("plotEvent.click();plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.voice==='video_03'",timeout=3500)
        self.assertTrue(self.js("galWho.textContent==='旺财'&&galText.textContent.includes('进塔')"))
        self.js("plotEvent.click();plotEvent.click()")
        self.assertTrue(self.js("galCg.src===PLOT_ARTS.fan&&!!document.querySelector('.post-fan')"))
        self.js("galPrev.click()")
        self.assertEqual(self.p.locator(".post-fan").count(),0)
        self.js("plotEvent.click();plotEvent.click();plotEvent.click()")
        self.assertIn("举个灯",self.p.locator("#galText").inner_text())
        self.p.locator("#plotEvent .story-auto").click()
        self.p.locator("#pcDesk.film-guide.on").wait_for(timeout=5400)
        self.assertEqual(self.js("[StoryReader.enabled,autoSaveData().state.story.flags.arcStep,state.fans]"),
                         [False,"videoDesk",0])
        self.assertTrue(self.js("""()=>{
          const hint=document.querySelector('.pd-hint').getBoundingClientRect();
          return hint.right<innerWidth&&hint.bottom<pdClose.getBoundingClientRect().top;
        }"""))
        self.js("document.querySelector('[data-k=shop]').click()")
        self.assertTrue(self.p.locator("#pcDesk.on").is_visible())
        # Restoring at the highlighted icon and at the confirmation must not submit.
        for step in ["videoDesk","videoPost"]:
            self.p.reload()
            self.wait_ready()
            self.js("restoreSave(autoSaveData())")
            self.p.wait_for_function("step=>state.story.flags.arcStep===step",arg=step)
            if step=="videoDesk":
                self.p.locator("#pcDesk.on [data-k=bili]").click()
            self.p.locator("#mask.on .first-film").wait_for()
            self.assertEqual(self.js("[mYes.textContent,state.fans,state.jobs.length]"),["拍一条",0,0])
        self.p.emulate_media(reduced_motion="no-preference")
        self.p.wait_for_function("!reducedMotion()",timeout=2500)
        self.p.locator("#mYes").click()
        self.p.locator("#postFilm").wait_for()
        fans=self.js("autoSaveData().state.fans")
        self.assertTrue(0<fans<80)
        self.assertEqual(self.js("autoSaveData().state.latestVideo.gain"),fans)
        # Killing the WebView during the clip must not roll back or duplicate the post.
        self.p.reload()
        self.wait_ready()
        self.js("restoreSave(autoSaveData())")
        self.p.locator("#plotEvent.on").wait_for()
        self.p.wait_for_function("galText.textContent.includes('灯是我举的')")
        self.assertEqual(self.js("[state.fans,state.cash,state.story.flags.lastVideoDay,state.story.flags.arcStep]"),
                         [fans,8641,17,"lockShop"])
        self.js("()=>{const plot=plotEvent;for(let i=0;i<8;i++)plot.click()}")
        self.p.locator("#dayGo").click()
        self.p.wait_for_function("state.day===18")
        self.assertGreater(self.js("state.fans"),fans)
        self.assertEqual(self.js("state.latestVideo.gain"),self.js("state.fans"))
        self.assertIn("B 站粉丝",self.p.locator("#dayOpen").inner_text())
        self.assertTrue(self.js("!state.story.flags.arcStep&&state.jobs.length>0&&state.fans===autoSaveData().state.fans"))

    def test_video_guide_back_does_not_publish_and_old_posts_do_not_repeat(self):
        self.start_pickup_scene("videoDesk")
        self.p.locator("#pcDesk.on [data-k=bili]").click()
        self.p.locator("#pcDesk").wait_for(state="detached")
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.p.locator("#plotEvent.on").wait_for()
        self.assertTrue(self.js("!state.fans&&!state.story.flags.lastVideoDay&&galCg.src===PLOT_ARTS.locked"))
        self.p.reload()
        self.wait_ready()
        self.start_pickup_scene("pickup",268)
        self.p.locator("#plotEvent.on").wait_for()
        self.js("for(let i=0;i<10;i++)plotEvent.click()")
        self.assertTrue(self.js("galCg.src===PLOT_ARTS.locked&&galText.textContent.includes('锁好')"))
        self.js("plotEvent.click()")
        self.p.locator("#dayOverlay.after-pickup").wait_for()
        self.assertEqual(self.js("[state.fans,state.story.flags.arcStep]"),[268,"closing"])

    def test_older_shop_first_video_lesson_only_once(self):
        self.prepare_video()
        self.p.emulate_media(reduced_motion="reduce")
        self.js("state.day=26;state.fans=0;openLife()")
        self.p.locator("#lifeVideo").click()
        self.p.locator("#plotEvent.on").wait_for()
        self.assertIn("螺丝盒",self.p.locator("#galText").inner_text())
        self.js("()=>{const plot=plotEvent;for(let i=0;i<10;i++)plot.click()}")
        self.p.locator("#mask.on .first-film").wait_for()
        self.p.locator("#mNo").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.assertTrue(self.js("autoSaveData().state.story.flags.videoGuideSeen===1&&!state.fans&&!state.story.flags.lastVideoDay"))
        self.js("openPcDesk()")
        self.p.locator("#pcDesk.on [data-k=bili]").click()
        self.p.locator("#mask.on #mYes").click()
        self.p.locator("#postSkip").click()
        self.assertEqual(self.js("[mTitle.textContent,state.day,state.story.flags.lastVideoDay,!!state.story.flags.arcStep]"),
                         ["视频发出去了",26,26,False])

    def test_post_video_from_life_and_computer(self):
        self.prepare_video()
        self.track_effects()
        self.js("openLife()")
        self.p.locator("#lifeVideo").click()
        self.assertIn("268",self.p.locator(".post-card").inner_text())
        self.assertNotRegex(self.p.locator(".post-card").inner_text(),r"732|多来|再涨|多一单")
        self.assertEqual(self.p.locator(".post-meter").count(),0)
        self.p.locator("#mYes").click()
        self.p.wait_for_function("document.getElementById('postFilm')?.getAnimations().length>0",timeout=2200)
        self.assertTrue(self.js("""()=>{
          const imgs=postFilm.querySelectorAll('img');
          return imgs.length===4 && [...imgs].every(img=>img.naturalWidth>0) &&
            getComputedStyle(mask).opacity==='1' && mYes.disabled &&
            document.elementFromPoint(160,280).closest('#postFilm')!==null;
        }"""))
        fans=self.js("state.fans")
        self.assertEqual(fans-268,self.js("state.latestVideo.gain"))
        self.assertGreater(fans,268)
        self.assertIn("次播放",self.p.locator(".post-reach").inner_text())
        self.js("mYes.click();__ARC.videoUI()")
        self.assertEqual(self.js("""[state.fans,autoSaveData().state.fans,
          autoSaveData().state.story.flags.lastVideoDay,state.cash]"""),[fans,fans,17,8641])
        self.p.locator("#postFilm").wait_for(state="detached",timeout=6200)
        self.assertEqual(self.js("[starts,mYes.disabled,mTitle.textContent]"),[["boot"],False,"视频发出去了"])
        self.assertIn(f"+{fans-268}",self.p.locator(".post-card").inner_text())
        self.p.locator("#mYes").click()
        self.p.locator("#mask.on").wait_for(state="detached")
        self.js("openPcDesk()")
        self.p.locator("[data-k=bili]").click()
        self.assertTrue(self.p.locator("#mYes").is_disabled())
        self.assertIn("后天",self.p.locator(".post-hint").inner_text())
        self.assertTrue(self.p.locator("#wcMpFab").is_visible())
        self.js("state.day++;__ARC.videoUI()")
        self.assertTrue(self.p.locator("#mYes").is_disabled())
        self.assertIn("明天",self.p.locator(".post-hint").inner_text())
        self.js("state.day++;state.fans=990;__ARC.videoUI()")
        self.p.locator("#mYes").click()
        self.p.locator("#postSkip").click()
        self.assertEqual(self.js("WCVideoPost.orderBonus(state.fans)"),1)
        self.assertIn("次播放",self.p.locator(".post-card").inner_text())
        self.assertNotIn("多来",self.p.locator(".post-card").inner_text())
        self.assertEqual(self.js("[mYes.disabled,autoSaveData().state.story.flags.lastVideoDay]"),[False,19])

    def test_replay_video_story_respects_cooldown_and_never_posts(self):
        self.prepare_video()
        self.js("state.story.flags.lastVideoDay=17;save();__ARC.videoUI()")
        before=self.js("JSON.stringify(autoSaveData().state)")
        for collected in [False,True]:
            if collected:
                self.js("state.story.done.c3d1=1;save()")
                before=self.js("JSON.stringify(autoSaveData().state)")
            self.p.locator("#postReplay").click()
            self.p.locator("#plotEvent.on").wait_for()
            self.p.wait_for_function("word=>galText.innerText.includes(word)",arg="陈默" if collected else "试机录像")
            self.js("()=>{const plot=plotEvent;for(let i=0;i<30;i++)plot.click()}")
            self.p.locator("#postFilm").wait_for()
            self.assertEqual(self.js("__WC_BACK()"),"closed")
            self.assertTrue(self.p.locator("#mYes").is_disabled())
            self.assertEqual(self.js("[state.fans,state.story.flags.lastVideoDay,state.day,state.cash]"),[268,17,17,8641])
            self.assertTrue(self.js("!document.getElementById('postFilm')&&!state.story.flags.arcStep"))
            self.assertEqual(self.js("JSON.stringify(autoSaveData().state)"),before)

    def test_retired_motion_switch_cannot_skip_video(self):
        self.js("localStorage.setItem('pcbs2_motion','0')")
        self.p.reload()
        self.wait_ready()
        self.prepare_video()
        self.assertFalse(self.js("!!document.getElementById('btnMotion')||reducedMotion()"))
        self.js("__ARC.videoUI()")
        self.p.locator("#mask.on #mYes").click()
        self.p.wait_for_function("document.querySelector('#postFilm .post-setup')?.getAnimations().length>0",timeout=2400)
        self.p.locator("#postSkip").click()
        self.assertTrue(self.js("!document.querySelector('#postFilm')&&state.fans===autoSaveData().state.fans&&state.fans>268"))

    def test_video_skip_background_decoder_failure_and_reduced_motion(self):
        self.prepare_video()
        self.track_effects()
        for day,action in [(17,"__WC_BACK()"),(19,"document.dispatchEvent(new Event('visibilitychange'))"),
                           (21,"decode-error"),(23,"reduced-motion")]:
            with self.subTest(action=action):
                if action=="decode-error":
                    self.js("""()=>{
                      window.decodeImage=HTMLImageElement.prototype.decode;
                      HTMLImageElement.prototype.decode=()=>Promise.reject(new Error('decoder unavailable'));
                    }""")
                elif action=="reduced-motion":
                    self.js("()=>{HTMLImageElement.prototype.decode=window.decodeImage}")
                    self.p.emulate_media(reduced_motion="reduce")
                before=self.js("state.fans")
                self.js("day=>{state.day=day;__ARC.videoUI();const post=mYes.onclick;post();post()}",day)
                if action=="reduced-motion":
                    self.p.wait_for_function("document.getElementById('postFilm')?.getAnimations().length>0",timeout=2400)
                    self.assertTrue(self.js("!postFilm.querySelector('.post-flash').getAnimations().length"))
                    self.p.locator("#postSkip").click()
                elif action!="decode-error":
                    self.assertTrue(self.p.locator("#postFilm").is_visible())
                    self.js(action)
                self.p.locator("#postFilm").wait_for(state="detached",timeout=1500)
                self.assertEqual(self.js("""[mYes.disabled,mTitle.textContent,autoSaveData().state.story.flags.lastVideoDay,
                  autoSaveData().state.fans===state.fans,starts]"""),[False,"视频发出去了",day,True,[]])
                gain=int(self.p.locator(".post-card strong").inner_text())
                self.assertEqual(gain,self.js("state.latestVideo.gain"))
                self.assertTrue(self.js("state.latestVideo.gain<state.latestVideo.views"))
                self.assertEqual(self.js("state.fans"),before+gain)

    def test_video_reach_and_inactive_followers(self):
        stats=self.js("""()=>{
          const v=WCVideoPost;
          const account=(seed,fans=0,score=3,lastVideoDay=0)=>({
            seed,day:17,fans,rep:{score},story:{flags:{lastVideoDay}}
          });
          let hits=0,small=0;
          for(let seed=1;seed<=500;seed++){
            const game=account(seed),post=v.publish(game);
            if(post.hot)hits++;
            if(post.gain<10)small++;
            const repeat=v.publish(account(seed));
            if(post.views!==repeat.views||post.gain!==repeat.gain)throw Error('Reload rerolled a video');
            if(post.gain<0||post.gain>=post.views||post.gain!==game.fans)throw Error('Invalid audience');
            if(v.publish(game)!==null)throw Error('Double post');
            if(v.publish(account(seed,1000)).views<=post.views)throw Error('Missing audience');
            if(v.publish(account(seed,0,5)).gain<v.publish(account(seed,0,1)).gain)throw Error('Reputation');
            if(v.publish(account(seed,500,3,15)).views<=v.publish(account(seed,500,3,8)).views)throw Error('Cadence');
          }
          const game=account(1,3000,3,16);
          if(v.nextDay(game)!==0||game.fans!==3000)throw Error('Legacy save changed');
          game.day++;
          v.publish(game);
          let losses=0;
          for(let age=1;age<=100;age++){
            game.day++;
            const before=game.fans,diff=v.nextDay(game);
            if(v.nextDay(game)!==0||game.fans!==before+diff)throw Error('Double settlement');
            if(age>1&&age<=7&&diff!==0)throw Error('Early decay');
            if(age>7&&diff<0)losses++;
            if(game.fans<0||diff < -4)throw Error('Excessive loss');
          }
          return {hits,small,losses};
        }""")
        self.assertTrue(10<stats["hits"]<70)
        self.assertGreater(stats["small"],100)
        self.assertTrue(0<stats["losses"]<50)

    def test_overnight_video_followers_count_for_morning_orders(self):
        self.start_pickup_scene("closing",999)
        self.p.locator("#dayGo").wait_for()
        self.js("""()=>{
          state.latestVideo={views:1200,gain:17,hot:false,updated:17};
          state.story.flags.lastVideoDay=17;
        }""")
        self.p.locator("#dayGo").click()
        self.p.wait_for_function("state.day===18")
        self.assertIn("B 站粉丝",self.p.locator("#dayOpen").inner_text())
        self.assertTrue(self.js("""()=>{
          const d=autoSaveData().state,after=d.fans;
          if(after<1000||d.latestVideo.views<=1200||d.latestVideo.gain!==17+after-999)return false;
          if(WCVideoPost.nextDay(d)!==0||d.fans!==after)return false;
          const count=jobs=>jobs.filter(j=>!j.storyId).length;
          state.fans=999;
          const base=count(makeJobs(state.date,state.day));
          state.fans=after;
          return count(d.jobs)===base+1;
        }"""))

    def test_video_fan_orders_are_added_after_chenmo_and_capped(self):
        self.prepare_video()
        self.assertTrue(self.js("state.fans=5000;makeJobs(state.date,17).length===0"))
        amounts=self.js("""()=>{
          state.day=18;state.rep={score:3};
          return [0,999,1000,1999,2000,3000,6000].map(fans=>{
            state.fans=fans;
            const jobs=makeJobs('2027-01-05',18).filter(j=>!j.storyId);
            return [jobs.length,state.overflowJobs];
          });
        }""")
        base=amounts[0][0]
        self.assertIn(base,[3,4])
        self.assertEqual(amounts,[[min(5,base+n),max(0,base+n-5)] for n in [0,0,1,1,2,3,3]])

    def test_gramophone_before_buying_a_disc_and_after_reloading(self):
        # A day-one reopening save from before the gramophone button was added.
        self.p.set_viewport_size({"width":360,"height":780})
        self.assertFalse(self.js("mNav.classList.contains('has-record')"))
        self.js("""()=>{
          const d=JSON.parse(JSON.stringify({state,build}));
          Object.assign(d.state,{day:17,jobs:[],dayTotal:0,cash:8641});
          delete d.state.gramo;
          d.state.story.flags={opening:1,robbery:1,reopen:1,reopenDay:17,arcStep:'offer'};
          d.state.tut.guideOff=true;
          restoreSave(d);
        }""")
        self.p.locator("#spTake").click()
        self.p.locator("#storyPop").wait_for(state="detached")
        self.p.locator('[data-cards="shop"]').click()
        self.p.locator("#wcMpFab").click()
        self.assertEqual(self.js("[state.activeId, gday(), __GRAMO.allow().length, wcMpChoices.children.length]"),
                         ["CG1",1,0,6])
        self.p.locator("#wcMpDisc").click()
        self.assertEqual(self.p.locator("#wcMpShelf").inner_text(),"唱片架还空着，先听听店内配乐吧。")
        self.assertFalse(self.p.locator("#wcMpPlay").is_visible())
        self.assertEqual(self.p.locator("#wcMp [data-gramo]").count(),0)
        self.p.locator("#wcMpShop").click()
        self.p.locator('[data-track="cafe"]').click()
        self.p.wait_for_function("WCAudio.status.score==='cafe' && WCAudio.status.position>0",timeout=5000)
        self.assertEqual(self.js("""[autoSaveData().state.gramo.bgm,state.cash,WCAudio.status.hold,
          WCAudio.status.theme,MusicPlayer.state.requested]"""),["cafe",8641,False,"shop",False])
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.js("playTempPlot(['测试剧情。'])")
        self.p.wait_for_function("WCAudio.status.score==='story'")
        self.js("plotEvent.click();plotEvent.click()")
        self.p.wait_for_function("WCAudio.status.score==='cafe'")
        self.p.reload()
        self.wait_ready()
        self.p.wait_for_function("WCAudio.status.score==='title'")
        self.js("restoreSave(autoSaveData())")
        self.p.locator("#wcMpFab").click()
        self.p.wait_for_function("WCAudio.status.score==='cafe'")
        self.assertEqual(self.p.locator("#wcMpChoices [aria-pressed=true]").inner_text(),"猫步慢三秒")
        self.js("newGame(true)")
        self.assertTrue(self.js("!MusicPlayer.state.open&&!mNav.classList.contains('has-record')&&WCAudio.shopTrack==='shop'"))

    def load_record_pack(self):
        # Route the same files supplied by the APK. No music pack is served by Pages.
        import zipfile
        pack = zipfile.ZipFile(ROOT / "apk/music.zip")
        self.addCleanup(pack.close)
        def serve(route):
            name = route.request.url.split("/")[-1]
            if name in ("manifest.js","m01.mp3","m10.ogg","m28.ogg"):
                mime = {"js":"application/javascript","mp3":"audio/mpeg","ogg":"audio/ogg"}
                route.fulfill(body=pack.read(name),content_type=mime[name.split(".")[-1]])
            else:
                route.fulfill(status=404,body="")
        self.p.route("**/music/*",serve)
        self.p.reload()
        self.wait_ready()
        self.p.wait_for_function("MusicPlayer.state.ready")

    def test_records_hold_skip_and_unreadable_files(self):
        self.load_record_pack()
        self.js("""()=>{
          state.gramo={own:{legend:1,seven:1}};
          __GRAMO.sync();MusicPlayer.play(0);
        }""")
        self.assertEqual(self.js("[MusicPlayer.state.requested,MusicPlayer.state.pack.tracks.length]"),[False,29])
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          MusicPlayer.open();MusicPlayer.play(9);
        }""")
        self.p.wait_for_function("MusicPlayer.state.playing && MusicPlayer.state.el.currentTime>.1")
        self.assertEqual(self.js("[WCAudio.status.record,WCAudio.status.score,MusicPlayer.state.el.dataset.file]"),
                         [True,None,"m10.ogg"])
        self.p.locator("#wcMpShop").click()
        self.p.locator('[data-track="cafe"]').click()
        self.p.wait_for_function("WCAudio.status.score==='cafe'&&!WCAudio.status.record")
        self.assertTrue(self.js("!MusicPlayer.state.requested&&MusicPlayer.state.el.paused"))
        self.p.locator('[data-track="shop"]').click()
        self.p.locator("#wcMpDisc").click()
        self.p.locator("#wcMpPlay").click()
        self.p.wait_for_function("MusicPlayer.state.playing&&WCAudio.status.record")
        self.assertEqual(self.js("MusicPlayer.state.el.dataset.file"),"m10.ogg")
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.js("()=>{MusicPlayer.play(27);MusicPlayer.next();MusicPlayer.pause()}")
        self.p.wait_for_function("WCAudio.status.score==='shop' && !MusicPlayer.state.playing")
        self.js("MusicPlayer.play(0)")
        self.p.wait_for_function("MusicPlayer.state.playing && MusicPlayer.state.el.currentTime>.15")
        self.js("document.body.classList.add('scene-mode')")
        self.p.wait_for_function("MusicPlayer.state.plotHold && WCAudio.status.score==='story'")
        self.assertTrue(self.js("MusicPlayer.state.el.paused"))
        self.js("document.body.classList.remove('scene-mode')")
        self.p.wait_for_function("MusicPlayer.state.playing && WCAudio.status.record")
        self.js("()=>{MusicPlayer.setAllow(['m01.mp3']);MusicPlayer.state.el.currentTime=12;MusicPlayer.next()}")
        self.p.wait_for_function("MusicPlayer.state.playing&&MusicPlayer.state.el.currentTime<2")
        self.js("()=>{MusicPlayer.setAllow(['m02.mp3','m03.mp3','m04.mp3','m05.mp3']);MusicPlayer.play(0)}")
        self.p.wait_for_function("!MusicPlayer.state.requested&&WCAudio.status.score==='shop'")
        self.assertEqual(self.js("MusicPlayer.state.i"),2)
        self.js("MusicPlayer.setAllow([])")
        self.assertEqual(self.js("[MusicPlayer.state.i,MusicPlayer.state.playing,!!document.querySelector('.has-record')]"),
                         [-1,False,False])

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

    def prepare_counter(self):
        self.p.set_viewport_size({"width":390,"height":844})
        self.p.emulate_media(reduced_motion="reduce")
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;
          state.story.flags={opening:1,robbery:1,policeVisit:1,reopen:1,reopenDay:17};
          const j={...state.jobs[0],id:'counter',story:false,storyId:null,status:'open',
            cat:'办公机',tier:0,carry:null,dueDay:22,partBudget:650,labor:300,name:'收银机',
            sw:'Chrome 同时 30 标签',level:'r',target:{ts:0,cs:8000,ram:16},hideScore:true,
            newOnly:false,ultra:false,tight:true,gpuPref:null,extra:[],minMhz:0};
          Object.assign(state,{jobs:[j,{...j,id:'other'}],date:'2027-01-05',day:18,dayTotal:2,
            inv:[],benches:{},machines:[],activeId:null,cash:9589});
          acceptJob(j.id);
          window.components={
            mb:B.find(x=>x.n==='华硕 P8H61-M LX'),
            cpu:C.find(x=>x.n==='Intel Core i3-2100'),
            cooler:H.find(x=>x.n==='原装散热 Intel 下压'),
            ram:M.find(x=>x.m==='DDR3'&&x.cap===8&&(x.mult||1)===1),
            disk:ST.find(x=>x.kind==='hdd'),psu:P.find(x=>x.w>=350),
            case:K.find(x=>x.n==='九尾狐 U1')
          };
          window.stock=(cat,paid,shop='xianyu',p=components[cat])=>{
            addInv({cat,part:p,paid,shop});return state.inv.at(-1).uid;
          };
          window.openStock=cat=>{
            curCat=cat;state.panel='inv';filt=defaultFilt();mViewSet('docs',true);renderAll();
          };
          window.installStock=uid=>{
            const it=state.inv.find(x=>x.uid===uid);
            openStock(it.cat);
            const el=document.querySelector('[data-install="'+uid+'"]');
            if(!el||el.disabled)throw Error(it.part.n+' '+document.querySelector('#shopList')?.innerText);
            el.click();
          };
          window.fit=(cat,paid,shop,p)=>installStock(stock(cat,paid,shop,p));
          window.roundTrip=()=>{
            save();
            const d=autoSaveData();
            applyState(d.state,d.build);renderAll();
          };
        }""")

    def test_free_build_closeups_follow_each_successful_install(self):
        self.prepare_counter()
        self.p.emulate_media(reduced_motion="no-preference")
        self.js("""()=>{
          job().igOnly=false;
          components.gpu=G.find(p=>p.len<=components.case.mg);
          window.firstCase=stock('case',15);
          openStock('case');
        }""")
        self.assertTrue(self.js("!_benchDemoOn && !build.case && state.inv.length===1"))
        self.p.locator("#shopList [data-install]").click()
        self.p.wait_for_function("buildFlash.matches('.on.ready') && buildFlash.querySelector('[data-piece=case].fitting')")
        self.assertTrue(self.js("""bfPart.textContent===components.case.n && bfLabel.textContent==='机箱已就位' &&
          autoSaveData().build.case.uid===firstCase && !autoSaveData().state.inv.length &&
          !buildFlash.classList.contains('reveal')"""))
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.assertTrue(self.js("!_benchDemoOn && buildFlash.inert && totalCost()===15"))
        for action, label in [
            ("fit('mb',45)", "主板已就位"), ("fit('cpu',12)", "CPU 已装好"),
            ("applyPaste()", "硅脂已涂好"), ("fit('ram',50)", "内存已插好"),
            ("fit('cooler',16)", "散热器已固定"), ("fit('disk',10)", "硬盘已装好"),
            ("fit('psu',60)", "电源已就位"), ("fit('gpu',59)", "显卡已装好")]:
            with self.subTest(action=action):
                self.js(action)
                self.p.wait_for_function("buildFlash.matches('.on.ready')&&bfImg.naturalWidth>0")
                self.assertEqual(self.js("bfLabel.textContent"),label)
                if "ram" in action:
                    self.assertTrue(self.js("""buildFlash.querySelector('[data-piece=ram].fitting image') &&
                      buildFlash.querySelector('.board-paste') && autoSaveData().build.paste"""))
                if "psu" in action:  # This machine can finish on integrated graphics alone.
                    self.assertTrue(self.js("""buildFlash.matches('.ready.reveal') && assembled() && !build.gpu1 &&
                      buildFlash.querySelector('[data-piece=psu].fitting')&&
                      !buildFlash.querySelector('[data-piece=gpu]')"""))
                if "gpu" in action:
                    self.assertTrue(self.js("""!buildFlash.classList.contains('reveal') &&
                      buildFlash.querySelector('[data-piece=gpu].fitting')&&
                      buildFlash.querySelector('[data-piece=psu]')&&buildFlash.querySelector('[data-piece=ram]')"""))
                self.js("buildFlash.click()")
                self.assertTrue(self.js("!_benchDemoOn && buildFlash.inert && !state.inv.length"))
        self.assertTrue(self.js("""totalCost()===267 && state.panel==='inv' && !tutOn() &&
            !autoSaveData().state.inv.length && autoSaveData().build.gpu1.part.n===components.gpu.n"""))
        self.js("""()=>{
          window.dup=stock('cpu',10);openStock('cpu');
          const btn=document.querySelector('[data-install="'+dup+'"]');
          btn.disabled=false;btn.click();
        }""")
        self.assertTrue(self.js("!_benchDemoOn && totalCost()===267 && state.inv[0].uid===dup"))

    def test_free_build_closeup_timeout_error_and_restore(self):
        self.prepare_counter()
        self.p.emulate_media(reduced_motion="no-preference")
        self.js("""()=>{
          fit('mb',32,'taobao',B.find(p=>p.m2&&p.m==='DDR4'&&p.s==='AM4'));
          bfImg.dispatchEvent(new Event('error'));
        }""")
        self.assertTrue(self.js("!_benchDemoOn && autoSaveData().build.mb && !state.inv.length"))
        self.js("fit('disk',70,'taobao',ST.find(p=>p.kind==='m2'))")
        self.p.wait_for_function("buildFlash.matches('.on.ready') && buildFlash.querySelector('[data-piece=disk].fitting')")
        self.assertEqual(self.js("bfLabel.textContent"),"M.2 硬盘已固定")
        self.js("restoreSave(autoSaveData())")
        self.assertTrue(self.js("!_benchDemoOn && !state.inv.length && !!build.m2[0] && totalCost()===102"))
        self.js("fit('ram',60,'taobao',M.find(p=>p.m==='DDR4'&&p.cap===8&&(p.mult||1)===1))")
        self.p.wait_for_function("buildFlash.matches('.on.ready') && buildFlash.querySelector('[data-piece=ram].fitting')")
        self.p.wait_for_function("!_benchDemoOn && buildFlash.inert")
        self.assertTrue(self.js("totalCost()===162 && !build.cpu && ramTotal()===8 && !state.inv.length"))

    def test_assembly_layers_cover_active_families_and_real_stock(self):
        self.prepare_counter()
        self.assertTrue(self.js("""()=>{
          let seen=new Set();
          for(const mb of B){
            const fam=benchFam(mb);
            const b=newBuild();
            b.mb={part:mb};
            b.cpu={part:C.find(p=>p.s===mb.s)||components.cpu};
            b.paste=true;
            b.rams[0]={part:components.ram};
            for(const h of [null,{h:55},{h:140},{rad:240}]){
              b.cooler=h?{part:h}:null;
              const plate=WCAssembly.scene(b,fam,'');
              if(!plate.src||/NaN|undefined|Infinity/.test(plate.markup)||
                !plate.markup.includes('data-piece="ram"'))throw Error(mb.n);
            }
            seen.add(fam);
          }
          const legacy={n:'巧美 ITX 1U 立式',ff:['ITX']};
          const trays=[null,...K.filter(c=>c.ff.length===1&&c.ff[0]==='ITX'),components.case,legacy];
          for(const cs of trays){
            const b=newBuild();b.case=cs?{part:cs}:null;
            const bare=WCAssembly.scene(b,null,'');
            if(bare?.markup.includes('data-piece="psu"'))return false;
            b.psu={part:components.psu};
            const assembled=WCAssembly.scene(b,null,'').markup;
            if(!assembled.includes('data-piece="psu"'))return false;
            if(assembled.includes(WCAssets.url('assets/bench/flex.webp'))!==(cs===legacy))return false;
            b.psu=null;
            if(WCAssembly.scene(b,null,'')?.markup!==bare?.markup)return false;
          }
          const wd=ST.find(p=>p.n==='西部数据 HDD 320G');
          return seen.size>=16 && [...P,...ST,...B,...G,...C,...M,...K,...H].every(p=>!!pictExact(p)) &&
            pictExact(wd)===WCAssets.url('assets/bench/hdd.webp') && pict(wd)!==PART_PHOTO[wd.n] &&
            pictExact(P.find(p=>p.n==='海韵 PRIME 650W'))===PART_PHOTO['海韵 PRIME 650W'] &&
            pictExact(P.find(p=>p.n==='长城 GW-ATX200JD'))===WCAssets.url('assets/bench/psu.webp');
        }"""))

    def test_complete_systems_both_install_orders_all_sockets(self):
        self.prepare_counter()
        result=self.js((ROOT/"tests/assembly-matrix.js").read_text())
        self.assertGreaterEqual(result["sockets"],17)
        self.assertGreater(result["builds"],8000)
        self.assertGreater(result["miss"],0)
        self.assertGreater(result["management"],0)
        self.assertGreater(result["orders"]["sTR5"],0)

    def test_workstation_and_low_profile_cooling_in_shop(self):
        self.prepare_counter()
        self.assertTrue(self.js("""()=>{
          const mount=p=>({part:p,shop:'taobao',paid:p.p,uid:'i'+uidSeq++});
          const show=cat=>{
            state.panel='shop';curCat=cat;filt=defaultFilt();
            mViewSet('docs',true);renderAll();
          };
          for(const cat of ['cpu','mb','cooler']){
            show(cat);
            for(const s of SOCKETS){
              const el=document.querySelector('[data-extra="'+s+'"]');
              if(!el)throw Error('no '+cat+' '+s);
              el.click();
              const expect=MAP[cat].filter(x=>cat==='cooler'?x.s.includes(s):x.s===s);
              const list=currentList();
              if(!expect.length||expect.length!==list.length||!expect.every(x=>list.includes(x)))throw Error(s);
              document.querySelector('[data-xall="sock"]').click();
            }
          }
          build.mb=mount(B.find(x=>x.s==='sTR5'));
          build.cpu=mount(C.find(x=>x.s==='sTR5'));build.paste=true;
          show('cooler');document.getElementById('byBench').click();
          const scoped=currentList();
          if(scoped.filter(x=>x.rad).length!==1||scoped.filter(x=>!x.rad).length!==3)return false;
          const old={...H.find(h=>h.rad&&h.n.includes('冰堡垒')),s:['sTR5']};
          restoreCooler(old,build);
          if(!old.s.includes('sTR5'))return false;
          restoreCooler(old);
          if(old.s.includes('sTR5'))return false;
          build.case=mount(K.find(x=>x.ff.length===1&&x.mc===55&&x.ff[0]==='ITX'));
          for(const s of ['LGA1700','LGA1851']){
            build.mb=mount(B.find(x=>x.ff==='ITX'&&x.s===s));
            for(const cpu of C.filter(x=>x.s===s)){
              build.cpu=mount(cpu);
              const fits=H.filter(x=>benchFits('cooler',x));
              if((coolNeed(cpu)<=125)!==!!fits.length||fits.some(h=>h.rad||h.h>55))throw Error(cpu.n);
            }
          }
          return true;
        }"""))

    def test_auto_story_intake_keeps_active_bench_and_highlights_the_order(self):
        self.prepare_counter()
        result=self.js("""()=>{
          const demand=(ok,reason)=>{if(!ok)throw Error(reason)};
          state.tut.hidden=true;state.tut.done.close=true;
          const normal=state.activeId;
          fit('mb',45,'xianyu');fit('cpu',12,'xianyu');
          const client=buildStoryJob(storyDef('c1d3'));
          client.bornDay=state.day;client.dueDay=state.day+2;
          state.jobs.push(client);state.dayTotal++;
          const storyId=client.id;
          state.story.seen={c1d3:1};roundTrip();
          const card=()=>document.querySelector('.job.story-live');
          const btn=()=>card().querySelector('[data-resume]');
          demand(state.jobs.at(-1).status==='taken'&&job().id===normal&&totalCost()===57,'lost current');
          state.panel='jobs';if(isMobile())mViewSet('docs',true);renderAll();
          demand(card()===document.querySelector('.job')&&btn().dataset.resume===storyId,'no priority');
          btn().click();demand(state.activeId===storyId&&!build.mb,'did not switch');
          fit('case',27,'taobao');
          for(let i=0;i<3;i++)roundTrip();
          demand(totalCost()===27&&state.benches[normal].mb.paid===45,'lost board');
          state.panel='jobs';if(isMobile())mViewSet('docs',true);renderAll();
          demand(card()?.getAttribute('aria-current')==='true','active');
          demand(document.querySelector('[data-accept="other"]'),'took unrelated');
          const old=job().acceptedDay;
          state.day++;job().status='open';roundTrip();
          demand(job()?.acceptedDay===old&&job().status==='taken'&&totalCost()===27,'next day');
          state.panel='jobs';if(isMobile())mViewSet('docs',true);renderAll();
          return {id:job().id,accepted:job().acceptedDay,controls:card().querySelector('.acts').textContent};
        }""")
        self.assertIn("剧情",result["controls"])

    def test_repair_mogu_jump_to_clues_swap_and_confirm(self):
        self.prepare_counter()
        result=self.js("""()=>{
          const demand=(ok,reason)=>{if(!ok)throw Error(reason)};
          state.tut.hidden=true;state.tut.done.close=true;
          state.day=22;state.hasDiagCard=true;state.gramo={day3:1,policeJob:1,own:{}};
          state.story.seen={g5:1};__GRAMO.onDay(22);__GRAMO.onDay(22);
          const offer=state.jobs.find(x=>x.id==='GR5');
          demand(offer?.status==='taken'&&offer.dueDay===22&&state.activeId==='counter','not auto');
          state.panel='jobs';renderAll();
          const go=document.querySelector('[data-resume=GR5]');demand(go,'go to Mogu');go.click();
          const po=()=>document.querySelector('.diagbox').getBoundingClientRect();
          demand(!isMobile()||mView==='checks','wrong view: '+mView);
          demand(diagnoseBench(job())[0]==='00','first code');
          demand(document.querySelector('.diagbox')?.textContent.includes('烧灼'),'clues');
          const diag=document.getElementById(isMobile()?'abRepair':'deskRepair');
          demand(diag,'button');diag.click();
          demand(po().top>=0&&po().top<innerHeight-90,'clue panel not visible');
          const c=C.find(x=>x.n==='Intel Core i3-8100');
          demand(c&&c.u===111,c?.u+'');
          const j=job(),cool=part('cooler').n,drive=build.sata[0].part.n;
          for(const k of ['cooler','cpu']){
            demand(slotHas(k),k);removeSlot(k,true);demand(!slotHas(k),'cannot remove '+k);
          }
          demand(diagnoseBench(j)[0]==='00','missing CPU');
          openStock('cpu');
          const row=[...document.querySelectorAll('.inv')].find(el=>el.textContent.includes('客户 · 某菇'));
          demand(row?.textContent.includes('交机时')&&!row.textContent.includes('仲裁')&&!row.querySelector('button'),'claim');
          fit('cpu',c.u,'xianyu',c);
          renderAll();document.getElementById('btnPaste').click();demand(build.paste,'paste');
          const fan=state.inv.find(x=>x.part.n===cool&&x.owner==='GR5');
          installStock(fan.uid);
          demand(!repairIssue(j)&&diagnoseBench(j)[0]==='A0','fault '+repairIssue(j));
          const after=diagnoseBench(j);
          const cost=totalCost();
          const blockers=inspection(j).filter(x=>!x.ok&&!x.soft);
          demand(!blockers.length,JSON.stringify(blockers));
          demand(cost===111&&build.sata[0].part.n===drive&&build.sata[0].owner===j.id,'disk or price');
          roundTrip();demand(diagnoseBench(job())[0]==='A0','after reload');
          deliver();
          demand(state.gramo.shop7&&state.story.done.g5,'music');
          return {cool,drive,after,cost,disc:state.gramo.shop7};
        }""")
        self.assertEqual((result["after"][0],result["cost"],result["disc"]),("A0",111,1))

    def test_auto_story_overdue_keeps_repair_and_bills_only_once(self):
        self.prepare_counter()
        self.assertEqual(self.js("""()=>{
          const demand=(ok,reason)=>{if(!ok)throw Error(reason)};
          state.tut.hidden=true;state.tut.done.close=true;
          state.day=22;state.hasDiagCard=true;state.gramo={day3:1,policeJob:1,own:{}};
          state.story.seen={g5:1};__GRAMO.onDay(22);
          openTakenOrder('GR5');
          removeSlot('cooler');removeSlot('cpu');
          const c=C.find(x=>x.n==='Intel Core i3-8100');
          fit('cpu',c.u,'xianyu',c);
          const id=build.cpu.uid;
          playDayOpen=()=>{};
          const result=[];
          for(let i=0;i<3;i++){
            const j=state.jobs.find(x=>x.id==='GR5');
            demand(j&&state.jobs.filter(x=>x.id==='GR5').length===1,'dropped or doubled');
            const st=WCEconomy.closing(state);
            result.push({today:state.day,accepted:j.acceptedDay,due:j.dueDay,overdue:j.overdue,
              billed:st.expired.some(x=>x.id===j.id),cpuKept:state.benches.GR5.cpu?.uid===id,fromPlayer:state.inv.some(x=>x.uid===id)});
            if(i<2){
              closeBusinessDay();document.getElementById('daySkip').click();roundTrip();
            }
          }
          demand(jobsHTML().includes('赔付已结算'),'no overdue notice');
          demand(!state.story.done.g5&&!state.gramo.shop7,'premature unlock');
          openTakenOrder('GR5');
          renderAll();document.getElementById('btnPaste').click();
          installStock(state.inv.find(x=>x.cat==='cooler'&&x.owner==='GR5').uid);
          deliver();
          demand(state.story.done.g5&&state.gramo.shop7,'did not unlock');
          return result.map(x=>[x.today,x.accepted,x.due,x.billed,x.cpuKept,x.fromPlayer]);
        }"""),[[22,22,22,True,True,False],[23,22,None,False,True,False],[24,22,None,False,True,False]])

    def test_stock_id_migration_preserves_pairs_and_owners(self):
        self.prepare_counter()
        result=self.js("""()=>{
          const demand=(ok,reason)=>{if(!ok)throw Error(reason)};
          state.tut.hidden=true;state.tut.done.close=true;
          let transfers=0;
          const b=B.find(x=>x.m==='DDR4'&&x.dimm===4&&x.max>=32&&x.s==='LGA1200');
          const c=C.find(x=>x.s===b.s),r=M.find(x=>x.m==='DDR4'&&x.mult===2&&x.cap===8);
          const h=H.find(x=>x.s.includes(c.s)&&x.cap>=coolNeed(c));
          for(const id of ['counter','other']){
            build=state.benches[id]=newBuild();state.activeId=id;
            for(const [cat,p,uid] of [['mb',b,'i222'],['cpu',c,'i223'],['ram',r,'i224'],['cooler',h,'i225']]){
              demand(placePart(cat,p,35,'taobao',null,uid)==='ok','add '+cat);
              if(cat==='cpu')build.paste=true;
              transfers++;
            }
          }
          roundTrip();
          for(const id of ['counter','other']){
            const x=state.benches[id];
            demand(x.paste&&x.rams[0].uid===x.rams[1].uid,'paired '+id);
            demand(x.cpu.uid!==state.benches[id==='other'?'counter':'other'].cpu.uid,'shared '+id);
          }
          for(const id of ['counter','other']){
            state.activeId=id;build=state.benches[id];
            demand(removeSlot('mb')===false&&removeSlot('cpu')===false&&build.paste,'blocked');
            removeSlot('ram1');demand(build.paste,'paste');clearBenchSlots();
            demand(benchIsEmpty(),'empty');roundTrip();transfers+=4;
          }
          demand(state.inv.length===8&&new Set(state.inv.map(x=>x.uid)).size===8,'8 rows');
          demand(state.inv.reduce((t,x)=>t+x.paid,0)===280,'value');
          const salvage=G.find(x=>x.n==='NVIDIA GeForce RTX 2060');
          const md=addMachine(null,null,partsToBuild([{cat:'gpu',part:salvage}]));
          machineToParts(md);roundTrip();
          const last=state.inv.at(-1);demand(last.paid===0&&last.shop==='xianyu','salvage');
          return {transfers,used:last.shop};
        }""")
        self.assertEqual((result["transfers"],result["used"]),(16,"xianyu"))

    def test_x99_mounts_match_search_fit_and_inspection(self):
        self.prepare_counter()
        stats=self.js("""()=>{
          const boards=B.filter(x=>x.s==='LGA2011-3'),cpus=C.filter(x=>x.s==='LGA2011-3');
          const fans=H.filter(x=>x.s.includes('LGA2011-3'));
          const names=fans.map(x=>x.n);
          const must=(ok,msg)=>{if(!ok)throw Error(msg)};
          const asPart=part=>({part,shop:'taobao',paid:part.p??part.u});
          for(const n of ['利民 PA120','九州风神 AK620','猫头鹰 NH-D15','九州风神 玄冰400','利民 水冷 240','LGA2011 专用风冷']){
            must(names.includes(n),n);
          }
          for(const n of ['原装散热 Intel 下压','AMD 原装幽灵散热','服务器风冷 SP3','利民 AX120 R SE','恩杰 Kraken 240']){
            must(!names.includes(n),n);
          }
          state.panel='shop';curCat='cooler';
          for(const q of ['x99','LGA2011-3','2011 v3','2011-3','']){
            filt={...defaultFilt(),q,extra:q?[]:['LGA2011-3']};
            const rows=currentList();
            must(rows.length===fans.length&&rows.every(h=>fans.includes(h)),q+' search '+rows.length);
          }
          let fits=0,checked=0;
          for(const mb of boards)for(const cpu of cpus){
            build=newBuild();build.mb=asPart(mb);build.cpu=asPart(cpu);build.paste=true;
            for(const h of H){
              build.cooler=null;
              const mount=fans.includes(h);
              must(!partConflict('cooler',h)===mount&&!planPart('cooler',h).error===mount,mb.n+' '+h.n);
              build.cooler=asPart(h);
              const issues=checks().filter(i=>!i.ok);
              must(issues.some(i=>i.m.includes('扣具'))!==mount,'check '+h.n);
              must(issues.some(i=>i.m.includes('CPU 标称'))===(h.cap<coolNeed(cpu)),'watts '+cpu.n+' '+h.n);
              if(mount&&h.cap>=coolNeed(cpu))fits++;
              checked++;
            }
          }
          build.cooler=null;build.paste=false;
          must(planPart('cooler',fans[0]).error.includes('硅脂'),'paste');build.paste=true;
          build.case=asPart({...components.case,ff:[part('mb').ff],mc:155,rad:240});
          must(partConflict('cooler',H.find(h=>h.n==='猫头鹰 NH-D15')).includes('限高'),'height');
          must(partConflict('cooler',H.find(h=>h.n==='利民 水冷 360')).includes('冷排'),'radiator');
          must(!partConflict('cooler',H.find(h=>h.n==='利民 水冷 240')),'240');
          const hx=H.find(h=>h.n==='乔思伯 HX6250');
          if(hx)must(!hx.rad&&hx.h===162&&names.includes(hx.n),'HX6250');
          build.case=null;
          const legacy={...H.find(h=>h.n==='利民 PA120'),s:['AM4']};
          state.inv.push({uid:'i701',cat:'cooler',part:legacy,shop:'xianyu',paid:60.75});
          state.benches.other={...newBuild(),cooler:{part:legacy,paid:81}};
          roundTrip();
          const item=state.inv.find(x=>x.uid==='i701');
          must(item.part.s.includes('LGA2011-3')&&item.paid===60.75,'old inventory');
          must(state.benches.other.cooler.part.s.includes('LGA2011-3'),'other bench');
          installStock(item.uid);
          must(build.cooler.paid===60.75&&!partConflict('cooler',part('cooler')),'install');
          return {checked,fits,boards:boards.length,cpus:cpus.length,coolers:H.length,models:fans.length};
        }""")
        self.assertEqual((stats['boards'],stats['cpus']),(12,6),stats)
        self.assertGreaterEqual(stats['models'],11,stats)
        self.assertEqual(stats['checked'],72*stats['coolers'])
        self.assertGreater(stats['fits'],700,stats)
        self.assertEqual(self.errors,[])

    def test_starter_costs_only_repair_unpriced_own_stock(self):
        self.prepare_counter()
        self.assertTrue(self.js("""()=>{
          const cash=state.cash;
          giftStarterStock();
          if(state.inv.length!==90||state.cash!==cash||
             state.inv.some(x=>x.paid<=0||x.paid!==(x.part.p??x.part.u)||
               (x.shop==='xianyu')!==(x.part.p==null)))return false;
          const sticks=invList('ram').filter(x=>x.part.m==='DDR4');
          if(sticks.length!==10||sticks.some(x=>x.part.mult>1||x.part.cap!==8))return false;
          if(invList('mb').filter(x=>x.part.m==='DDR5').length!==3)return false;
          const p=G.find(x=>x.n==='NVIDIA GeForce RTX 2060');
          const old=(uid,over={})=>({uid,cat:'gpu',part:{...p,u:350.25},paid:0,shop:'own',...over});
          state.inv=[old('i142'),old('i143',{owner:state.activeId}),old('i144',{shop:'xianyu'}),
            old('i145',{paid:337.75,shop:'taobao'}),old('i146',{part:components.cpu,cat:'cpu'})];
          build.gpu1=old('i147');
          state.benches.other={...newBuild(),gpu1:old('i148')};
          state.machines=[{mid:'old',build:{...newBuild(),gpu1:old('i149')}}];
          roundTrip();roundTrip();
          const [used,owner,clear,bought,other]=state.inv;
          return used.uid==='i142'&&used.shop==='xianyu'&&used.paid===350.25&&
            owner.paid===0&&owner.shop==='own'&&clear.paid===0&&bought.paid===337.75&&
            other.paid===0&&state.machines[0].build.gpu1.paid===0&&
            build.gpu1.shop==='xianyu'&&totalCost()===350.25&&state.benches.other.gpu1.paid===350.25&&
            state.cash===cash&&orderIssues({...job(),newOnly:true}).some(m=>m.includes('二手'));
        }"""))
        self.assertEqual(self.errors,[])

    def test_visible_shop_and_stock_prices_follow_the_selected_channel(self):
        self.prepare_counter()
        self.assertTrue(self.js("""()=>{
          state.panel='shop';curCat='cpu';filt=defaultFilt();renderAll();shopLimit=2000;
          const must=(v,m)=>{if(!v)throw Error(m)};
          for(const [cat,list] of Object.entries(MAP)){
            curCat=cat;
            for(const cond of [[],['new'],['used'],['new','used']]){
              for(const key of ['a','b','c','d','e','f']){
                filt={...defaultFilt(),cond,price:[key]};
                const ok=(kind,v)=>v!=null&&(!cond.length||cond.includes(kind))&&inPrice(v,[key]);
                const expect=list.filter(p=>ok('new',p.p)||ok('used',p.u));
                const shown=currentList();
                must(shown.length===expect.length&&shown.every(x=>expect.includes(x)),cat+' '+cond+' '+key);
              }
            }
            const p=list.find(x=>x.p!=null&&x.u!=null&&x.u<=300&&x.p>300);
            if(!p)continue;
            filt={...defaultFilt(),cond:['used'],price:['a']};renderShopList();
            const buttons=[...document.querySelectorAll('#shopList [data-buy]')];
            must(buttons.some(b=>b.dataset.buy===p.n),p.n+' missing');
            must(buttons.every(b=>b.dataset.kind==='used'&&list.find(x=>x.n===b.dataset.buy).u<=300),cat+' wrong source');
          }
          for(const [cat,extra,v] of [['case','cheap',150],['cooler','c',70]]){
            curCat=cat;filt={...defaultFilt(),extra:[extra]};renderShopList();
            const buttons=[...document.querySelectorAll('#shopList [data-buy]')];
            const expected=MAP[cat].flatMap(p=>[p.p,p.u]).filter(n=>n!=null&&n<=v);
            must(buttons.length===expected.length,cat+' cheap price');
          }
          curCat='mb';state.panel='inv';filt={...defaultFilt(),cond:['used'],price:['a']};
          const used=stock('mb',35),fresh=stock('mb',35,'taobao'),over=stock('mb',300.01);
          must(currentList().length===1&&currentList()[0].uid===used,'warehouse used');
          filt.cond=['new'];must(currentList().length===1&&currentList()[0].uid===fresh,'warehouse fresh');
          filt.price=['b'];filt.cond=[];must(currentList().length===1&&currentList()[0].uid===over,'warehouse cost');
          return true;
        }"""))
        self.assertEqual(self.errors,[])

    def test_stock_is_exclusive_across_benches_and_saves(self):
        self.prepare_counter()
        self.js("""()=>{
          fit('mb',45);fit('cpu',12);fit('disk',10);
          window.usedU1=stock('case',15);window.newU1=stock('case',27,'taobao');
          openStock('case');
        }""")
        self.assertEqual(self.js("[totalCost(),state.inv.length]"),[67,2])
        self.p.locator("#shopList [data-install]").first.click()
        self.assertEqual(self.js("[totalCost(),build.case.paid,state.inv.map(x=>x.paid)]"),[82,15,[27]])
        self.assertEqual(self.p.locator("#shopList .item.inv").count(),1)
        self.assertTrue(self.js("""build.case.uid===usedU1 && state.inv[0].uid===newU1 &&
            document.querySelector('[data-install]').disabled && !build.psu &&
            !autoSaveData().state.inv.some(x=>x.uid===usedU1)"""))
        self.assertIn("同款备用",self.p.locator("#shopList").inner_text())
        self.js("acceptJob('other');installStock(newU1);roundTrip();switchJob(1);openStock('case')")
        self.assertTrue(self.js("""state.activeId==='counter'&&totalCost()===82&&
          state.benches.other.case.uid===newU1&&build.case.uid===usedU1&&state.inv.length===0"""))
        self.assertEqual(self.p.locator("[data-install],[data-sell]").count(),0)
        self.js("mViewSet('bench',true)")
        self.p.locator('.slot[data-k=case] [data-rm]').click()
        self.assertTrue(self.js("""!build.case&&totalCost()===67&&state.inv.length===1&&
          state.inv[0].uid===usedU1&&state.inv[0].paid===15&&state.inv[0].shop==='xianyu'"""))
        self.js("""()=>{
          installStock(usedU1);roundTrip();
          const duplicate={...build.case,cat:'case'};
          state.inv.push(duplicate,{...duplicate,paid:28,shop:'taobao'});
          roundTrip();
        }""")
        self.assertTrue(self.js("""state.inv.length===1&&state.inv[0].paid===28&&
          ![usedU1,newU1].includes(state.inv[0].uid)&&build.case.uid===usedU1&&totalCost()===82"""))

    def test_paste_memory_and_disassembly_in_both_orders(self):
        self.prepare_counter()
        self.js("fit('mb',45);fit('cpu',12);mViewSet('bench',true)")
        self.assertEqual(self.js("planPart('cooler',components.cooler).error"),"先涂硅脂")
        self.p.locator("#btnPaste").click()
        self.js("fit('cooler',16);fit('ram',100);mViewSet('bench',true)")
        for _ in range(2):
            self.assertTrue(self.js("""totalCost()===173&&build.paste&&!!build.cooler&&
              benchPhoto().src===BENCH_IMG['115x_2'].cool&&autoSaveData().build.paste&&
              !!document.querySelector('#art2d [data-piece=ram] image')&&
              !document.querySelector('#art2d .board-paste')&&!document.querySelector('#btnPaste')"""))
            self.assertIn("已涂硅脂",self.p.locator(".slot[data-k=cpu]").inner_text())
            self.assertIn("内存 8G",self.p.locator("#art2d .bpTag").inner_text())
            self.js("roundTrip();mViewSet('bench',true)")
        for slot in ["mb","cpu"]:
            self.p.locator(f".slot[data-k={slot}] [data-rm]").click()
            self.assertTrue(self.js("!!build.mb&&!!build.cpu&&!!build.cooler&&build.paste&&!state.inv.length"))
            self.assertIn("散热器",self.p.locator("#toast").text_content())
        self.p.locator(".slot[data-k=cooler] [data-rm]").click()
        self.assertTrue(self.js("""build.paste&&!build.cooler&&document.querySelector('#art2d .board-paste')!==null&&
          planPart('cooler',components.cooler).error===undefined && !document.querySelector('#btnPaste')"""))
        self.p.locator(".slot[data-k=cpu] [data-rm]").click()
        self.assertTrue(self.js("!build.paste&&!build.cpu&&removeSlot('mb')===false&&!!build.mb"))
        self.assertEqual(self.js("removeReason('mb')"),"先拆下内存，再拆主板")
        self.js("removeSlot('ram0');removeSlot('mb');roundTrip()")
        self.assertTrue(self.js("benchIsEmpty()&&state.inv.length===4&&new Set(state.inv.map(x=>x.uid)).size===4"))
        self.js("""()=>{
          fit('case',15);
          for(const cat of ['mb','cpu'])installStock(state.inv.find(x=>x.cat===cat).uid);
          applyPaste();
          for(const cat of ['ram','cooler'])installStock(state.inv.find(x=>x.cat===cat).uid);
          roundTrip();
        }""")
        self.assertTrue(self.js("!!build.case&&build.paste&&!!build.cooler&&ramTotal()===8&&totalCost()===188&&!state.inv.length"))

    def test_integrated_graphics_and_real_order_requirements(self):
        self.prepare_counter()
        self.js("""()=>{
          fit('mb',45);fit('cpu',12);applyPaste();fit('cooler',16);
          fit('ram',50);fit('ram',50);fit('disk',26);
          mViewSet('bench',true);
        }""")
        self.assertEqual(self.js("checks().filter(x=>!x.ok&&!x.soft).map(x=>x.m)"),["缺少机箱","缺少电源"])
        self.assertIn('CPU 多核性能不足',self.p.locator('#checks').text_content())
        self.assertIn("核显够用",self.p.locator(".slot[data-k=gpu1]").inner_text())
        self.assertEqual(self.p.locator(".slot[data-k=gpu2]").count(),0)
        self.assertEqual(self.js("totalCost()"),199)
        self.p.locator(".slot[data-k=psu] [data-go=inv]").click()
        self.assertTrue(self.js("curCat==='psu'&&state.panel==='inv'"))
        self.js("fit('psu',60,'taobao');fit('case',15);roundTrip()")
        self.assertTrue(self.js("!build.gpu1&&totalScore().ts===180&&poweredOn()"))
        self.assertEqual(self.js("checks().filter(c=>!c.ok&&!c.soft).map(c=>c.m)"),['CPU 多核性能不足'])
        self.js("deliver()")
        self.assertIn("Cinebench",self.p.locator("#result").text_content())
        self.assertNotIn("显卡",self.p.locator("#result").text_content())
        self.assertNotIn("3DMark",self.p.locator("#result").text_content())
        # Keep the same recommended Chrome target. Replace the underpowered CPU platform without buying a GPU.
        self.js("""()=>{
          clearBenchSlots();
          const cpu=C.find(x=>x.s==='AM4'&&x.ig&&x.cs>=8000&&x.t<=65);
          fit('mb',100,'xianyu',B.find(x=>x.s===cpu.s&&x.m==='DDR4'&&x.ff==='MATX'));
          fit('cpu',200,'xianyu',cpu);applyPaste();
          fit('cooler',20,'xianyu',H.find(x=>x.n==='AMD 原装幽灵散热'));
          fit('ram',70,'xianyu',M.find(x=>x.m==='DDR4'&&x.cap===8&&x.mult===2));
          for(const cat of ['case','psu','disk'])installStock(state.inv.find(x=>x.cat===cat).uid);
          roundTrip();
        }""")
        self.assertTrue(self.js("checks().every(c=>c.ok)&&totalScore().cs>=8000&&part('cpu').ig===1&&!build.gpu1"))
        self.js("deliver()")
        self.assertTrue(self.js("state.done.some(x=>x.id==='counter')&&!state.benches.counter"))


    def test_message_arrival_rings_once_then_opens_with_voice(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.track_effects()
        self.assertTrue(self.js("""()=>{
          hideTitle();state.tut.guideOff=true;state.date='2027-01-04';state.day=17;
          return playChatScene('chat_chenmo_gpu')&&!playChatScene('chat_chenmo_gpu');
        }"""))
        self.p.locator("#wxWake.wx-ping").wait_for(timeout=2700)
        self.p.wait_for_function("starts.includes('message')",timeout=1800)
        self.assertTrue(self.js("""wxWake.querySelector('time').innerText==='08:46'&&
          wxWake.querySelector('.wxClock').innerText.includes('1月4日')&&
          wxWake.querySelector('strong').textContent==='陈默'&&
          wxWake.querySelector('.wxSender img').src===CHAT_ACTORS['陈默'].av&&
          wxWake.querySelector('.wxSnippet').textContent===CHAT_SCENES.chat_chenmo_gpu.lines[0][1]&&
          document.querySelector('.wxThread').inert&&!WCAudio.status.voice"""))
        self.p.wait_for_function("WCAudio.status.voice==='chat_chenmo_gpu_01'",timeout=5000)
        self.assertEqual(self.p.locator("#wxWake").count(),0)
        self.assertEqual(self.p.locator("#chatBody .chatRow").count(),1)
        self.assertTrue(self.js("!document.querySelector('.wxThread').inert && !WCAudio.status.cues.length"))
        self.js("chatPop.click()")
        self.p.wait_for_function("WCAudio.status.voice==='chat_chenmo_gpu_02'",timeout=3500)
        self.assertEqual(self.p.locator("#chatBody .chatRow").count(),2)
        self.assertEqual(self.js("starts"),["message"])

    def test_opening_the_chat_immediately_cancels_the_pending_ring(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.track_effects()
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;WCAudio.setVolume('sfx',.6);
          playChatScene('chat_chenmo_d1');
          chatPop.click();
        }""")
        self.p.wait_for_function("!document.getElementById('wxWake') && document.querySelector('#chatBody .cb')")
        self.p.wait_for_timeout(400)
        self.assertEqual(self.js("""[starts,chatBody.querySelectorAll('.chatRow').length,
            chatBody.querySelector('.cb').textContent]"""),[[],1,"开门了没，旺老板"])

    def test_notification_skip_mute_and_resume_do_not_lose_first_message(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.track_effects()
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;WCAudio.setVolume('sfx',0);
          playChatScene('chat_chenmo_d1');
        }""")
        self.p.locator("#wxWake.wx-ping").wait_for()
        self.assertEqual(self.js("__WC_BACK()"),"closed")
        self.p.wait_for_function("!document.getElementById('wxWake')&&document.querySelector('.wxThread')?.inert===false")
        self.p.wait_for_timeout(1970)
        self.assertEqual(self.js("[starts,chatBody.querySelectorAll('.chatRow').length,chatBody.querySelector('.cb').textContent]"),
                         [[],1,"开门了没，旺老板"])
        self.p.reload()
        self.wait_ready()
        self.track_effects()
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;WCAudio.setVolume('sfx',.6);
          playChatScene('chat_hanjingli');
          dispatchEvent(new Event('pagehide'));
        }""")
        self.p.wait_for_timeout(350)
        self.assertTrue(self.js("!!document.getElementById('wxWake')&&!starts.length&&!WCAudio.status.voice"))
        self.js("dispatchEvent(new Event('pageshow'))")
        self.assertEqual(self.js("""[starts,!!document.getElementById('wxWake'),chatBody.querySelectorAll('.chatRow').length,
          chatBody.querySelector('.cb').textContent===CHAT_SCENES.chat_hanjingli.lines[0][1]]"""),[[],False,1,True])

    def test_portrait_cuts_hold_the_correct_pose_in_both_directions(self):
        self.p.set_viewport_size({"width":360,"height":800})
        self.p.emulate_media(reduced_motion="reduce")
        self.js("""()=>{
          hideTitle();state.tut.guideOff=true;playPlotEvent('opening');
          window.shot=()=>{const s=plotEvent.querySelector('.scene-stage');
            return [s.dataset.actor||'',s.dataset.pose||'',galWho.textContent]};
        }""")
        expected=[['','',''],['mojie','default','墨桀'],['wangcai','awkward','旺财'],['','',''],
                  ['mojie','default','墨桀'],['wangcai','listen','旺财'],['mojie','default','墨桀'],
                  ['mojie','default','墨桀'],['wangcai','awkward','旺财'],['wangcai','serious','旺财'],
                  ['wangcai','serious','']]
        self.assertEqual(self.js("""()=>PLOT_EVENTS.opening.lines.map((_,i)=>{
          if(i)plotEvent.click();
          if(galWho.textContent==='旺财'&&galAv.querySelector('img').src!==galSprite.src)throw Error('头像不匹配');
          return shot();
        })"""),expected)
        self.assertEqual(self.js("""()=>PLOT_EVENTS.opening.lines.map((_,i)=>{
          if(i)galPrev.click();
          return shot();
        })"""),list(reversed(expected)))

    def test_clearance_only_after_three_full_weeks_of_business(self):
        self.prepare_counter()
        self.js("""()=>{
          state.cash=100000;
          window.oldOffer=state.tb=makeTbOffer();oldOffer.closed=false;
          tbBuyNow(oldOffer);tbRender();
        }""")
        self.assertTrue(self.js("""!state.tb&&!oldOffer.bought&&!tbMini.classList.contains('on')&&
          !tbMask.classList.contains('on')&&!state.inv.length&&state.cash===100000"""))
        self.assertTrue(self.js("""()=>{
          state.day=37;state.date='2027-01-22';tbRender();
          return gday()===21&&!tbOffer()&&!state.story.flags.catCafeIntro;
        }"""))
        self.js("state.day=38;state.date='2027-01-25';tbRender()")
        self.assertTrue(self.js("gday()===22&&tbMini.classList.contains('on')&&tbCurrent(state.tb)"))
        self.assertTrue(self.js("""()=>{
          const o=tbOffer(),p=o.price;
          if(o!==tbOffer())return false;
          tbBuyNow(oldOffer);if(state.cash!==100000)return false;
          tbBuyNow(o);const n=state.inv.length;tbBuyNow(o);roundTrip();tbRender();
          return n>0&&state.inv.length===n&&state.cash===100000-p&&state.tb.bought&&
            !tbMini.classList.contains('on')&&!tbMask.classList.contains('on');
        }"""))
        self.assertTrue(self.js("""()=>{
          const n=state.inv.length;
          state.day=43;state.date='2027-01-30';tbRender();
          return !tbOffer()&&!tbMini.classList.contains('on')&&state.inv.length===n;
        }"""))

    def test_legacy_floating_cpu_and_cross_checks(self):
        self.prepare_counter()
        self.assertTrue(self.js("""()=>{
          build.cpu={part:components.cpu,paid:12,shop:'xianyu'};build.paste=true;
          stock('mb',45,'xianyu',{...components.mb,pcie:4});
          roundTrip();mViewSet('bench',true);
          return !build.mb&&!!planPart('mb',components.mb).error&&!document.querySelector('#btnPaste')
            &&!document.querySelector('[data-k=cpu].slot').matches('.locked,.dis');
        }"""))
        self.p.locator('[data-k=cpu].slot [data-rm]').click()
        self.assertTrue(self.js("!build.cpu&&!build.paste&&state.inv.some(it=>it.paid===12&&it.cat==='cpu')"))
        self.assertEqual(self.js("""()=>{
          for(const cat of ['mb','cpu'])installStock(state.inv.find(x=>x.cat===cat).uid);
          const gpu=G.find(g=>g.len<300);
          const place=(cat,p)=>placePart(cat,p,5,'xianyu');
          const before=totalCost();
          const blocked=[
            place('ram',M.find(m=>m.m==='DDR4')),
            place('disk',ST.find(d=>d.kind==='m2')),
            place('case',K.find(k=>!k.ff.includes('MATX'))),
            place('cooler',components.cooler)];
          const first=place('gpu',gpu),second=place('gpu',gpu);
          return [part('mb').pcie,before,blocked.every(x=>x!=='ok'),first,second,totalCost()];
        }"""),[1,57,True,"ok","主板只有一个显卡槽",62])

    def test_kit_cost_recovery_and_customer_machine_cannot_be_cloned(self):
        self.prepare_counter()
        self.assertEqual(self.js("""()=>{
          const mb=B.find(b=>b.dimm===4&&b.m==='DDR4'&&b.max>=32);
          const single=M.find(m=>m.m==='DDR4'&&m.cap===8&&(m.mult||1)===1);
          const pair=M.find(m=>m.m==='DDR4'&&m.cap===8&&m.mult===2);
          fit('mb',100,'taobao',mb);
          for(let i=0;i<3;i++)fit('ram',100+i,'xianyu',single);
          removeSlot('ram1');fit('ram',205,'taobao',pair);roundTrip();
          const before=[ramTotal(),totalCost()];
          removeSlot('ram3');roundTrip();
          const after=[ramTotal(),totalCost(),state.inv.reduce((a,it)=>a+it.paid,0)];
          clearBenchSlots();roundTrip();
          return [before,after,state.inv.length,new Set(state.inv.map(it=>it.uid)).size];
        }"""),[[32,507],[16,302,306],5,5])
        self.assertEqual(self.js("""()=>{
          state.inv=[];
          const md=addMachine('counter','客户',{mb:{part:components.mb},cpu:{part:components.cpu}});
          const up=machineToBench(md);
          const bad=machineToParts(md)+machineToBench(md).ok;
          fit('psu',169,'taobao');
          roundTrip();
          document.getElementById('btnClearBench').click();
          if(!build.mb||!build.psu)throw Error('清空前应等待确认');
          mYes.click();
          const down=machinesInInv()[0],before=state.inv.length;
          return [up.ok,bad,before,state.inv[0]?.paid,!!down.build.mb,!down.build.psu,
            machineToParts(down),machineToParts(down),state.inv.filter(x=>x.owner==='counter').length];
        }"""),[2,0,1,169,True,True,2,0,2])

    def test_expired_order_returns_only_player_stock_once(self):
        self.prepare_counter()
        self.js("""()=>{
          const md=addMachine('counter','客户',{mb:{part:components.mb},cpu:{part:components.cpu}});
          machineToBench(md);
          fit('ram',74);fit('case',27,'taobao');fit('psu',99,'taobao');
          job().dueDay=state.day;
          roundTrip();
          btnClose.onclick();daySkip.onclick();
        }""")
        self.p.wait_for_function("state.day===19")
        self.assertEqual(self.js("""()=>{
          const d=autoSaveData();applyState(d.state,d.build);
          return [state.inv.map(i=>i.paid).sort((a,b)=>a-b),state.inv.some(i=>!!i.owner),
            !!state.benches.counter,state.machines.some(m=>m.jobId==='counter')];
        }"""),[[27,74,99],False,False,False])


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

    def test_reopen_day_consistent_in_save_list_and_workbench(self):
        self.prepare_street(3)
        self.assertEqual(self.js("""()=>{
          state.day=19;
          Object.assign(state.story.flags,{reopen:1,reopenDay:17});
          state.cash=state.dayStartCash=10000000;
          save();
          const copy=autoSaveData();
          copy.state.day=1;
          copy.state.story.flags={opening:1};
          localStorage.setItem(SLOT_KEY(1),JSON.stringify(copy));
          openSave('title');
          const slots=[...document.querySelectorAll('#slotList .slotrow .meta')];
          return [dayLabel().full,gday(),slotMeta(autoSaveData()).label,
            slots[0].textContent.includes('重开第 3 天'),slots[0].textContent.includes('10,000,000'),
            slots[1].textContent.includes('第 1 天')&&!slots[1].textContent.includes('重开'),
            idleHTML().includes('重开第 3 天'),idleTipsHTML().includes('重开第 3 天'),
            dayLabel(state,1).full,dayLabel(state,17).full,dayLabel(state,18).full];
        }"""),['重开第 3 天',3,'重开第 3 天',True,True,True,True,True,'第 1 天','重开第 1 天','重开第 2 天'])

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

    def test_order_software_and_install_matrix(self):
        self.prepare_street(38)
        stats=self.js((ROOT/'tests/order-sim.js').read_text())
        self.assertGreaterEqual(stats['software'],85,stats)
        self.assertEqual(stats['orders'],448)
        self.assertEqual(stats['stories'],10)
        self.assertEqual(set(stats['classes']),{'办公机','游戏机','工作机'})
        self.assertGreaterEqual(len(stats['types']),20,stats)
        self.assertGreater(stats['combined'],20,stats)
        self.assertGreater(stats['services'],0,stats)
        for plan in ('flag','value'):
            self.assertGreater(stats['flags'].get(plan,0),0,stats)

    def test_product_series_and_job_filters(self):
        self.prepare_street(120)
        self.assertTrue(self.js("""()=>{
          const tier=(cat,name)=>MAP[cat].find(x=>x.n===name)?.tier;
          return tier('psu','海韵 PRIME 650W')==='flag'&&tier('psu','海韵 FOCUS GX 650W')==='high'
            &&tier('psu','长城 HOPE650')==='budget'&&tier('psu','长城 GX+ 650W')==='mid'
            &&tier('ram','光威 天策 DDR5 6000 16G 单条')==='budget'
            &&tier('ram','光威 龙武弈 DDR5 6000 16G 单条')==='mid'
            &&tier('ram','光威 神武RGB DDR5 6000 16G 单条')==='high'
            &&tier('mb','微星 MAG B650M MORTAR WIFI')==='high'
            &&tier('mb','华硕 TUF GAMING B650M-PLUS WIFI')==='mid'
            &&tier('mb','铭瑄 MS-Challenger B650M-K WIFI')==='budget'
            &&tier('cpu','Intel Core i7-2600K')==='flag'&&tier('cpu','Intel Core i3-14100')==='budget'
            &&tier('gpu','NVIDIA GeForce GTX 1080 Ti')==='flag'
            &&tier('gpu','NVIDIA GeForce RTX 4060')==='mid';
        }"""))
        self.js("""()=>{
          state.jobs=[];state.activeId=null;state.cash=98000;
          const r=rngFrom(5909);window.profiles={};
          for(let i=0;i<100&&!(profiles.value&&profiles.flag);i++){
            for(const j of WCEconomy.regular(state,state.day,6,r)){
              if(j.linePlan&&!j.ultra&&!j.gpuPref&&!profiles[j.linePlan])profiles[j.linePlan]=j;
            }
          }
          window.selectPlan=k=>{
            const j=profiles[k];j.status='taken';state.jobs=[j];state.activeId=j.id;
            state.benches[j.id]=build=newBuild();state.panel='shop';curCat='psu';
            filt=defaultFilt();filt.q='650';mViewSet('docs',true);renderAll();
          };
          selectPlan('flag');
        }""")
        self.p.set_viewport_size({"width":320,"height":653})
        self.p.locator('#bySeries').click()
        self.assertTrue(self.js("""()=>{
          const rows=currentList(),mini=document.getElementById('tbMini');
          return rows.length>=2&&rows.every(x=>x.tier==='flag'&&x.p>0)
            &&!document.querySelector('#shopList .buy.u')&&mini.closest('header')!=null
            &&getComputedStyle(mini).position==='static'&&document.documentElement.scrollWidth<=innerWidth+1;
        }"""))
        self.p.locator('#bySeries').click()
        self.assertTrue(self.js("currentList().some(p=>p.tier==='budget')"))
        self.js("selectPlan('value')")
        self.p.locator('#bySeries').click()
        self.assertTrue(self.js("""()=>{
          const rows=currentList();
          return rows.some(p=>p.tier==='mid')&&rows.some(p=>p.tier==='budget')
            &&rows.every(p=>['mid','budget'].includes(p.tier));
        }"""))
        self.p.locator('#fpHead').click()
        self.p.locator('[data-series=flag]').click()
        self.assertTrue(self.js("currentList().length>0&&currentList().every(p=>p.tier==='flag')&&!seriesFilterOn()"))
        self.p.locator('#leftBody [data-cat=cpu]').click()
        self.assertTrue(self.js("!document.getElementById('bySeries')&&!filt.series.length"))

    def test_series_contracts_are_independent_of_performance_and_condition(self):
        self.prepare_street(35)
        self.assertTrue(self.js("""()=>{
          const j={id:'value1',cat:'办公机',name:'接单电脑',sw:'WPS',level:'m',linePlan:'value',
            status:'taken',tight:true,grade:'low',igOnly:true,target:{cs:2000,ts:0,ram:8},
            partBudget:980,labor:160,extra:['主板、电源、散热选入门或主流']};
          state.jobs=[j];state.activeId=j.id;state.benches[j.id]=build=newBuild();
          const a=WCEconomy.quote({...j,linePlan:null}),q=WCEconomy.quote(j);
          if(!a||!q||a===q)return false;
          for(const it of q.items){
            if(it.cat==='cooler')build.paste=true;
            if(placePart(it.cat,it.part,it.price,it.shop,null,uidSeq++)!=='ok')return false;
          }
          if(checks().some(c=>!c.ok))return false;
          const old=build.psu.part;
          build.psu.part={...P.find(x=>x.n==='海韵 PRIME 650W'),tier:'budget',p:1};
          const blocked=checks().find(c=>!c.ok&&c.contract&&c.m.includes('性价比单的电源'));
          if(!blocked||orderIssues({...j,linePlan:null}).length)return false;
          const fakeOld={grade:'high'},fresh={grade:'high',linePlan:'flag'};
          if(!WCSeries.issue(fakeOld,'psu',build.psu.part)||WCSeries.issue(fresh,'psu',build.psu.part))return false;
          const money=state.cash;
          deliver();
          const unchanged=job()===j&&state.cash===money;
          build.psu.part=old;
          return unchanged&&checks().every(x=>x.ok);
        }"""))

    def test_print_order_legacy_quote_and_plain_language(self):
        self.prepare_street(2)
        self.assertEqual(self.js("""()=>{
          const j={...buildStoryJob(STORY[3]),partBudget:1850,newOnly:true,tight:false,
            sw:'财务 ERP（用友 / 金蝶）',target:{ts:0,cs:4000,ram:8},status:'taken',extra:['只要全新件']};
          delete j.use;delete j.atCost;
          j.labor=300;
          state.jobs=[j];state.dayTotal=1;state.activeId=j.id;
          state.benches[j.id]=build=newBuild();
          const q=WCEconomy.quote(buildStoryJob(STORY[3]));
          const put=x=>placePart(x.cat,x.part,x.price,x.shop,null,uidSeq++);
          put(q.items[0]);const cash=state.cash,uid=build.case.uid;
          const data=JSON.parse(JSON.stringify({state,build}));
          applyState(data.state,data.build);
          for(const x of q.items.slice(1)){
            if(x.cat==='cooler')build.paste=true;
            if(put(x)!=='ok')throw Error(x.part.n);
          }
          renderAll();
          const visible=jobsHTML()+mobileBar.innerText;
          return [job().partBudget,job().status,job().newOnly,job().target.cs,cash===state.cash,
            build.case.uid===uid,job().sw,!!build.gpu1,inspection(job()).every(x=>x.ok||x.soft),
            /Cinebench|3DMark|只要全新|财务 ERP/.test(visible),WCOrders.trial(job())];
        }"""),[1850,'taken',False,2000,True,True,'WPS 表格 / 开票打印',False,True,False,'打开月账表，试打一张发票'])
        self.assertFalse(self.js('!!job().atCost'))
        self.js('deliver()')
        self.assertEqual(self.js('[state.done.at(-1).budget,state.done.at(-1).labor]'),[1850,300])
        self.p.locator('#mask.receipt-open.on').wait_for()
        receipt=self.p.locator('#mBody').inner_text()
        self.assertIn('开票打印',receipt)
        self.assertIn('试机通过',receipt)
        self.assertNotRegex(receipt,r'Cinebench|3DMark|\b(?:TS|CB)\b')

    def test_chenmo_software_matches_starter_and_every_offer(self):
        self.prepare_street(1)
        self.js("""()=>{
          const old=chenmoStarterPC();
          state.customers['陈默'].machine=old;
          delete state.story.done.c3d1;
          const j=Object.assign(buildStoryJob(STORY[13]),{id:'CG1',deadline:null,dueDay:null,bornDay:17});
          state.jobs=[j];state.dayTotal=1;state.activeId=null;
          acceptJob(j.id);
        }""")
        self.assertEqual(self.js("""()=>{
            const j=job(),s=WCOrders.programs(j)[0],t=s.r;
            return [j.sw,j.level,j.dedicated,j.partBudget,j.labor,WCOrders.softwareLevel(j),
              JSON.stringify(j.target)===JSON.stringify(WCOrders.requirements([s],j.level).target),
              [2,13].every(d=>STORY[d].job.sw===s.n&&STORY[d].job.level==='r'),
              STORY[4].job.sw===s.n&&STORY[4].job.level==='m'&&s.m.ts<t.ts,
              !j.diskMin&&!j.solidMin,part('cpu').cs>=t.cs,ramTotal()>=t.ram];
        }"""),['《英雄联盟》','r',True,550,50,'流畅游玩',True,True,True,True,True,True])
        for selector in ['#jobInfo','#mobileBar']:
            info=self.p.locator(selector).text_content()
            self.assertIn('流畅游玩',info)
            self.assertIn('《英雄联盟》',info)
            self.assertNotIn('CS2',info)
        self.js("""()=>{
          state.panel='soft';mViewSet('docs',true);renderAll();
        }""")
        self.p.locator('.sw-used .hd').click()
        self.assertEqual(self.p.locator('.sw-used .nm').inner_text(),'《英雄联盟》')
        self.assertEqual(self.p.locator('.sw .requested').get_attribute('data-level'),'r')
        self.assertIn('流畅游玩',self.p.locator('.sw .requested').inner_text())
        self.assertIn('2,400',self.p.locator('.sw .requested').inner_text())
        self.assertIn('2,000',self.p.locator('.sw .requested').inner_text())
        self.assertNotIn('160G',self.p.locator('.sw .requested').inner_text())
        self.assertEqual(self.p.locator('.sw .nm').filter(has_text='《CS2》').count(),1)
        stats=self.js("""()=>{
          state.panel='shop';curCat='gpu';filt=defaultFilt();shopLimit=5000;renderAll();
          const j=job(),options=upgradeOptions(),cpu=part('cpu'),base=powerNeed();
          const key=(p,kind)=>p.n+'|'+kind;
          const seen=new Set([...document.querySelectorAll('#shopList [data-buy]')].map(b=>b.dataset.buy+'|'+b.dataset.kind));
          const r={tried:0,priced:0,bad:[],weak:0,unfit:0};
          for(const p of G){
            const enough=p.ts+cpuBonusTS(cpu)>=j.target.ts;
            const fits=p.len<=part('case').mg&&base+p.tbp<=part('psu').w&&enough;
            if(!enough)r.weak++;
            if(!fits)r.unfit++;
            if(!!options.fits(p)!==fits)r.bad.push('fit '+p.n);
            for(const [kind,price] of [['used',p.u],['new',p.p]]){
              const visible=seen.has(key(p,kind));
              if(visible!==!!(fits&&price!=null&&price<=550))r.bad.push('price '+p.n+' '+kind);
              if(visible)r.priced++;
            }
            if(!fits)continue;
            const res=placePart('gpu',p,p.u??p.p,'xianyu',null,'test'+r.tried++);
            const bad=inspection(j).filter(x=>!x.ok&&!x.soft);
            if(res!=='ok'||bad.length)r.bad.push([p.n,res,bad]);
            build.gpu1=null;
          }
          return r;
        }""")
        self.assertGreater(stats['tried'],5)
        self.assertGreater(stats['priced'],2)
        self.assertGreater(stats['weak'],0)
        self.assertGreater(stats['unfit'],0)
        self.assertFalse(stats['bad'],stats)
        self.assertTrue(self.js("""()=>{
          const o=upgradeOptions(),j=job(),offers=()=>[...document.querySelectorAll('#shopList [data-buy]')];
          for(const kind of ['new','used']){
            filt.cond=[kind];filt.price=['a'];renderShopList();
            const prices=G.filter(p=>o.fits(p)&&(kind==='new'?p.p:p.u)!=null&&(kind==='new'?p.p:p.u)<=300);
            if(offers().length!==prices.length||offers().some(b=>b.dataset.kind!==kind||
               !prices.some(p=>p.n===b.dataset.buy)))return false;
          }
          filt=defaultFilt();filt.price=['c'];renderShopList();bindShopList();
          if(offers().length||!document.getElementById('resetGpuFit'))return false;
          document.getElementById('toggleGpuFit').click();
          if(!offers().length||offers().some(b=>{
            const p=G.find(x=>x.n===b.dataset.buy);
            const price=b.dataset.kind==='new'?p.p:p.u;
            return price<=800||price>2000;
          }))return false;
          document.getElementById('toggleGpuFit').click();
          document.getElementById('resetGpuFit').click();
          return job()===j&&offers().length>0&&!filt.price.length&&!filt.allGpu;
        }"""))
        self.assertTrue(self.js("""()=>{
          const j=job(),o=upgradeOptions(), card=G.find(o.fits);
          build.gpu1={part:card,shop:'own',owner:j.id,paid:0};
          const rejected=()=>inspection(j).some(x=>!x.ok&&!x.soft);
          if(!rejected())return false;
          build.gpu1={part:card,shop:'xianyu',paid:10};
          if(rejected())return false;
          build.gpu2={...build.gpu1};
          if(!rejected())return false;
          build.gpu2=null;
          build.gpu1.part={...card,ts:j.target.ts-cpuBonusTS(part('cpu'))-1};
          if(!rejected())return false;
          deliver();
          return job()===j&&!state.story.done.c3d1&&result.textContent.includes('流畅游玩');
        }"""))

    def test_chenmo_legacy_contract_and_card_stay_on_bench(self):
        self.prepare_street(1)
        self.assertEqual(self.js("""()=>{
          const statuses=[];
          for(const storyId of ['c1d2','c3d1',null]){
            const j={...buildStoryJob(STORY[13]),storyId,id:storyId?'S'+storyId:'CG1',
              cat:'办公机',use:'esports',sw:'《英雄联盟》《CS2》',level:'m',target:{ts:1200,cs:3500,ram:8},
              status:'taken',gpuAdvance:88,partBudget:555,labor:55,diskMin:160,minVram:6};
            const st=JSON.parse(JSON.stringify(state));
            st.jobs=[j];st.activeId=j.id;st.dayTotal=1;st.cash=300;
            const b=chenmoStarterPC();
            b.gpu1={part:G.find(p=>p.ts>=2400&&p.tbp<=150),uid:'already-paid',paid:88,shop:'xianyu'};
            applyState(st,b);WCOrders.restore(j);
            statuses.push([job().sw,job().level,job().target.ts,job().target.cs,
              job().gpuAdvance,job().partBudget,job().labor,state.cash,build.gpu1.uid,totalCost(),
              !!job().diskMin,!!job().minVram,job().carry,job().status,job().dedicated]);
          }
          return statuses;
        }"""),[['《英雄联盟》','r',2400,2000,88,555,55,300,'already-paid',88,False,False,'陈默','taken',True]]*3)

    def test_multi_software_labels_and_shared_constraints(self):
        self.prepare_street(24)
        self.assertTrue(self.js("""()=>{
          const O=WCOrders;
          const pair={cat:'游戏机',...useSoftware(['OBS 1080p60 直播推流','《原神》'],'r')};
          const named=useSoftware('VS Code + Docker 编程');
          const cafe=buildStoryJob(STORY[16]);
          const vr=O.software([WCEconomy.vr],'r');
          return O.softwareLevel(pair)==='稳定推流 / 流畅游玩'&&O.programs(pair).length===2&&
            O.programs(named).length===1&&O.programs(named)[0].use==='code'&&
            pair.target.ts===6000&&pair.target.cs===14000&&pair.target.ram===16&&pair.minVram===6&&
            O.programs(cafe).length===2&&O.softwareLevel(cafe)==='流畅游玩'&&
            cafe.target.ts===6000&&cafe.target.cs===8000&&cafe.target.ram===16&&
            cafe.minVram===4&&cafe.solidMin===240&&!cafe.diskMin&&
            O.commonLevel(O.programs(pair),'k')==='r'&&
            O.equipment(STORY[7].job).some(x=>x.includes('同型号'))&&
            vr.vrHeadset&&vr.minMhz===3200&&vr.minPsu===650&&vr.minVram===12&&vr.solidMin===1000;
        }"""))
        self.assertTrue(self.js("""()=>{
          const O=WCOrders;
          const triple={cat:'游戏机',sw:'OBS 1080p60 直播推流 + 《英雄联盟》《CS2》',level:'r'};
          const old={...buildStoryJob(STORY[16]),sw:'《绝地求生》《CS2》网吧试玩',
            level:'m',target:{ts:7000,cs:6000,ram:16},partBudget:2400};
          for(let i=0;i<2;i++){O.restore(triple);O.restore(old);}
          state.jobs=[old];state.activeId=old.id;
          const html=softHTML();
          return O.programs(triple).length===3&&O.softwareLevel(triple)==='稳定推流 / 流畅游玩'&&
            O.programs(old).length===2&&O.softwareLevel(old)==='原单要求'&&
            old.target.ts===7000&&old.target.cs===6000&&old.partBudget===2400&&
            html.includes('沿用原约定')&&html.includes('7,000')&&html.includes('6,000')&&
            O.programs(old).every(a=>!softwareRows(a,old).includes('reqrow requested'));
        }"""))

    def test_software_lists_needs_without_suggesting_parts(self):
        self.prepare_street(33)
        rows=self.js("""()=>{
          const div=document.createElement('div');
          return SOFTWARE.map(s=>{
            div.innerHTML=softwareRows(s);
            return [s.n,div.textContent.trim(),div.querySelectorAll('.reqrow').length,
                    ['m','r','k'].filter(key=>s[key]).length];
          })
        }""")
        self.assertGreater(len(rows),30)
        self.assertTrue(any('VRChat' in name for name,*_ in rows))
        for name,text,count,levels in rows:
            with self.subTest(app=name):
                self.assertEqual(count,levels)
                self.assertIn('内存',text)
                self.assertIn('性能要求',text)
                self.assertNotRegex(text,r'参考搭配|参考配置|使用核显|Intel|AMD|Ryzen|GeForce|Radeon|RTX|GTX')

    def test_fault_replacement_and_order_software_switches(self):
        self.prepare_street(33)
        self.assertTrue(self.js("""()=>{
          const a=buildStoryJob(STORY[10]),b=buildStoryJob(STORY[3]);
          a.status=b.status='taken';state.jobs=[a,b];state.dayTotal=2;state.activeId=a.id;
          state.benches[a.id]=build=repairMachine(a);state.benches[b.id]=newBuild();
          const gpu=build.gpu1;
          if(!gpu?.faulty)return false;
          build.gpu1=null;build.cpu.part={...build.cpu.part,ig:1};
          if(!inspection(a).some(x=>x.m.includes('换上一张')))return false;
          deliver();
          if(!job()||!result.textContent.includes('换上一张'))return false;
          state.panel='soft';mViewSet('docs',true);renderAll();
          return true;
        }"""))
        self.p.locator('.sw[data-app="38"]').click()
        rows=self.p.locator('.sw.open .rows').inner_text()
        self.assertIn('内存',rows)
        self.assertIn('Cinebench',rows)
        self.assertNotRegex(rows,r'参考搭配|使用核显|Intel|Ryzen|GeForce|Radeon')
        self.p.locator('#mobileBar [data-sw="1"]').click()
        self.assertEqual(self.js("state.activeId"),'S3')

    def test_friends_pay_actual_cost_only_and_see_overruns(self):
        self.prepare_street(5)
        self.assertTrue(self.js("""()=>{
          const E=WCEconomy;
          for(const s of STORY.filter(Boolean).concat(SEVEN_STORY)){
            const j=buildStoryJob(s),fee=jobLabor(j),cost=j.partBudget-13.37;
            const check=E.settlement(j,cost,fee);
            const over=E.settlement(j,j.partBudget+21.5,fee);
            if(!j.atCost||fee<50||fee>200||check.income!==fee||check.parts!==cost||
               check.billed!==yuan(cost+fee)||over.income!==fee-21.5||over.over!==21.5)return false;
          }
          const bulk=E.bulkTerms(1200,3,true),regular=E.bulkTerms(1200,3);
          return E.settlement(bulk,3600,bulk.labor).income===300&&
            E.settlement(regular,3600,regular.labor).income<1260&&
            E.settlement({partBudget:600},200,300).income===700;
        }"""))
        self.js("""()=>{
          const j=buildStoryJob(STORY[3]);
          const q=WCEconomy.quote(j);
          j.status='taken';state.jobs=[j];state.activeId=j.id;
          state.benches[j.id]=build=newBuild();
          for(const x of q.items){
            if(x.cat==='cooler')build.paste=true;
            if(placePart(x.cat,x.part,x.price,x.shop,null,uidSeq++)!=='ok')throw Error(x.part.n);
          }
          j.partBudget=totalCost()-30;WCEconomy.post(state,-totalCost());
          renderAll();confirmDeliver();
        }""")
        self.assertIn('自付 ¥30',self.p.locator('#mBody').inner_text())
        self.assertIn('预计利润 ¥50',self.p.locator('#mBody').inner_text())
        self.p.locator('#mYes').click()
        self.p.locator('#mask.receipt-open.on').wait_for()
        self.assertEqual(self.js("""()=>{
          const d=autoSaveData().state, r=d.done.at(-1);
          return [d.cash,r.cost-r.budget,r.labor,r.income,r.rewardMoney];
        }"""),[18891,30,80,50,0])

    def test_repair_customers_bring_back_their_actual_build(self):
        self.prepare_street(12)
        self.assertTrue(self.js("""()=>{
          const run=(idx,cat)=>{
            const client=state.customers[STORY[idx].who];
            if(cat==='ram'){
              const q=WCEconomy.quote({newOnly:true,igOnly:true,target:{ts:0,cs:5000,ram:16}});
              client.machine=partsToBuild(q.items);client.machine.paste=true;
            }
            const old=client.machine;
            if(cat==='ram'){
              const kit=M.find(r=>r.mult===2&&r.m===old.mb.part.m&&r.cap===8&&cheapest(r)<1e9);
              if(!kit)throw Error('missing test kit');
              old.rams=[0,1].map(i=>({part:kit,uid:'previous',kitId:'pair',paid:50}));
              old.rams.push(null,null);
            }
            const before=JSON.stringify(old),j=buildStoryJob(STORY[idx]);
            if(!j.returnRepair)throw Error('missing repair '+idx);
            state.jobs=[j];state.dayTotal=1;state.activeId=null;acceptJob(j.id);
            if(totalCost()||build.cpu.part.n!==old.cpu.part.n||build.gpu1?.part.n!==old.gpu1?.part.n||
               !repairIssue(j)||JSON.stringify(old)!==before)return false;
            const row=cat==='ram'?build.rams[0]:build.psu;
            if(!row.faulty||row.owner!==j.id||row.part.n!==(cat==='ram'?old.rams[0]:old.psu).part.n)return false;
            removeSlot(cat==='ram'?'ram1':cat,true);
            if(!state.inv.some(x=>x.owner===j.id&&x.faulty))return false;
            const x=WCEconomy.stock()[cat].find(x=>x.part.n===row.part.n);
            if(!x||x.price>j.partBudget||placePart(cat,x.part,x.price,x.shop,null,uidSeq++)!=='ok')return false;
            if(inspection(j).some(x=>!x.ok&&!x.soft))return false;
            WCEconomy.post(state,-x.price);
            const cash=state.cash;save();
            const data=autoSaveData();applyState(data.state,data.build);
            if(inspection(job()).some(x=>!x.ok&&!x.soft))return false;
            deliver();
            const bill=state.done.at(-1),next=state.customers[j.client].machine;
            return state.cash===yuan(cash+x.price+j.labor)&&bill.income===j.labor&&
              bill.cost===x.price&&bill.rewardMoney===0&&ramCapacity(next.rams)===ramCapacity(old.rams)&&
              !next.psu.faulty&&!next.rams.some(x=>x?.faulty)&&!state.inv.some(x=>x.owner===j.id);
          };
          return run(8,'psu')&&run(9,'ram');
        }"""))

    def test_economy_story_budgets_and_active_legacy_orders(self):
        self.assertTrue(self.js("""()=>{
          const rows=STORY.filter(x=>x&&!x.job.repair&&!x.carry).map(buildStoryJob);
          return rows.every(j=>WCEconomy.quote(j)?.cost<=j.partBudget)
            &&rows.find(j=>j.storyId==='c1d4').partBudget===350
            &&rows.find(j=>j.storyId==='c1d4').minMhz===0;
        }"""))
        self.assertEqual(self.js("""()=>{
          state.day=18;state.story.flags={reopen:1,reopenDay:17,policeDone:1,robbery:1};
          const j=buildStoryJob(STORY[3]);
          state.jobs=[{...j,partBudget:1200,status:'taken'}, {...j,id:'S17',storyId:'c3d5',partBudget:2500}];
          state.activeId=j.id;state.benches[j.id]=build=newBuild();
          const b=MAP.mb.find(x=>x.s==='LGA1700'&&x.p>0);
          placePart('mb',b,b.p,'taobao',null,11);
          const data=JSON.parse(JSON.stringify({state,build}));
          applyState(data.state,data.build);
          return [job().partBudget>=WCEconomy.quote(job()).cost,job().status,
                  totalCost()===b.p,state.jobs[1].partBudget,state.cash];
        }"""),[True,'taken',True,2500,8000])

    def test_economy_unaccepted_quotes_and_overnight_commitments(self):
        self.assertEqual(self.js("""()=>{
          hideTitle();state.diff='486';state.day=38;state.tut.guideOff=true;state.cash=6200;
          state.story.flags={reopen:1,reopenDay:17,robbery:1,policeDone:1,repaid:1};
          const draft={...state.jobs[0],story:false,storyId:null,dailyOffer:true,labor:300,status:'open'};
          state.jobs=[{...draft,id:'walkin',dueDay:38},{...draft,id:'fresh',dueDay:40},
            {...draft,id:'promise',dueDay:40},{...draft,id:'late',dueDay:38}];
          state.dayTotal=4;
          acceptJob('promise');acceptJob('late');
          const closing=WCEconomy.closing(state);
          return [closing.carry.map(j=>j.id),closing.expired.map(j=>j.id),closing.penalty];
        }"""),[['promise'],['late'],150])
        self.js('btnClose.click()')
        self.assertIn("150",self.p.locator("#dayCard").inner_text())
        self.js("daySkip.click()")
        self.p.wait_for_function("state.day===39")
        self.assertTrue(self.js("""()=>{
          const d=autoSaveData();applyState(d.state,d.build);
          const j=state.jobs.find(x=>x.id==='promise');
          return state.cash===6050&&state.rep.log.length===1&&state.rep.bad===1&&j.acceptedDay===38
            &&!state.jobs.some(x=>['fresh','late','walkin'].includes(x.id))
            &&jobsHTML().includes('继续施工')&&!jobsHTML().includes('data-reject="promise"');
        }"""))
        self.assertEqual(self.js("""()=>{
          const s=state;
          s.jobs=[{id:'x',dailyOffer:true,status:'open',dueDay:39}];
          return WCEconomy.closing(s);
        }"""),{'expired':[],'carry':[],'penalty':0})

    def test_economy_ledger_and_loan_across_reload(self):
        self.assertEqual(self.js("""()=>{
          state.diff='486';state.day=31;state.story.flags={reopen:1,reopenDay:17,policeDone:1,robbery:1};
          state.rent={month:15000,util:1000,tax:2000,lastDay:0};
          state.debt2={remain:30000,rate:.05,periods:12,paid:0,monthly:2500};
          const e=WCEconomy;
          state.cash=8000;e.settle(state);debtDue();
          return [state.cash,e.bill(state).days,e.bill(state).total,debtPaid()];
        }"""),[8000,16,20625,False])
        self.assertEqual(self.js("""()=>{
          state.cash=22000;state.day=44;debtDue();
          const before=debtPaid();
          state.day=47;state.cash=15000;window.__ARC.settleDay();save();
          const d=autoSaveData();applyState(d.state,d.build);
          window.__ARC.settleDay();
          const first=[before,state.cash,state.arrears,state.debt2.paid,state.debt2.remain,WCEconomy.bill(state).total];
          state.day++;state.cash+=10000;window.__ARC.settleDay();
          return [first,state.cash,state.arrears,state.debt2.paid];
        }"""),[[False,1200,6825,1,27500,20615],4375,0,1])
        self.assertEqual(self.js("""()=>{
          state.rent.lastDay=31;state.day=51;state.hireN=2;
          const next=WCEconomy.bill(state);
          state.earlyStaff=2;state.hireN++;
          return [next.days,WCEconomy.hiredIncome(state)];
        }"""),[10,2310])

    def test_economy_zero_cash_can_reopen_with_service(self):
        self.js("""()=>{
          hideTitle();state.diff='486';state.day=18;state.cash=0;state.tut.guideOff=true;
          state.story.flags={reopen:1,reopenDay:17,robbery:1,policeDone:1};
          Object.assign(state.story.done,{c1d1:1,c1d2:1,c3d1:1});
          state.jobs=makeJobs(state.date,state.day);state.dayTotal=state.jobs.length;
          acceptJob(state.jobs.find(j=>j.dailyOffer&&j.repair?.fault==='os').id);
        }""")
        self.assertEqual(self.js("[job().repair.fault,job().partBudget,totalCost(),state.cash]"),['os',0,0,0])
        self.js("doRepairFix(job().id,'os');deliver()")
        self.assertEqual(self.js("[state.cash,state.todayIn,state.done.at(-1).income]"),[180,180,180])

    def test_economy_life_panel_works_on_small_screens(self):
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          hideTitle();state.diff='mogu';state.day=30;state.cash=7000;state.tut.guideOff=true;
          state.story.flags={reopen:1,reopenDay:17,robbery:1,policeDone:1};
          state.rent={month:5000,util:1000,lastDay:0};
          openLife();
        }""")
        self.assertIn('6,000',self.p.locator('.cash-plan').inner_text())
        self.p.locator(".life-group summary").first.click()
        self.assertTrue(self.js("""()=>mBody.scrollWidth<=mBody.clientWidth+1
          &&mYes.getBoundingClientRect().bottom<=innerHeight"""))
        self.p.locator('[data-buy-life="car:bike"]').click()
        self.assertEqual(self.js("state.cash"),7000)
        self.p.locator("#mYes").click()
        self.assertEqual(self.js("[state.cash,state.life.car,state.todayOut]"),[4200,'bike',2800])
        self.assertFalse(self.js("mask.classList.contains('life-open')"))

    def test_economy_igpu_contract_and_flagship_requirements(self):
        self.assertTrue(self.js("""()=>{
          hideTitle();state.day=52;state.tut.guideOff=true;
          state.story.flags={reopen:1,reopenDay:17,robbery:1,policeDone:1};
          const j={id:'tabs',client:'客户',name:'收银机',sw:'Chrome 同时 30 标签',cat:'办公机',
            target:{ts:300,cs:8000,ram:16},igOnly:true,partBudget:1250,labor:300,status:'taken'};
          state.jobs=[j];state.activeId=j.id;state.benches[j.id]=build=newBuild();
          const q=WCEconomy.quote(j);
          for(const x of q.items){
            if(x.cat==='cooler')build.paste=true;
            if(placePart(x.cat,x.part,x.price,x.shop,null,uidSeq++)!=='ok')return false;
          }
          if(build.gpu1||!part('cpu').ig||checks().some(c=>!c.ok)||totalCost()>j.partBudget)return false;
          if(!planPart('gpu',G[0]).error)return false;
          j.igOnly=false;j.gpuPref='amd';
          deliver();
          if(!job()||state.cash!==8000||!result.textContent.includes('AMD'))return false;
          j.gpuPref=null;j.newOnly=true;
          if(!checks().some(c=>c.contract&&c.m.includes('全新')))return false;
          const flag={...j,cat:'游戏机',tier:2,grade:'high',minMhz:6000,
            target:{ts:30445,cs:19539,ram:32},newOnly:true,ultra:true,gpuPref:'nvidia'};
          const f=WCEconomy.quote(flag);
          if(!f||f.items.some(x=>x.shop!=='taobao'))return false;
          state.jobs=[flag];build=newBuild();
          for(const x of f.items){
            if(x.cat==='cooler')build.paste=true;
            if(placePart(x.cat,x.part,x.price,x.shop,null,uidSeq++)!=='ok')return false;
          }
          return part('gpu1').ts>=48000&&part('cooler').rad>0&&!checks().some(c=>!c.ok);
        }"""))

    def test_economy_rework_fee_in_receipt_and_cash(self):
        self.assertEqual(self.js("""()=>{
          hideTitle();state.day=52;state.tut.guideOff=true;
          state.story.flags={reopen:1,reopenDay:17,robbery:1,policeDone:1};
          const j={id:'rep',client:'客户',name:'账目机',sw:'财务',cat:'办公机',status:'taken',
            target:{ts:0,cs:3500,ram:8},partBudget:500,labor:250};
          state.jobs=[j];state.activeId=j.id;state.benches[j.id]=build=newBuild();
          const q=WCEconomy.quote(j);
          for(const x of q.items){
            if(x.cat==='cooler')build.paste=true;
            placePart(x.cat,x.part,x.price,x.shop,null,uidSeq++);
          }
          j.target.cs=totalScore().cs+100;
          state.cash-=q.cost;state.todayOut+=q.cost;
          const random=Math.random;Math.random=()=>0;
          try{deliver();}finally{Math.random=random;}
          const r=state.done.at(-1);
          return [r.caught,r.compensation,r.income===600-q.cost,state.cash===8000+r.income,
                  state.todayOut===q.cost+150,state.rep.bad];
        }"""),[True,150,True,True,True,1])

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
        self.assertEqual(self.js("autoSaveData().state.journal.total"), 1)

    def prepare_street(self,day=4):
        self.p.set_viewport_size({"width":390,"height":844})
        self.js("""d=>{
          hideTitle();document.body.classList.add('no-motion');
          state.day=d+16;state.date='2027-01-07';state.tut.guideOff=state.tut.hidden=true;
          state.story.flags={opening:1,robbery:1,policeDone:1,reopen:1,reopenDay:17,
            day3end:1,plot_mojie15:1,repaid:true,plot_mojie27:1,plot_mojie30:1};
          STORY.filter(Boolean).forEach(x=>state.story.done[x.id]=true);
          state.diff='486';state.cash=18841;state.jobs=[];state.dayTotal=0;state.done=[];
          __GRAMO.G().intro=1;__GRAMO.sync();state.tut.done.close=true;
          const old=chenmoStarterPC();
          old.gpu1={part:MAP.gpu.find(g=>g.ts>=2400&&g.tbp<160),paid:120};
          state.customers['陈默']={name:'陈默',day:17,machine:old};
          state.customers['周芹']={name:'周芹',day:18,machine:chenmoStarterPC()};
          state.panel='jobs';mViewSet('docs',true);renderAll();save();
        }""",day)

    def finish_street_scene(self):
        self.p.locator('#plotEvent').wait_for()
        self.js("()=>{const old=plotEvent;for(let i=0;i<125;i++)old.click()}")
        self.p.wait_for_function("!document.getElementById('plotEvent') || !document.getElementById('plotEvent').style.opacity")

    def test_people_visit_locks_and_overdue_letters(self):
        self.prepare_street(6)
        self.assertEqual(self.js("WCPeople.mail(state).length"), 0)
        self.js("state.day++;renderAll()")
        self.assertEqual(self.js("WCPeople.mail(state).map(x=>x.ep.key)"), ["seat"])
        self.js("delete state.story.done.g5;state.day=136;renderAll()")
        self.assertFalse(self.js("!!WCPeople.invitation(state,'needle')"))
        self.js("state.story.done.g5=true")
        self.assertEqual(self.js("WCPeople.mail(state).length"), 5)
        self.assertEqual(self.js("""()=>{
          const p=WCPeople,b=state.journal;
          const modes=p.people.map(person=>{
            const ep=person.chapters.find(c=>c.routes);
            if(ep.index)b.completed[person.chapters[0].key]={day:state.day-4};
            const offers=[0,1].map(i=>p.invitation(state,ep.key,i).offer);
            return offers.every(({job,ref},i)=>job.visitChoice===i&&job.visitMode===ep.routes[i].task&&
                         ref.cost<=job.partBudget&&job.ownerKey===ep.ownerKey);
          });
          return modes;
        }"""), [True]*5)
        self.js("state.journal.completed.pencil={day:state.day,choice:1}")
        self.assertFalse(self.js("!!WCPeople.invitation(state,'proof')"))
        self.js("state.day+=3;state.journal.pending={id:'seat'}")
        self.assertEqual(self.js("WCPeople.mail(state).length"), 0)
        self.js("state.journal.pending=null")
        self.assertEqual(self.js("WCPeople.invitation(state,'proof').offer.job.visitChoice"), 1)
        self.assertFalse(self.js("!!WCPeople.invitation(state,'lamp')"))
        self.assertEqual(self.js("""()=>{
          const completed={quiet:{}};
          for(const ep of WCPeople.chapters)completed[ep.key]={};
          return [...new Set(WCPeople.unlocked({completed}))].sort();
        }"""), ["butter","cafe","call","chenmo","dad","mojie","record","soda","trace","vr"])

    def test_mojie_personal_order_has_one_notification(self):
        self.prepare_street(28)
        self.assertEqual(self.js("WCJournal.invitations()[0].key"), "still")
        self.js("openHistory('people')")
        self.assertEqual(self.p.locator('#bookPage [data-letter=quiet]').count(), 1)
        count = self.js("WCPeople.mail(state).length")
        self.assertEqual(self.p.locator('[data-book=people]').inner_text(), '人物 '+str(count+1))
        self.p.locator('#mYes').click()
        self.p.wait_for_function("!mask.classList.contains('on')&&!mask.__closing")
        self.js("""()=>{
          for(const ep of WCScreening.episodes.filter(x=>x.day<28))
            state.journal.completed[ep.key]={day:state.day-1};
          renderAll();openHistory('people');
        }""")
        self.assertEqual(self.js("WCJournal.invitations()[0].key"), "quiet")
        self.assertEqual(self.p.locator('[data-book=people]').inner_text(), '人物 '+str(count))
        self.assertEqual(self.p.locator('#bookPage [data-letter=quiet]').count(), 1)

    def test_mojie_headset_requires_one_capable_card(self):
        self.prepare_street(28)
        out=self.js("""()=>{
          const {job:j,ref}=WCReturnJobs.plan(state,WCScreening.episodes.find(ep=>ep.key==='quiet'));
          j.id='V44-1'; // Assigned when the order is accepted, before parts enter the bench.
          const E=WCEconomy,b={m2:[],sata:[]};
          for(const row of ref.items){
            if(row.cat==='disk')b.m2.push(row);
            else b[row.cat==='gpu'?'gpu1':row.cat]=row;
          }
          const check=patch=>WCReturnJobs.issues(j,{...b,...patch},state).join(',');
          const pick=n=>E.stock().gpu.find(x=>x.part.n===n);
          const weak=pick('NVIDIA GeForce RTX 4060');
          return {spec:[j.target.cs,j.target.ts,j.target.ram,j.minMhz,j.minPsu,j.solidMin,j.minVram],
            budget:ref.cost<=j.partBudget,good:check({}),bad:check({cpu:{part:{s:'LGA2011-3'}},
              psu:{part:{w:600}},cooler:{part:{cap:120}},m2:[]}),
            dual:check({gpu1:weak,gpu2:b.gpu1}),none:check({gpu1:null}),
            alt:check({gpu1:pick('NVIDIA GeForce RTX 3060 12G')})};
        }""")
        self.assertEqual(out['spec'],[11000,8900,32,3200,650,1000,12])
        self.assertTrue(out['budget'])
        self.assertEqual([out['good'],out['alt']],['',''])
        for hint in ('CPU','650W','150W','1000G'):
            self.assertIn(hint,out['bad'])
        self.assertIn("双卡不能叠加显存",out['dual'])
        self.assertIn("独立显卡",out['none'])

    def test_figure_shop_voice_and_narration(self):
        self.prepare_street(7)
        self.js("state.story.done.g5=true;openLife()")
        self.p.locator('[data-figure-shop]').click()
        self.p.locator('#plotEvent').wait_for()
        for page in range(1, 14):
            if page == 4:
                self.assertIsNone(self.js("WCAudio.status.voice"))
                self.assertIn('某菇掀开盒盖',self.js('galText.textContent'))
            else:
                key = f"people_mini_after_{page:02d}"
                self.p.wait_for_function("k=>WCAudio.status.voice===k",arg=key,timeout=5000)
                self.assertTrue(self.js("""key=>{
                    const line=WC_VOICES.find(r=>r.id===key);
                    return galWho.textContent===line.who && galText.textContent.replaceAll('\\n','')===line.text;
                }""",key), key)
            self.js('plotEvent.click()')
        self.p.locator('#figureView').wait_for()
        self.assertEqual(self.js('[WCAudio.status.voice,state.cash]'),[None,18841])

    def test_figure_shop_intro_and_replay(self):
        self.prepare_street(7)
        self.js("""()=>{
          delete state.story.done.g5;
          window.DecompressionStream=undefined;
          openLife();WCFigure.open(state);
        }""")
        self.assertEqual(self.p.locator('#figureView,[data-figure-shop]').count(),0)
        self.js("state.gramo.shop7=1;openLife()")  # Also works for an older save with the contact.
        self.p.locator('[data-figure-shop]').click()
        self.p.locator('#plotEvent').wait_for()
        self.assertIn('某菇', self.p.locator('#plotEvent').inner_text())
        self.assertTrue(self.js("!state.journal.completed.mini"))
        self.finish_street_scene()
        self.p.locator('#figureView').wait_for()
        self.assertEqual(self.js("[state.cash,!!state.life.figures,state.journal.completed.mini.day]"),
                         [18841, False, 23])
        self.assertIn('mini',self.js('WCPeople.unlocked(state.journal)'))
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.p.locator('[data-figure-shop]').click()
        self.assertTrue(self.p.locator('#figureView').is_visible())
        self.assertEqual(self.p.locator('#plotEvent').count(),0)
        self.p.locator('#figureView [data-back]').click()
        self.js("openHistory('people')")
        self.assertEqual(self.p.locator('#bookPage [data-figure]').count(),0)
        self.p.locator('[data-memory=mini]').click()
        self.p.wait_for_function("WCAudio.status.voice==='people_mini_after_01'",timeout=5000)
        self.finish_street_scene()
        self.p.locator('#mask.on [data-memory=mini]').wait_for()
        self.assertEqual(self.p.locator('#figureView').count(),0)
        self.assertEqual(self.js("[state.cash,!!state.life.figures]"),[18841,False])
        self.p.locator('[data-photo=mini]').click()
        self.assertTrue(self.js("document.querySelector('#photoView img').src===WCPeople.picture('mini')"))

    def test_people_figure_unlocks_and_fallback(self):
        self.prepare_street(7)
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          window.DecompressionStream=undefined;state.story.done.g5=true;
          state.journal.completed.mini={day:state.day};state.journal.figurine='pilot';
          state.todayOut=9;state.cash=48799.99;
          openPcDesk();
        }""")
        self.assertEqual(self.p.locator('.pd-figure').count(),0)  # No free display from a stray key.
        self.js("closePcDesk();openLife()")
        self.p.locator('[data-figure-shop]').click()
        self.assertEqual(self.p.locator('#figureView [data-suit]').count(),2)
        self.assertTrue(self.p.locator('#figureView canvas').is_hidden())
        self.assertTrue(self.p.locator('#figureView [data-place]').is_hidden())
        self.assertTrue(self.p.locator('#figureView [data-buy-figure]').is_disabled())
        self.assertIn('0.01', self.p.locator('[data-buy-figure]').inner_text())
        self.js("document.querySelector('#figureView [data-place]').click()")
        self.assertEqual(self.js('state.journal.figurine'),'pilot')
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.js("""()=>{
          const b=state.journal;
          b.completed.lamp={day:state.day};b.completed.quiet={day:state.day};
          state.cash=228800;WCFigure.open(state,'vr');
        }""")
        self.assertEqual(self.p.locator('#figureView [data-suit]').count(),4)
        self.p.locator('#figureView [data-suit=lamp]').click()
        self.p.wait_for_function("document.querySelector('#figureView .fig-stage img').naturalWidth>0")
        self.p.locator('[data-buy-figure]').click()
        self.assertIn('还剩 ¥0',self.p.locator('.fig-confirm').inner_text())
        self.assertTrue(self.p.locator('.fig-confirm aside').is_visible())
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.assertTrue(self.p.locator('#figureView').is_visible())
        self.p.locator('[data-buy-figure]').click()
        self.p.locator('[data-cancel]').click()
        self.assertEqual(self.js('[state.cash,state.todayOut]'),[228800,9])
        self.p.locator('[data-buy-figure]').click()
        self.js("state.cash=228799.99;document.querySelector('[data-pay]').click()")
        self.assertEqual(self.js('[state.cash,state.todayOut,!!state.life.figures]'),[228799.99,9,False])
        self.js("state.cash=228800")
        self.p.locator('[data-suit=vr]').click()
        self.p.locator('[data-suit=lamp]').click()
        self.p.locator('[data-buy-figure]').click()
        self.js("()=>{const btn=document.querySelector('[data-pay]');btn.click();btn.click()}")
        self.assertEqual(self.js('[state.cash,state.todayOut,state.life.figures]'),[0,228809,{"lamp":True}])
        self.assertTrue(self.p.locator('.fig-ticket').is_visible())
        self.assertIn('2027-01-07',self.p.locator('.fig-ticket').inner_text())
        self.p.locator('#figureView [data-display]').click()
        self.assertEqual(self.js('JSON.parse(localStorage.getItem(SAVE)).state.journal.figurine'),'lamp')
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.assertIn('1 / 4',self.p.locator('[data-figure-shop]').inner_text())
        self.assertIn('现金 ¥0',self.p.locator('.life-shop').inner_text())
        self.js("()=>{state=JSON.parse(localStorage.getItem(SAVE)).state;openPcDesk()}")
        self.p.locator('.pd-figure').click()
        self.assertTrue(self.p.locator('#figureView [data-buy-figure]').is_hidden())
        self.assertIn('桌面收起',self.p.locator('#figureView [data-place]').inner_text())
        self.p.locator('#figureView [data-place]').click()
        self.assertEqual(self.p.locator('.pd-figure').count(),0)
        self.assertEqual(self.js('[state.cash,state.todayOut]'),[0,228809])
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.assertFalse(self.p.locator('#figureView').count())

    def test_figure_static_sample_then_unique_cards_and_album(self):
        self.prepare_street(52)
        self.js("""()=>{
          state.story.done.g5=true;
          state.cash=505200;state.todayOut=0;
          for(const key of ['mini','quiet','lamp'])state.journal.completed[key]={day:state.day};
          window.loads=[];
          const pack=WCAssets.pack;
          WCAssets.pack=path=>{if(path.includes('/figure'))loads.push(path);return pack(path)};
          openLife();
        }""")
        p=self.p
        p.locator('[data-figure-shop]').click()
        for suit in ('lantern','vr','lamp','pilot'):
            p.locator(f'[data-suit="{suit}"]').click()
            self.assertTrue(p.locator('#figureView canvas').is_hidden())
            self.assertTrue(p.locator('#figureView [data-zoom]').is_hidden())
            self.assertTrue(p.locator('#figureView .fig-strip').is_hidden())
            self.assertTrue(p.locator('#figureView .fig-actions').is_hidden())
            self.assertTrue(p.locator('#figureView [data-card]').is_hidden())
        self.assertEqual(self.js('loads'),[])
        cards=set()
        for i,(suit,price) in enumerate([('pilot',48800),('vr',138800),('lamp',228800),('lantern',88800)]):
            p.locator(f'[data-suit="{suit}"]').click()
            self.assertTrue(p.locator('#figureView canvas').is_hidden())
            self.assertFalse(p.locator('#figureView .fig-ticket').is_visible())
            self.assertIn(f'¥{price:,}',p.locator('[data-buy-figure]').inner_text())
            p.locator('[data-buy-figure]').click()
            p.locator('[data-pay]').click()
            p.locator('.fig-ticket').wait_for()
            p.wait_for_function("!document.querySelector('.fig-strip [role=status]').textContent.includes('正在')")
            self.assertEqual(self.js("!!state.journal.completed.quartet"),i==3)
            self.assertEqual(p.locator('[data-family]').is_visible(),i==3)
            cards.add(p.locator('.fig-ticket p').inner_text())
            if i==3:
                p.locator('[data-family]').click()
                self.assertTrue(self.js("document.querySelector('#photoView img').src===WCPeople.picture('quartet')"))
                p.locator('.photo-use').click()
                self.assertEqual(self.js('__WC_BACK()'),'closed')
            self.assertEqual(self.js('__WC_BACK()'),'closed')
            self.assertTrue(p.locator('[data-card]').is_visible())
            p.locator('[data-card]').click()
            p.locator('[data-keep]').click()
        self.assertEqual(len(cards),4)
        self.assertEqual(self.js('[state.cash,state.todayOut,state.journal.wallpaper]'),[0,505200,'quartet'])
        self.assertTrue(self.js("WCPeople.unlocked(JSON.parse(localStorage.getItem(SAVE)).state.journal).includes('quartet')"))
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.assertIn('全套收藏',p.locator('[data-figure-shop]').inner_text())

    def test_nocturne_purchase_and_reload(self):
        self.prepare_street(52)
        p=self.p
        p.set_viewport_size({'width':320,'height':568})
        self.js("""()=>{
          const b=state.journal;
          for(const key of ['mini','quiet','lamp'])b.completed[key]={day:state.day};
          state.story.done.g5=true;state.cash=188799;state.todayOut=20;
          state.life.figures={pilot:true,lantern:true,vr:true};
          const pack=WCAssets.pack;
          window.reads=[];
          WCAssets.pack=path=>{if(path.includes('nocturne.bin'))reads.push(path);return pack(path)};
          WCFigure.open(state,'nocturne');
        }""")
        self.assertTrue(p.locator('[data-buy-figure]').is_disabled())
        self.assertTrue(p.locator('#figureView canvas').is_hidden())
        self.assertTrue(p.locator('.fig-repertoire').is_hidden())
        self.assertTrue(p.locator('[data-concert]').is_hidden())
        self.assertTrue(p.locator('#figureView [data-zoom]').is_hidden())
        self.assertTrue(self.js("""Array.from(document.querySelectorAll('.fig-clothes button'))
            .every(btn=>btn.getBoundingClientRect().right<=innerWidth&&btn.scrollWidth<=btn.clientWidth+2)"""))
        self.js("WCFigure.close();state.cash=200000;WCFigure.open(state,'nocturne')")
        p.locator('[data-buy-figure]').click()
        self.assertIn('188,800',p.locator('.fig-confirm').inner_text())
        self.assertEqual(self.js('reads'),[])
        self.js("""()=>{const pay=document.querySelector('[data-pay]');pay.click();pay.click()}""")
        p.locator('.fig-ticket').wait_for()
        self.assertFalse(p.locator('[data-family]').is_visible())
        self.assertIn('某菇 · 夜曲',p.locator('.fig-ticket').inner_text())
        self.assertEqual(self.js('[state.cash,state.todayOut,state.life.figures.nocturne,!!state.journal.completed.quartet]'),
                         [11200,188820,True,False])
        p.locator('[data-display]').click()
        self.assertEqual(self.js("autoSaveData().state.journal.figurine"),'nocturne')
        self.assertEqual(self.js("reads"),['assets/nocturne.bin'])
        self.js("WCFigure.close()")
        p.reload()
        self.wait_ready()
        self.js("restoreSave(autoSaveData());openPcDesk()")
        self.assertIn('某菇',p.locator('.pd-figure').get_attribute('aria-label'))
        p.locator('.pd-figure').click()
        self.assertTrue(p.locator('#figureView [data-buy-figure]').is_hidden())
        self.assertEqual(self.js('[state.cash,!!state.journal.completed.quartet]'),[11200,False])

    def open_nocturne(self):
        self.prepare_street(52)
        if not self.js("!!document.createElement('canvas').getContext('webgl')"):
            self.skipTest("WebGL unavailable")
        self.js("""()=>{
          const make=WCNocturne.create;
          WCNocturne.create=bytes=>(window.mogu=make(bytes));
          state.story.done.g5=true;state.journal.completed.mini={day:state.day};
          state.life.figures={pilot:true,nocturne:true};
          WCFigure.open(state,'nocturne');
        }""")
        ready="!document.querySelector('.fig-strip [role=status]').textContent.includes('正在')"
        self.p.wait_for_function(ready)
        self.assertTrue(self.p.locator('#figureView canvas').is_visible())
        return ready

    def test_nocturne_performance_and_switch(self):
        ready=self.open_nocturne()
        result=self.js("""()=>{
          document.querySelector('[data-hold]').click();
          const head=mogu.root.getObjectByName('Head');
          const pos=head.geometry.getAttribute('position'),before=pos.array.slice();
          const clip=name=>{
            mogu.play(name);
            return [mogu.advance(410),mogu.advance(13000)];
          };
          const list=Object.keys(WCNocturneMotion.durations).map(name=>{
            if(name!=='concert')return clip(name);
            mogu.play(name);
            return [mogu.advance(410),mogu.advance(23600)];
          });
          mogu.dress();mogu.play('shy');mogu.advance(8000);
          return [list,head.material.uniforms.blush.value>.8,pos.array.some((v,i)=>v!==before[i]),
            pos.array.every(Number.isFinite)];
        }""")
        names='phones offer hide cheer turn bow orbit steps concert hello laugh startled shy'.split()
        self.assertEqual(result,[[[action,'idle'] for action in names],True,True,True])
        self.js("document.querySelector('[data-zoom]').click()")
        self.assertEqual(self.p.locator('#figureView [data-zoom]').inner_text(),'看唱片')
        self.js("document.querySelector('[data-suit=pilot]').click()")
        self.p.wait_for_function(ready)
        self.assertFalse(self.js('mogu.root.visible'))
        self.js("document.querySelector('[data-nocturne]').click()")
        self.assertTrue(self.js('mogu.root.visible'))
        self.js("document.querySelector('[data-group=\"2\"]').click()")
        self.assertEqual(self.p.locator('[data-act=laugh]').inner_text(),'浅笑')
        self.js('WCFigure.close()')
        self.assertEqual(self.p.locator('#figureView').count(),0)

    def test_nocturne_interruptions_and_joints(self):
        self.open_nocturne()
        summary=self.js("""()=>{
          const tap=s=>document.querySelector(s).click();
          tap('[data-hold]');
          const arm=mogu.root.getObjectByName('FoldedArms');
          const {realQ,dualQ}=arm.material.uniforms;
          const same=(i,j)=>realQ.value[i].equals(realQ.value[j]);
          mogu.dress();mogu.play('hello');mogu.advance(1440);
          const moves=!same(15,19)&&!same(15,31);
          const names=WCNocturneMotion.groups.flatMap(g=>Object.keys(g.items));
          const finite=()=>[...realQ.value,...dualQ.value].every(q=>q.toArray().every(Number.isFinite));
          let good=true;
          for(const key of names)for(const next of names){
            mogu.dress();mogu.play(key);
            mogu.advance(1000*WCNocturneMotion.durations[key]*.45);
            const last=realQ.value.map(r=>r.clone());
            mogu.play(next);mogu.advance(0);
            good=good&&finite()&&last.every((r,i)=>Math.abs(r.dot(realQ.value[i]))>.99999);
            mogu.advance(133);
            good=good&&finite();
          }
          mogu.dress();
          const cam=new THREE.OrthographicCamera(-.45,.45,.9,-.9,.01,9);
          cam.position.set(0,.88,3);
          cam.lookAt(0,.736,0);cam.updateMatrixWorld();
          const hit=(name,j,x,y,z)=>{
            const p=mogu.locate(name,j,x,y,z,new THREE.Vector3()).project(cam);
            return mogu.hit(cam,p.x,p.y);
          };
          const taps=[hit('Head',2,0,1.242,.116),hit('Hood',2,0,1.392,0),
            hit('Treasure',8,-.025,.966,.13),hit('FoldedArms',12,-.109,.95,.143),
            hit('Headphones',1,-.047,1.116,.083),hit('FoldedArms',15,.025,.855,.189),
            hit('Cape',5,0,.55,0),hit('Skirt',0,0,.193,0)];
          for(let i=0;i<4;i++)for(const key of names)tap('[data-act='+key+']');
          return [moves,good,realQ.value.length,names.length,
            document.querySelectorAll('.fig-actions [data-act]:not([hidden])').length,taps];
        }""")
        self.assertEqual(summary,[True,True,32,12,4,'laugh hide orbit offer phones cheer turn bow'.split()])
        self.assertEqual(self.p.locator('.fig-actions [aria-pressed=true]').inner_text(),'听歌')
        self.js("document.querySelector('[data-group=\"0\"]').click()")
        self.p.wait_for_timeout(180)
        self.assertTrue(self.p.locator('[data-act=phones]').is_visible())
        self.js("document.querySelector('[data-act=phones]').click()")
        self.p.wait_for_function('mogu.shot.release>.01')
        frozen=self.js("()=>{document.querySelector('[data-hold]').click();return mogu.time;}")
        self.p.wait_for_timeout(180)
        self.assertEqual(self.js('mogu.time'),frozen)
        self.js('WCFigure.close()')

    def test_four_paws_keep_side_colours_and_land_before_switching(self):
        # Load the compressed game asset with the same animation mixer as the display cabinet.
        self.js("""async () => {
          for (const form of [true,'rest']) {
            const pack = WCAssets.pack('assets/'+WCFriends.path('ama',form)+'.bin');
            const glb = await new Response(pack.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
            const figure = await WCFriends.read(glb,'ama',form,new THREE.Group());
            const actor = WCFriends.arrange(figure);
            const assert = (ok, msg) => { if (!ok) throw Error(msg); };
            try {
              const colours = new Map();
              figure.model.traverse(mesh => {
                if (!mesh.isSkinnedMesh) return;
                const {color,skinIndex,skinWeight} = mesh.geometry.attributes;
                if (!color) return;
                for (let i=0; i<skinWeight.count; i++) {
                  if (skinWeight.getX(i)<.96) continue;
                  const name = mesh.skeleton.bones[skinIndex.getX(i)].name;
                  if (!name.endsWith('_paw')) continue;
                  const c = colours.get(name) || {sum:0,n:0};
                  c.sum += color.getY(i); c.n++;
                  colours.set(name,c);
                }
              });
              for (const leg of ['Fore','Hind']) {
                const white = colours.get(leg+'L_paw'), black = colours.get(leg+'R_paw');
                assert(white?.sum/white?.n>.35 && black?.sum/black?.n<.15, '前后爪没有随脸部左右分色 '+leg);
              }
              const paw = side => figure.model.getObjectByName('Fore'+side+'_paw').getWorldPosition(new THREE.Vector3());
              actor.dress();
              const left = paw('L'), right = paw('R');
              let tongue;
              figure.model.traverse(o=>{ if (o.morphTargetDictionary?.Lap != null) tongue=o; });
              assert(tongue && tongue.morphTargetDictionary.Scoop != null,'缺少舔爪口型');
              // The head now meets the paw below the chin. The old face wipe required a much higher lift.
              actor.play('shy');
              let laps=0, extended=false;
              for (let i=0; i<248; i++) {
                actor.advance(1000/60);
                const amount=tongue.morphTargetInfluences[tongue.morphTargetDictionary.Lap];
                if (amount>.8) {
                  if (!extended) laps++;
                  extended=true;
                  assert(paw('L').y-left.y>(form==='rest' ? .32 : .37),'伸舌时白爪没有靠近嘴');
                  assert(paw('R').distanceTo(right)<.003,'舔爪时支撑爪滑动');
                } else if(amount<.2) extended=false;
              }
              assert(laps===2 && !extended,'舔爪节奏或收舌不正确');
              actor.dress();
              if (form==='rest') {
                const point = n => figure.model.getObjectByName(n).getWorldPosition(new THREE.Vector3());
                const hips = ['HindR_paw','HindL_paw','Pelvis'];
                const folded = hips.map(point);
                const face = point('FaceTarget');
                let expression;
                figure.model.traverse(o=>{ if (o.morphTargetDictionary?.['Gaze.L'] != null) expression = o; });
                for (const action of ['idle',...WCFriends.keys]) {
                  actor.dress(); if (action!=='idle') actor.play(action);
                  let last = [right,left], peak = [0,0], gaze = 0, turn = 0;
                  for (let i=0; i<256; i++) {
                    if (i===54 && action!=='idle') actor.play(action);
                    actor.advance(1000/60);
                    hips.forEach((key,n) => assert(point(key).distanceTo(folded[n])<.0003,'坐姿后腿抬起 '+action));
                    last = ['R','L'].map((key,n)=>{
                      let q = paw(key);
                      assert(q.distanceTo(last[n])<.07,'坐姿切换前爪跳动 '+action+' '+i);
                      peak[n] = Math.max(peak[n],q.y-[right,left][n].y);
                      return q;
                    });
                    assert(Math.min(last[0].distanceTo(right),last[1].distanceTo(left))<.003,'没有支撑爪 '+action);
                    for (const k of ['Gaze.L','Gaze.R']) {
                      gaze = Math.max(gaze,expression.morphTargetInfluences[expression.morphTargetDictionary[k]]);
                    }
                    turn = Math.max(turn,point('FaceTarget').distanceTo(face));
                  }
                  if (['hello','shy'].includes(action)) assert(peak[1]>(action==='shy' ? .34 : .48) && peak[0]<.003,'白爪未抬起 '+action);
                  if (action==='cheer') assert(peak[0]>.45 && peak[1]<.003,'扑光没有抬黑爪');
                  if (action==='beat') assert(peak.every(y=>y>.04),'前爪没有交替');
                  if (action==='startled') assert(turn>.14 && gaze>.5,'回眸或视线跟随异常');
                  assert(paw('L').distanceTo(left)<.003 && paw('R').distanceTo(right)<.003,'动作结束没有收爪');
                }
                continue;
              }
              for (const action of ['hello','shy','cheer']) {
                actor.dress(); actor.play(action);
                let last = left, lift = 0;
                for (let i=0; i<200; i++) {
                  if (i===54) actor.play(action);
                  if (action==='cheer' && i===55) actor.play('shy');
                  actor.advance(1000/60);
                  const p = paw('L');
                  assert(p.distanceTo(last)<.065, '连点时前爪跳回底座 '+action+' '+i);
                  if (action!=='cheer') assert(paw('R').distanceTo(right)<.003, '支撑爪滑动 '+action);
                  if (action==='cheer' && i===59) assert(paw('R').y>right.y+.2, '空中切动作打断落地');
                  lift = Math.max(lift,p.y-left.y); last = p;
                }
                assert(lift>(action==='hello' ? .45 : .39), '前爪没有抬起或落地后漏掉舔爪 '+action);
              }
            } finally { figure.dispose(); }
          }
        }""")


    def test_nocturne_right_hand_motion(self):
        self.open_nocturne()
        angles,closes,gap=self.js("""()=>{
          document.querySelector('[data-hold]').click();
          const rig=WCNocturneMotion.make();
          const vec=(x,y,z)=>new THREE.Vector3(x,y,z).normalize();
          // Local axes of the right palm and forearm in the model's rest pose.
          const along=vec(.04573,.00801,.00854);
          const back=along.clone().cross(vec(0,1,0)).normalize();
          const side=back.clone().cross(along);
          const arm=vec(.130,.007,.105);
          const neutral=new THREE.Quaternion().setFromUnitVectors(arm,along);
          let lateral=0,bend=0,step=0,roll=0,gap=0;
          const wristAt=j=>new THREE.Vector3(-.018,.857,.185).applyQuaternion(j.r).add(j.t);
          function checkArm() {
            const forearm=rig.joints[14],palm=rig.joints[15];
            gap=Math.max(gap,wristAt(forearm).distanceTo(wristAt(palm)));
            // Remove flexion before measuring twist along the wrist.
            const rel=palm.r.clone().invert().multiply(forearm.r);
            const axis=arm.clone().applyQuaternion(rel);
            const untipped=new THREE.Quaternion().setFromUnitVectors(axis,along).multiply(rel);
            roll=Math.max(roll,untipped.angleTo(neutral));
            if(!rig.seam.elements.every(Number.isFinite))throw Error('non-finite right sleeve');
          }
          for(const name of ['phones','hello','cheer']){
            let last=null;
            for(let i=0;i<=Math.round(30*WCNocturneMotion.durations[name]);i++){
              rig.poseFrame(WCNocturneMotion.sample(name,i/30));
              checkArm();
              const wrist=rig.joints[15].r;
              const axis=arm.clone().applyQuaternion(rig.joints[14].r).applyQuaternion(wrist.clone().invert());
              lateral=Math.max(lateral,Math.abs(Math.asin(side.dot(axis))));
              bend=Math.max(bend,Math.abs(Math.atan2(back.dot(axis),along.dot(axis))));
              if(last)step=Math.max(step,last.angleTo(wrist));
              last=wrist.clone();
            }
          }
          mogu.dress();mogu.play('cheer');mogu.advance(1200);
          const mesh=mogu.root.getObjectByName('FoldedArms');
          const q=mesh.material.uniforms.realQ.value;
          const {seamRest,seamMix}=mesh.geometry.attributes;
          if(!seamRest||!seamMix||!seamRest.array.some(x=>x>.5)||!seamMix.array.some(x=>x>.5)
            ||mesh.material.uniforms.liftArm.value<.98)throw Error('sleeve does not follow the elbow');
          const curled=[19,22,25,28,31].every(i=>Math.abs(q[i].dot(q[15]))<.995);
          // Changing the gesture mid-wave has a separate return path.
          let returning=0,turn=0;
          for(const next of ['orbit','steps','phones','cheer']){
            mogu.dress();mogu.play('hello');mogu.advance(1360);mogu.play(next);
            let last=null;
            for(let i=0;i<24;i++){
              mogu.advance(i?1000/30:0);
              rig.poseFrame(mogu.shot);
              checkArm();
              const wrist=rig.joints[15].r;
              if(last)turn=Math.max(turn,last.angleTo(wrist));
              last=wrist.clone();
              if(mogu.shot.release<=.06)continue;
              const axis=arm.clone().applyQuaternion(rig.joints[14].r).applyQuaternion(wrist.clone().invert());
              returning=Math.max(returning,Math.abs(Math.asin(side.dot(axis))));
            }
          }
          return [[lateral,bend,step,returning,turn,roll].map(a=>a*180/Math.PI),curled,gap];
        }""")
        for angle,limit in zip(angles,[20,37,15,22,18,20]):
            self.assertLess(angle,limit)
        self.assertLess(gap,0.00001)
        self.assertTrue(closes)
        self.js("WCFigure.close()")

    def test_nocturne_stage_restores_music(self):
        self.load_record_pack()
        self.open_nocturne()
        p=self.p
        self.js("""()=>{
          state.gramo={own:{legend:1,seven:1},intro:1};
          __GRAMO.sync();MusicPlayer.play(9);
        }""")
        p.wait_for_function("MusicPlayer.state.playing&&MusicPlayer.state.el.currentTime>.05")
        p.locator('[data-concert]').click()
        p.wait_for_function("WCAudio.figureTime>.1&&mogu.time>.05")
        self.assertTrue(self.js('MusicPlayer.state.requested&&MusicPlayer.state.el.paused&&!WCAudio.status.record'))
        before=self.js('MusicPlayer.state.el.currentTime')
        p.locator('[data-freeze]').click()
        held=self.js('[mogu.time,WCAudio.status.position]')
        self.assertEqual(p.locator('#figureView').get_attribute('data-stage'),'held')
        p.wait_for_timeout(250)
        self.assertEqual(self.js('[mogu.time,WCAudio.status.position]'),held)
        self.js("()=>{WCAudio.toggleMute();document.querySelector('[data-freeze]').click()}")
        p.wait_for_function("start=>mogu.time>start+.5",arg=held[0])
        t=self.js('mogu.time')
        self.js("WCAudio.toggleMute()")
        p.wait_for_function('t=>WCAudio.figureTime>=t&&mogu.time>t+.05',arg=t)
        self.assertEqual(self.js('__WC_BACK()'),'closed')
        self.assertTrue(p.locator('.fig-live').is_hidden())
        self.assertTrue(p.locator('[data-concert]').is_visible())
        p.wait_for_function("MusicPlayer.state.playing&&WCAudio.status.record")
        self.assertGreaterEqual(self.js('MusicPlayer.state.el.currentTime'),before-.05)
        self.assertEqual(self.js('MusicPlayer.state.el.dataset.file'),'m10.ogg')
        self.js('MusicPlayer.pause()')
        p.wait_for_function("WCAudio.status.score==='shop'&&WCAudio.status.position>.2")
        self.js("()=>{WCAudio.toggleMute();document.querySelector('[data-concert]').click()}")
        self.assertIsNone(self.js('WCAudio.figureTime'))
        self.js("mogu.advance(24000)")
        p.wait_for_function("!document.querySelector('#figureView').dataset.stage")
        self.assertTrue(self.js('WCAudio.muted&&!MusicPlayer.state.requested'))
        self.js("WCAudio.toggleMute()")
        p.wait_for_function("WCAudio.status.score==='shop'")
        self.assertGreaterEqual(self.js('WCAudio.status.position'),.18)
        self.js('WCFigure.close()')

    def test_figure_purchase_is_bound_to_original_save(self):
        self.prepare_street(7)
        self.js("""()=>{
          window.DecompressionStream=undefined;state.story.done.g5=true;state.cash=88800;
          state.journal.completed.mini={day:state.day};
          WCFigure.open(state);
        }""")
        self.p.locator('[data-buy-figure]').click()
        self.js("""()=>{
          window.previousSave=state;
          state=JSON.parse(JSON.stringify(state));
          document.querySelector('[data-pay]').click();
        }""")
        self.assertEqual(self.js("[previousSave.cash,state.cash,!!previousSave.life.figures,!!state.life.figures]"),
                         [88800,88800,False,False])

    def test_figure_gestures_and_release(self):
        self.prepare_street(30)
        self.js("""()=>{
          const make=WCGestures.create;
          window.cast=[];
          WCGestures.create=(...args)=>{
            const actor=make(...args);
            cast.push(actor);
            const release=actor.dispose;
            actor.dispose=()=>{actor.released=true;release();};
            return actor;
          };
          state.journal.completed.lamp={day:state.day};
          state.journal.completed.quiet={day:state.day};
          state.story.done.g5=true;
          state.journal.completed.mini={day:state.day};
          state.life.figures={pilot:true,lamp:true};
          WCFigure.open(state);
        }""")
        self.p.wait_for_function("!document.querySelector('.fig-strip [role=status]').textContent.includes('正在')")
        if not self.js("!!document.createElement('canvas').getContext('webgl2')"):
            self.skipTest("WebGL 2 is unavailable")
        self.assertTrue(self.p.locator("#figureView [data-hold]").is_visible())
        result=self.js("""()=>{
          const $=q=>document.querySelector('#figureView '+q);
          const actor=cast[0],arm=actor.root.getObjectByName('Forearm.R');
          const pos=actor.meshes[0].geometry.getAttribute('position');
          const start=pos.array.slice();
          $('[data-act=hello]').click();
          $('[data-hold]').click();
          const pose=actor.advance(1520);
          const waving=arm.rotation.x;
          const changed=pos.array.some((x,i)=>x!==start[i]);
          const held=$('[data-hold]').getAttribute('aria-pressed');
          return [pose,waving,changed,held,actor.advance(2800)];
        }""")
        self.assertEqual(result[0], "hello")
        self.assertLess(result[1], -1.5)
        self.assertEqual(result[2:], [True, "true", "idle"])
        # Local -Z points out of the palm. The wave shows the pads, then
        # the wrist rolls toward the muzzle without snapping on a new tap.
        palm = self.js("""()=>{
          const rig=cast[0];
          const hand=p=>rig.follow('Hand.R',p,new THREE.Vector3());
          const facing=()=>hand([0,0,-1]).sub(hand([0,0,0])).z;
          rig.play('hello');
          rig.advance(1450);
          const wave=facing();
          rig.play('laugh');
          rig.advance(0);
          const start=facing();
          rig.advance(1210);
          return [wave,start,facing()];
        }""")
        self.assertGreater(palm[0], .8)
        self.assertAlmostEqual(palm[1], palm[0])
        self.assertLess(palm[2], -.8)
        self.js("document.querySelector('#figureView [data-suit=lamp]').click()")
        self.p.wait_for_function("cast.length===2")
        self.js("""()=>{
          const $=q=>document.querySelector('#figureView '+q);
          $('[data-light]').click();
          $('[data-act=shy]').click();
          $('[data-hold]').click();
        }""")
        self.assertTrue(self.p.locator('[data-act=shy]').get_attribute('aria-pressed') == 'true')
        self.assertTrue(self.js("""()=>{
          const rig=cast[1],point=[-.305,1.015,.236];
          rig.advance(1050);
          const lamp=rig.follow('Lantern',point,new THREE.Vector3());
          return lamp.distanceTo(new THREE.Vector3(...point))>.01;
        }"""))
        self.assertEqual(self.js('__WC_BACK()'), 'closed')
        self.assertTrue(self.js('cast.every(x=>x.released)'))

    def test_story_software_levels_visible_across_views(self):
        self.prepare_street(2)
        self.js('''()=>{
          const first=buildStoryJob(STORY[3]);
          first.status='taken';state.jobs=[first];state.activeId=first.id;
          state.benches[first.id]=build=newBuild();renderAll();
        }''')
        for selector in ['#mobileBar .mbTgt','#leftBody .softline','#jobInfo']:
            self.assertIn('日常使用',self.p.locator(selector).first.text_content())
        self.assertEqual(self.js('WCOrders.brief(job())'),'WPS 表格 / 开票打印 · 日常使用')
        self.assertEqual(self.js('''()=>{
          const app=STORY.find(x=>x?.job?.sw==='Chrome 同时 30 标签'&&x.job.level==='r').job;
          const j={...app,story:true};
          return [WCOrders.task(j),targetBits(j).includes('流畅使用'),
            WCOrders.brief(j).endsWith('流畅使用'),WCOrders.levelName(j),
            ...[{visit:'quiet'},{repair:{}},{bulkQty:6},{carry:{}}].map(extra=>WCOrders.softwareLevel({...j,...extra}))];
        }'''),['流畅使用',True,True,'流畅使用','','','',''])

    def open_encore(self, complete=False):
        self.prepare_street(43)
        self.js("""complete=>{
          const b=state.journal;
          state.story.done.g5=true;
          b.completed.needle={day:state.day-9};
          b.completed.studio={day:state.day-4,choice:1};
          if(complete)b.completed.encore={day:state.day,choice:1};
          renderAll();save();openHistory('people');
        }""",complete)
        if complete:
            self.p.locator('#bookPage [data-encore]').click()
            return
        self.assertEqual(self.p.locator('[data-encore]').count(),0)
        self.p.locator('#bookPage [data-letter=encore]').click()
        self.p.locator('#plotEvent').wait_for()
        self.assertEqual(self.js('plotEvent.dataset.listen'),'clap')
        self.js("()=>{for(let i=0;i<7;i++)plotEvent.click()}")
        self.assertIn('曲子放完了',self.js('galText.dataset.line'))
        self.js("document.body.classList.remove('no-motion');plotEvent.click()")

    def test_encore_film_and_replay(self):
        self.js("""()=>{
          window.duet=[];
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(...args){
            if(Math.abs(this.buffer.duration-12.8)<.002)duet.push(args);
            return start.apply(this,args);
          }
        }""")
        self.open_encore()
        self.p.wait_for_function("document.querySelector('.encore-cinema video')?.currentTime>.38")
        self.assertEqual(self.js("""[!!state.journal.pending?.filmStarted,!!state.journal.completed.encore,
          WCAudio.status.theme,WCAudio.status.score,WCAudio.status.voice,duet.length>=3,
          duet.slice(0,3).every(x=>x[0]===duet[0][0]),getComputedStyle(galText.closest('.scene-stage')).display]"""),
          [True,False,'film',None,None,True,True,'none'])
        self.js("window.dispatchEvent(new Event('pagehide')); window.dispatchEvent(new Event('pageshow'))")
        self.p.locator('.encore-cinema.paused').wait_for()
        self.p.locator('.encore-toggle').click()
        self.p.wait_for_function("document.querySelector('.encore-cinema video')?.currentTime>1")
        self.p.locator('.encore-toggle').click()
        self.assertTrue(self.js("document.querySelector('.encore-cinema video').paused"))
        self.p.locator('.encore-toggle').click()
        self.p.locator('.friend-kept').wait_for(timeout=23000)
        self.assertEqual(self.js("""[!!state.journal.pending,state.journal.completed.encore.choice,
          !!state.journal.completed.encore.filmStarted,state.cash,WCAudio.status.theme]"""),
          [False,1,False,18841,'shop'])
        self.p.locator('#mYes').click()
        self.p.locator('#mask.on').wait_for(state='detached')
        self.js("document.body.classList.add('no-motion'); WCAudio.toggleMute(); openHistory('people')")
        self.p.locator('#bookPage [data-encore]').click()
        self.p.wait_for_function("document.querySelector('.encore-cinema video')?.currentTime>.2")
        self.assertTrue(self.js('WCAudio.muted'))
        self.assertEqual(self.p.locator('.encore-leave').inner_text(),'返回')
        self.p.locator('.encore-leave').click()
        self.p.locator('#bookPage [data-encore]').wait_for()
        self.assertEqual(self.js('[state.cash,WCAudio.muted,!!state.journal.pending,!!document.querySelector(".friend-kept")]'),
                         [18841,True,False,False])

    def test_encore_film_checkpoint(self):
        self.open_encore()
        self.p.locator('.encore-cinema').wait_for()
        self.assertTrue(self.js("JSON.parse(localStorage.getItem('pcbs2_biz_v17')).state.journal.pending.filmStarted"))
        self.p.reload()
        self.wait_ready()
        self.p.locator('#tLoad').click()
        self.p.locator('[data-load-auto]').click()
        self.p.locator('#mYes').click()
        self.p.locator('.encore-cinema').wait_for()
        self.assertTrue(self.js('!state.journal.completed.encore&&!plotEvent.dataset.listen'))
        self.assertEqual(self.p.locator('.encore-leave').inner_text(),'跳过')
        self.js("()=>{const skip=document.querySelector('.encore-leave');skip.click();skip.click()}")
        self.p.locator('.friend-kept').wait_for()
        self.assertEqual(self.js('[state.cash,!!state.journal.pending,state.journal.completed.encore.choice]'),[18841,False,1])

    def test_encore_film_unavailable(self):
        self.js("""()=>{
          const original=WCAssets.url;
          const bad=URL.createObjectURL(new Blob(['test'],{type:'video/mp4'}));
          WCAssets.url=k=>k==='assets/encore.mp4'?bad:original(k);
        }""")
        self.open_encore(complete=True)
        self.p.wait_for_function("document.getElementById('galText')?.dataset.line==='再来一遍？'")
        self.assertEqual(self.js("[galPrev.disabled,WCAudio.status.theme,!!document.querySelector('.encore-cinema')]"),
                         [True,'encore',False])
        self.js('plotEvent.click()')
        self.assertEqual(self.js('galText.dataset.line'),'……再来两遍。')
        self.js('plotEvent.click()')
        self.p.locator('#bookPage [data-encore]').wait_for()

    def test_people_encore_audition_does_not_leak_into_shop(self):
        self.prepare_street(45)
        self.js("""()=>{
          state.journal.completed.encore={day:state.day};
          __GRAMO.sync();
          window.intros=[];
          const play=HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play=function(...args){
            for(const k of ['rain','clap']){
              if(this.src===WCAssets.url('assets/audio/encore-'+k+'.ogg'))intros.push({el:this,k});
            }
            return play.apply(this,args);
          };
          renderAll();
        }""")
        self.js("MusicPlayer.open()")
        self.p.locator('[data-track=encore]').click()
        self.p.wait_for_function("WCAudio.status.score==='encore'&&WCAudio.status.theme==='shop'")
        self.js("MusicPlayer.close()")
        self.assertEqual(self.js("intros.length"),0)
        for choice,key in enumerate(['rain','clap']):
            self.js("""i=>{
              const cut=WCPeople.scene(WCPeople.find('encore'),'after',i);
              playTempPlot(cut.lines,()=>{},cut.options);
            }""",choice)
            self.p.wait_for_function("k=>intros.some(x=>x.k===k&&!x.el.paused&&x.el.currentTime>0)",arg=key)
            self.js("WCAudio.toggleMute()")
            self.assertTrue(self.js("intros.every(x=>x.el.paused)"))
            self.js("WCAudio.toggleMute()")
            self.p.wait_for_function("k=>intros.at(-1).k===k&&!intros.at(-1).el.paused",arg=key)
            self.finish_street_scene()
            self.p.wait_for_function("""WCAudio.status.theme==='shop'&&WCAudio.status.score==='encore'&&
                intros.every(x=>x.el.paused&&!x.el.hasAttribute('src'))""")

    def test_return_assembly_matrix(self):
        stats=self.js((ROOT/'tests/return-sim.js').read_text(),{'machines':96})
        self.assertEqual(stats["returns"],384)
        self.assertEqual(set(stats["plans"]),{"drive","memory","video","care"})
        self.assertGreater(stats['psu'],0)
        self.assertGreater(stats['full'],0)

    def test_street_offer_preserves_original_and_settles_once(self):
        self.prepare_street(1)
        self.assertEqual(self.js("WCJournal.invitations()"),[])
        self.js("state.day=19;renderAll()")
        self.assertEqual(self.js("WCJournal.invitations()"),[])
        self.js("state.day=20;renderAll()")
        self.p.locator('#leftBody [data-letter=still]').click()
        self.finish_street_scene()
        self.assertFalse(self.js("StoryReader.enabled"))
        self.assertIn("500G",self.p.locator('#mBody').inner_text())
        self.p.locator('#mNo').click()
        self.p.wait_for_function("!mask.classList.contains('on')")
        self.assertFalse(self.js("!!state.activeId"))
        self.p.locator('#leftBody [data-letter=still]').click()
        self.p.locator('#mYes').click()
        self.assertTrue(self.js("""()=>job().visit==='still'&&job().carry==='陈默'&&totalCost()===0&&
          build.gpu1.owner===job().id&&build.paste&&
          inspection(job()).some(x=>x.contract&&x.m.includes('固态'))"""))
        self.js("deliver()")
        self.assertEqual(self.js('[state.cash,state.done.length]'),[18841,0])
        self.js("""()=>{
          const j=job(),slot=[...build.sata,...build.m2].find(Boolean);
          const plan=WCReturnJobs.plan(state,WCScreening.episodes[0]);
          const disk=plan.ref.items.find(x=>x.cat==='disk');
          state.cash-=disk.price;
          if(placePart('disk',disk.part,disk.price,disk.shop,null,'testdisk')!=='ok')throw Error('disk');
          slot.owner=null;deliver();slot.owner=j.id;
        }""")
        self.assertTrue(self.js("!!job()&&!state.done.length&&state.inv.every(i=>i.owner!==job().id)"))
        self.js("deliver()")
        self.p.wait_for_function("state.journal.pending?.id==='still'&&mask.classList.contains('receipt-open')")
        amount=self.js('state.cash')
        self.assertEqual(amount,18841+self.js('state.done[0].income'))
        self.p.reload()
        self.wait_ready()
        self.js("restoreSave(autoSaveData());document.body.classList.add('no-motion')")
        self.p.locator('#plotEvent').wait_for()
        self.js("plotEvent.click()")
        self.assertTrue(self.js("""()=>galCg.getAttribute('src')===WCAssets.url('assets/opening-print.webp')&&
          !document.querySelector('#plotEvent .scene-stage').dataset.actor"""))
        self.finish_street_scene()
        self.p.wait_for_function("!!state.journal.completed.still")
        self.assertEqual(self.js("[state.cash,state.done.length,state.journal.visits,state.journal.pending]"),
                         [amount,1,1,None])
        self.assertEqual(self.js("state.customers['陈默'].machine.sata.filter(Boolean).length"),2)
        self.assertFalse(self.js("state.machines.length||state.inv.some(x=>x.owner)"))

    def test_street_overnight_cancel_and_service(self):
        self.prepare_street()
        self.js("""()=>{
          const s=state,ep=WCScreening.episodes[0],j=WCReturnJobs.plan(s,ep).job;
          j.id='V0';s.jobs=[j];s.dayTotal=1;acceptJob(j.id);
          const disk=WCReturnJobs.plan(s,ep).ref.items.find(x=>x.cat==='disk');
          if(placePart('disk',disk.part,disk.price,disk.shop,null,'extra')!=='ok')throw Error('disk');
          save();
          playDayOpen=(data,go)=>go();
          btnClose.click();daySkip.click();
        }""")
        self.assertTrue(self.js("""()=>{
          const d=autoSaveData();applyState(d.state,d.build);
          const old=state.jobs.find(j=>j.id==='V0');
          if(!old||old.status!=='taken'||!jobsHTML().includes('data-resume="V0"'))return false;
          openTakenOrder(old.id);
          return build.paste&&build.cpu.owner===old.id&&build.sata.filter(Boolean).length===2&&
            state.machines.filter(m=>m.jobId===old.id).length===1&&machinesInInv().length===0;
        }"""))
        self.js("btnAbandon.click();mYes.click()")
        self.assertEqual(self.js("""[state.jobs.some(j=>j.id==='V0'),state.rep.bad,
          WCJournal.invitations()[0].key,state.inv.filter(x=>x.uid==='extra').length,
          state.inv.filter(x=>x.owner==='V0').length,state.machines.length]"""),[False,0,'still',1,0,0])
        self.js("""()=>{
          const ep=WCScreening.episodes.find(e=>e.key==='stubs');
          const j=WCReturnJobs.plan(state,ep).job;
          j.id='care';state.jobs=[j];acceptJob(j.id);
        }""")
        self.assertEqual(self.js("mView"),"checks")
        self.assertIn('故障未排除',self.p.locator('#mobileBar').inner_text())
        cash=self.js('state.cash')
        self.js("""()=>{doRepairFix('care','dust');doRepairFix('care','dust')}""")
        self.assertEqual(self.js("[state.cash,totalCost(),inspection(job()).filter(x=>!x.ok&&!x.soft).length]"),[cash-20,20,0])
        self.js("deliver()")
        self.assertEqual(self.js("[state.cash,state.done.at(-1).income,state.done.at(-1).cost]"),[cash+70,70,20])

    def test_street_finale_choice_replay_music_and_save_boundary(self):
        self.prepare_street(52)
        self.p.set_viewport_size({"width":320,"height":568})
        self.js("""()=>{
          window.earlier=autoSaveData();
          for(const e of WCScreening.episodes.filter(e=>e.day<52))
            state.journal.completed[e.key]={id:e.key,date:state.date};
          renderAll();save();
        }""")
        self.assertFalse(self.js("!!document.querySelector('[data-track=ticket]')"))
        self.p.locator('#btnHistory').click()
        self.p.locator('[data-book=visits]').click()
        self.assertTrue(self.js("bookPage.scrollWidth<=bookPage.clientWidth+1&&mYes.getBoundingClientRect().bottom<=innerHeight"))
        self.p.locator('#bookPage [data-letter=night]').click()
        self.finish_street_scene()
        self.assertEqual(self.p.locator('[data-film]').count(),2)
        self.assertFalse(self.js("StoryReader.enabled||!!state.journal.completed.night"))
        self.p.locator('[data-film="1"]').click()
        self.p.locator('#plotEvent').wait_for()
        self.assertIn('小孩',self.p.locator('#galText').inner_text())
        self.assertTrue(self.js("""()=>plotEvent.dataset.music==='ticket'&&
            galCg.getAttribute('src')===WCAssets.url('assets/street-cinema.webp')&&
            !plotEvent.querySelector('.scene-stage').dataset.actor"""))
        self.p.wait_for_function("WCAudio.status.score==='ticket'&&WCAudio.status.position>0")
        self.finish_street_scene()
        self.p.wait_for_function("state.journal.completed.night?.choice===1")
        self.js("MusicPlayer.open()")
        self.p.locator('[data-track=ticket]').click()
        self.p.wait_for_function("WCAudio.status.score==='ticket'&&WCAudio.status.theme==='shop'")
        self.js("MusicPlayer.close();openHistory('visits')")
        self.p.locator('[data-memory=night]').click()
        self.finish_street_scene()
        self.assertIn('小孩',self.p.locator('#galText').inner_text())
        self.finish_street_scene()
        self.p.locator('[data-memory=night]').wait_for()
        self.assertEqual(self.js("[state.done.length,state.cash,state.journal.visits,autoSaveData().state.gramo.bgm]"),
                         [0,18841,0,"ticket"])
        self.assertTrue(self.js("""()=>{
          const later=autoSaveData();
          applyState(earlier.state,earlier.build);
          if(WCAudio.shopTrack!=='shop'||wcMpChoices.children.length!==6)return false;
          __GRAMO.chooseMusic('ticket');
          const locked=WCAudio.shopTrack==='shop';
          applyState(later.state,later.build);
          state.day=78;delete state.story.flags.plot_mojie15;
          const waiting=!WCJournal.invitations().length;
          state.story.flags.plot_mojie15=1;
          return locked&&waiting&&WCJournal.invitations()[0]?.key==='flyer'
            &&WCAudio.shopTrack==='ticket'&&wcMpChoices.children.length===7;
        }"""))

    def test_regular_customer_survives_busy_weeks_and_uses_own_machine(self):
        self.prepare_street(8)
        self.js("""()=>{
          const b=state.journal;
          window.earnedSeals=[];
          const first=state.day;
          for(let d=0;d<20;d++){
            state.day=first+d;
            for(let i=0;i<5;i++){
              const id='J'+state.day+'-'+i;
              const j={id,client:CLIENT_NAMES[(d*5+i)%CLIENT_NAMES.length],dailyOffer:true};
              const m=chenmoStarterPC();
              const rec={...j,day:state.day,date:state.date,cat:i?'游戏机':'办公机',ram:8,
                cost:410,budget:600,igpu:true,ts:350,cs:3200,parts:['测试']};
              earnedSeals.push(...WCJournal.delivered(state,j,m,rec));
            }
            WCJournal.invitations();
          }
          save();
          const a=autoSaveData();applyState(a.state,a.build);renderAll();
        }""")
        self.assertTrue(self.js("earnedSeals.length===5&&earnedSeals.every((s,i)=>s===state.journal.seals[i].label)"))
        self.assertEqual(self.js("""[state.journal.total,state.journal.contacts.length,
          state.journal.invited,state.journal.sealCount]"""), [100,8,'reg_J24-0',5])
        self.assertTrue(self.js("""()=>Object.keys(state.customers).filter(k=>k.startsWith('reg_')).length===8&&
          state.customers[state.journal.invited].name===CLIENT_NAMES[0]"""))
        self.p.locator('#btnHistory').click()
        self.p.locator('[data-book=visits]').click()
        self.p.locator('#bookPage [data-letter=regular]').click()
        self.finish_street_scene()
        self.assertIn('i5-4590',self.p.locator('#mBody').inner_text())
        self.p.locator('#mYes').click()
        self.assertEqual(self.js("""[job().visit,job().carry,job().client,totalCost(),!!build.paste,
          !!state.journal.invited,WCJournal.invitations().map(x=>x.key)]"""),
            ['regular','reg_J24-0','王建国',0,True,True,['still']])

    def test_new_orders_do_not_duplicate_returning_or_booked_customers(self):
        self.prepare_street(20)
        self.assertTrue(self.js("""()=>{
          const b=state.journal,rand=rngFrom(8147),reserved=CLIENT_NAMES.slice(0,10);
          b.contacts=reserved.slice(0,8).map((name,i)=>{
            const k='reg_'+i;
            state.customers[k]={name,machine:chenmoStarterPC(),day:state.day};
            return k;
          });
          state.jobs=reserved.slice(8).map((client,i)=>({id:'old_'+i,client,
            status:i?'taken':'open',acceptedDay:state.day-1}));
          for(let i=0;i<60;i++){
            state.cash=i%3?12500:0;
            const names=WCEconomy.regular(state,state.day,5,rand).map(j=>j.client);
            if(new Set(names).size!==5||names.some(n=>reserved.includes(n)||!n))return false;
          }
          return true;
        }"""))

    def test_street_legacy_machine_missing_and_full_slots(self):
        self.prepare_street(10)
        self.assertTrue(self.js("""()=>{
          const pc=state.customers['周芹'].machine;
          const d={client:'周芹',id:'S3',date:'2027-01-03',day:18,ram:8,
            parts:[pc.case,pc.mb,pc.cpu,pc.cooler,pc.psu,...pc.rams,...pc.sata,...pc.m2]
              .filter(Boolean).map(x=>x.part.n)};
          delete state.journal;
          state.done=[d];state.customers={};
          WCJournal.restore(state);
          const [chen,zhou]=WCScreening.episodes;
          const j=WCReturnJobs.plan(state,zhou).job;
          const a=WCReturnJobs.plan(state,chen).job;
          if(!j.carry||j.visitMode!=='memory'||a.visitMode!=='copy'||a.solidMin!==500||a.carry)return false;
          const saved=state.customers['周芹'];
          state.customers['陈默']=saved;
          const b=saved.machine;
          for(const r of ['sata','m2']){
            for(let i=0;i<Math.min(b.mb.part[r],r==='sata'?b.case.part.bay:4);i++)
              b[r][i]={part:MAP.disk.find(x=>x.kind===r)};
          }
          const alt=WCReturnJobs.plan(state,chen);
          if(alt.job.carry||alt.job.visitMode!=='copy')return false;
          return alt.ref.items.some(x=>x.cat==='disk'&&x.part.cap>=500&&x.part.kind!=='hdd')
             &&!WCReturnJobs.recover({...d,parts:[...d.parts,'未知配件']});
        }"""))

    def test_exact_price_purchase_after_repaying_debt_and_paying_monthly_bill(self):
        self.prepare_street(3)
        self.assertEqual(self.js("""()=>{
          const card=MAP.gpu.find(x=>x.u===99.99);
          const monthly={cash:26541.03,day:47,story:state.story,diff:'486',
             debt2:{remain:30000,monthly:2500,periods:12,paid:0,rate:.05},
             rent:{month:15000,util:1000,tax:2000,lastDay:0}};
          WCEconomy.settle(monthly);
          state.cash=8099.99;
          state.story.flags.repaid=false;
          if(!settleDebt())throw Error('debt');
          state.panel='shop';curCat='gpu';filt=defaultFilt();filt.q=card.n;renderAll();
          const before=state.cash;
          const button=[...document.querySelectorAll('[data-buy]')].find(b=>b.dataset.buy===card.n&&b.dataset.kind==='used');
          button.click();
          if(mask.classList.contains('on'))mYes.click();
          return [before,state.cash,state.todayOut,monthly.cash,monthly.todayOut];
        }"""),[99.99,0,8099.99,5916.03,20625])

    def test_real_fractional_prices_match_checkout_and_reversed_cash_animation(self):
        self.prepare_street(3)
        self.assertEqual(self.js("""()=>{
          const card=MAP.gpu.find(x=>x.u===99.99);
          const cheaper=MAP.gpu.find(x=>x.u===58.8);
          state.cash=158.79;state.panel='shop';curCat='gpu';filt=defaultFilt();renderAll();
          const purchase=part=>{
            filt.q=part.n;renderLeft();
            const btn=[...document.querySelectorAll('[data-buy]')].find(b=>b.dataset.buy===part.n&&b.dataset.kind==='used');
            if(!btn)throw new Error(part.n);
            btn.click();
            if(!mBody.innerText.includes(money(part.u)))throw new Error(mBody.innerText);
            mYes.click();
          };
          purchase(card);purchase(cheaper);
          return [state.cash,autoSaveData().state.cash,state.todayOut,money(card.u),money(cheaper.u)];
        }"""),[0,0,158.79,'¥99.99','¥58.80'])
        self.js("setCash(0);setCash(562.9);setCash(0)")
        self.p.wait_for_timeout(500)
        self.assertEqual(self.p.locator('#cashTxt').inner_text(),'¥0')

    def test_update_does_not_interrupt_play(self):
        build=json.loads((ROOT/"apk/version.json").read_text())["content"]
        self.assertEqual(self.js("APP_BUILD"), build)
        self.p.route("**/apk/version.json*", lambda route: route.fulfill(json={"content":"99999"}))
        self.js("window.dispatchEvent(new Event('online'))")
        self.p.get_by_text("发现新版本", exact=False).first.wait_for()
        self.p.locator("#tLoad").click()
        self.p.wait_for_timeout(1100)
        self.assertTrue(self.p.locator("#smask.on").is_visible())
        self.assertEqual(self.p.url,self.url)
        self.js("__WC_BACK()")
        self.p.locator("#smask.on").wait_for(state="detached")
        self.js("window.dispatchEvent(new Event('online'))")
        self.p.get_by_text("发现新版本", exact=False).first.wait_for()
        self.js("hideTitle()")
        self.p.wait_for_timeout(1200)
        self.assertEqual(self.p.url, self.url)
        self.assertTrue(self.js("window.__inGame"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
