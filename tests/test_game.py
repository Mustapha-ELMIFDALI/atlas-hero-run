"""Browser tests for Atlas Hero Run.

Needs:  pip install playwright && python -m playwright install chromium
Run:    python3 tests/test_game.py      (starts its own static server)

The game exposes a small debug API on window.AtlasHeroRun. With `manual = true`
the real-time loop stops advancing the simulation, and `step(seconds)` runs it
deterministically, so collisions and timers can be tested exactly.
"""
import asyncio, functools, http.server, os, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8799
results = []

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def check(name, cond, info=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  ({info})" if info and not cond else ""))

async def fresh(browser, viewport=None, block=None, mobile=False):
    ctx = await browser.new_context(viewport=viewport or {"width": 1000, "height": 700},
                                    has_touch=mobile, is_mobile=mobile)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if block:
        await page.route(f"**/{block}", lambda r: r.abort())
    await page.goto(f"http://127.0.0.1:{PORT}/?test&seed=42")
    await page.wait_for_function("window.AtlasHeroRun && AtlasHeroRun.G.state === 'title'", timeout=15000)
    return ctx, page, errors

START = "(()=>{const A=AtlasHeroRun;A.manual=true;A.start();A.manual=true;A.noSpawn();A.B.gap=1;A.B.sayT=0;})()"
ev = lambda page, js: page.evaluate(js)

async def main():
    srv = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch()

        ctx, page, errors = await fresh(b)
        check("all assets load", await ev(page, "AtlasHeroRun.missing.length") == 0)
        await ev(page, START)
        check("run starts", await ev(page, "AtlasHeroRun.G.state") == "playing")

        # lane changes
        await ev(page, "AtlasHeroRun.act('left'); AtlasHeroRun.step(0.4)")
        x = await ev(page, "AtlasHeroRun.P.x")
        check("move left reaches left lane", abs(x + 2.3) < 0.01, x)
        await ev(page, "AtlasHeroRun.act('left'); AtlasHeroRun.step(0.3)")
        check("cannot leave the track", await ev(page, "AtlasHeroRun.P.lane") == 0)
        await ev(page, "AtlasHeroRun.act('right'); AtlasHeroRun.act('right'); AtlasHeroRun.step(0.6)")
        check("move right twice reaches right lane", abs(await ev(page, "AtlasHeroRun.P.x") - 2.3) < 0.01)
        await ev(page, "AtlasHeroRun.act('left'); AtlasHeroRun.step(0.4)")

        # jump & slide
        await ev(page, "AtlasHeroRun.act('jump'); AtlasHeroRun.step(0.2)")
        y = await ev(page, "AtlasHeroRun.P.y")
        check("jump leaves the ground", y > 0.8, y)
        await ev(page, "AtlasHeroRun.step(1.0)")
        check("jump lands", await ev(page, "AtlasHeroRun.P.y") == 0 and not await ev(page, "AtlasHeroRun.P.air"))
        await ev(page, "AtlasHeroRun.act('slide'); AtlasHeroRun.step(0.1)")
        check("slide starts", await ev(page, "AtlasHeroRun.P.slide") > 0)
        await ev(page, "AtlasHeroRun.step(0.8)")
        check("slide ends", await ev(page, "AtlasHeroRun.P.slide") == 0)

        # collisions
        await ev(page, "AtlasHeroRun.spawn('crates', 1, 8); AtlasHeroRun.step(1.2)")
        check("hitting crates = stumble, Dad closes in", await ev(page, "AtlasHeroRun.B.gap") < 0.5 and await ev(page, "AtlasHeroRun.G.state") == "playing")
        await ev(page, "AtlasHeroRun.step(1.2); AtlasHeroRun.spawn('crates', 1, 8); AtlasHeroRun.step(1.2)")
        check("second bump soon after = caught", await ev(page, "AtlasHeroRun.G.state") in ("caught", "over"))
        await ev(page, "AtlasHeroRun.step(2.5)")
        check("caught leads to game-over screen", await ev(page, "AtlasHeroRun.G.state") == "over"
              and await page.is_visible("#gameover"))

        # restart resets the run
        await ev(page, START)
        st = await ev(page, "({s:AtlasHeroRun.G.score, c:AtlasHeroRun.G.coins, d:AtlasHeroRun.G.dist, l:AtlasHeroRun.P.lane})")
        check("restart resets score/coins/distance/lane", st == {"s": 0, "c": 0, "d": 0, "l": 1}, st)

        await ev(page, "AtlasHeroRun.spawn('crates', 1, 10); AtlasHeroRun.step(0.5); AtlasHeroRun.act('jump'); AtlasHeroRun.step(1.2)")
        check("jumping clears crates", await ev(page, "AtlasHeroRun.B.gap") == 1)
        await ev(page, "AtlasHeroRun.spawn('barrier', 1, 10); AtlasHeroRun.step(0.55); AtlasHeroRun.act('slide'); AtlasHeroRun.step(1.0)")
        check("sliding passes under barrier", await ev(page, "AtlasHeroRun.B.gap") == 1)
        await ev(page, "AtlasHeroRun.step(1); AtlasHeroRun.spawn('barrier', 1, 10); AtlasHeroRun.step(0.5); AtlasHeroRun.act('jump'); AtlasHeroRun.step(1.0)")
        check("jumping does NOT clear a barrier", await ev(page, "AtlasHeroRun.B.gap") < 0.5)

        await ev(page, START)
        await ev(page, "AtlasHeroRun.spawn('train', 1, 12); AtlasHeroRun.step(1.5)")
        check("running into a train = caught", await ev(page, "AtlasHeroRun.G.state") in ("caught", "over"))

        await ev(page, START)
        await ev(page, "AtlasHeroRun.spawn('train', 0, 2); AtlasHeroRun.step(0.3); AtlasHeroRun.act('left'); AtlasHeroRun.step(0.4)")
        st = await ev(page, "({s:AtlasHeroRun.G.state, l:AtlasHeroRun.P.lane, g:AtlasHeroRun.B.gap})")
        check("side-bumping a train bounces back to own lane (no catch)", st["s"] == "playing" and st["l"] == 1 and st["g"] < 0.5, st)

        # power-ups
        await ev(page, START)
        await ev(page, "AtlasHeroRun.power('shield', 1, 6); AtlasHeroRun.step(0.8)")
        check("collecting shield activates it", await ev(page, "AtlasHeroRun.G.power.shield") > 10)
        await ev(page, "AtlasHeroRun.spawn('crates', 1, 8); AtlasHeroRun.step(1.2)")
        st = await ev(page, "({sh:AtlasHeroRun.G.power.shield, g:AtlasHeroRun.B.gap})")
        check("shield absorbs one hit", st["sh"] == 0 and st["g"] == 1, st)

        await ev(page, "AtlasHeroRun.give('magnet'); AtlasHeroRun.coin(0, 9); AtlasHeroRun.coin(2, 11); AtlasHeroRun.step(1.5)")
        check("magnet pulls coins from other lanes", await ev(page, "AtlasHeroRun.G.coins") == 2)
        await ev(page, "AtlasHeroRun.step(9)")
        check("magnet expires after 10 s", await ev(page, "AtlasHeroRun.G.power.magnet") == 0)
        await ev(page, "AtlasHeroRun.coin(0, 9); AtlasHeroRun.step(1.5)")
        check("no magnet: other-lane coin is not collected", await ev(page, "AtlasHeroRun.G.coins") == 2)

        await ev(page, "AtlasHeroRun.give('dash'); AtlasHeroRun.spawn('crates', 1, 12); AtlasHeroRun.step(1.0)")
        check("dash smashes through obstacles", await ev(page, "AtlasHeroRun.B.gap") == 1 and await ev(page, "AtlasHeroRun.G.state") == "playing")
        await ev(page, "AtlasHeroRun.step(5)")
        check("dash expires", await ev(page, "AtlasHeroRun.G.power.dash") == 0)
        s0 = await ev(page, "AtlasHeroRun.G.score")
        await ev(page, "AtlasHeroRun.give('double'); AtlasHeroRun.coin(1, 6); AtlasHeroRun.step(0.6)")
        check("score x2 doubles coin value", await ev(page, "AtlasHeroRun.G.score") - s0 > 20)

        # pause / resume
        await page.keyboard.press("p")
        d = await ev(page, "AtlasHeroRun.G.dist")
        await ev(page, "AtlasHeroRun.step(1)")
        check("pause freezes the run", await ev(page, "AtlasHeroRun.G.state") == "paused" and await ev(page, "AtlasHeroRun.G.dist") == d)
        await page.click("#btnResume")
        check("resume", await ev(page, "AtlasHeroRun.G.state") == "playing")

        # keyboard input
        await page.keyboard.press("ArrowLeft"); await ev(page, "AtlasHeroRun.step(0.4)")
        check("arrow keys change lane", await ev(page, "AtlasHeroRun.P.lane") == 0)
        await page.keyboard.press("d"); await ev(page, "AtlasHeroRun.step(0.4)")
        check("WASD changes lane", await ev(page, "AtlasHeroRun.P.lane") == 1)
        await page.keyboard.press("Space"); await ev(page, "AtlasHeroRun.step(0.15)")
        check("space jumps", await ev(page, "AtlasHeroRun.P.y") > 0.3)

        # fair spawner: run a long time with automatic play disabled? Instead verify every row leaves a way through
        await ev(page, "(()=>{const A=AtlasHeroRun;A.start();A.manual=true;A.G.autoSpawn=true;A.give('shield');})()")
        ok = await ev(page, """(()=>{const A=AtlasHeroRun, G=A.G; let bad=0;
          for (let i=0;i<400;i++){ A.G.power.shield=12; A.B.gap=1; A.step(0.25);
            const rows={}; for(const o of G.objects) if(o.kind==='obs'){const k=Math.round(o.wz/4); (rows[k]=rows[k]||[]).push(o);}
            for(const k in rows){ const r=rows[k]; const blocked=new Set(r.filter(o=>o.type==='train').map(o=>o.lane));
              if(blocked.size===3) bad++; } }
          return {bad, dist: Math.round(G.dist)}; })()""")
        check("spawner never blocks all three lanes with trains", ok["bad"] == 0, ok)
        check("speed increases over time", await ev(page, "AtlasHeroRun.G.speed") > 15)

        # high score persists
        await ev(page, "(()=>{const A=AtlasHeroRun;A.give('shield');A.G.power.shield=0;A.G.score=12345;A.B.gap=0.2;A.spawn('crates',A.P.lane,3);A.step(4)})()")
        best = await ev(page, "JSON.parse(localStorage.getItem('atlasHeroRun.v1')).best")
        check("high score saved to localStorage", best >= 12345, best)
        await page.reload()
        await page.wait_for_function("AtlasHeroRun.G.state==='title'")
        check("high score shown after reload", "12" in (await page.inner_text("#bestTitle")))
        check("no page errors (desktop)", not errors, errors[:3])
        await ctx.close()

        # mobile: on-screen buttons and swipes
        ctx, page, errors = await fresh(b, {"width": 390, "height": 844}, mobile=True)
        await ev(page, START)
        await page.tap("[data-act=left]"); await ev(page, "AtlasHeroRun.step(0.4)")
        check("touch button: left", await ev(page, "AtlasHeroRun.P.lane") == 0)
        await page.tap("[data-act=jump]"); await ev(page, "AtlasHeroRun.step(0.15)")
        check("touch button: jump", await ev(page, "AtlasHeroRun.P.y") > 0.3)
        await ev(page, "AtlasHeroRun.step(1)")
        await page.dispatch_event("#game", "pointerdown", {"clientX": 200, "clientY": 400, "pointerId": 1})
        await page.dispatch_event("#game", "pointermove", {"clientX": 290, "clientY": 405, "pointerId": 1})
        await page.dispatch_event("#game", "pointerup", {"clientX": 290, "clientY": 405, "pointerId": 1})
        await ev(page, "AtlasHeroRun.step(0.4)")
        check("swipe right changes lane", await ev(page, "AtlasHeroRun.P.lane") == 1)
        await page.dispatch_event("#game", "pointerdown", {"clientX": 200, "clientY": 400, "pointerId": 2})
        await page.dispatch_event("#game", "pointermove", {"clientX": 202, "clientY": 470, "pointerId": 2})
        await ev(page, "AtlasHeroRun.step(0.05)")
        check("swipe down slides", await ev(page, "AtlasHeroRun.P.slide") > 0)
        check("controls visible on phone", await page.is_visible("#controls"))
        check("no page errors (mobile)", not errors, errors[:3])
        await ctx.close()

        # missing asset handling
        ctx, page, errors = await fresh(b, block="hero/back.png")
        check("missing sprite is reported", "hero_back" in await ev(page, "AtlasHeroRun.missing"))
        await ev(page, START)
        await ev(page, "AtlasHeroRun.step(2)")
        check("game still runs with a missing sprite", await ev(page, "AtlasHeroRun.G.state") == "playing" and not errors, errors[:3])
        await ctx.close()
        await b.close()
    srv.shutdown()
    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
