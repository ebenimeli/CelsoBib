"""Pruebas de humo opcionales con Chromium y Playwright."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os, shutil, json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://localhost:{server.server_port}/'
try:
    with sync_playwright() as pw:
        exe=os.getenv('CHROMIUM_PATH') or shutil.which('chromium')
        browser=pw.chromium.launch(executable_path=exe, args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':900})
        # Controlled fixture: avoid assumptions about the owner's actual project list or access key.
        original=json.loads((ROOT/'config/projects.json').read_text())
        cfg=json.loads((ROOT/'config/config.json').read_text())
        cfg.update(defaultCategory='all',privateAccessKey='test-key',infiniteCarousel=True,showPositionIndicator=True,showCategoryFilter=True,openLinksInNewTab=True,theme='auto')
        def row(id,category,order,visibility='public',active=True):
            return dict(id=id,title=id,description='Descripción de prueba',image='evalreport.svg',url='https://example.com/',category=category,order=order,visibility=visibility,active=active)
        fixture=[row('legacy','apps',20),row('multi',['apps','edu','tech','edu'],10),row('blog','blogs',30),row('private',['apps','hidden'],40,'private'),row('inactive',['apps','archived'],50,'public',False),row('private-inactive',['hidden','secret'],60,'private',False),row('edu-only',['edu'],15)]
        # Routes provide test data without writing changes into config/projects.json.
        def install_fixture(p):
            p.route('**/config/config.json',lambda r:r.fulfill(json=cfg))
            p.route('**/config/projects.json',lambda r:r.fulfill(json=fixture))
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def ready(url=''):
            page.goto(base+url); page.locator('.project.is-current').wait_for()
        def count(n):
            assert page.locator('.project').count()==n
        def selected(id):
            assert page.locator('.project.is-current').get_attribute('data-id')==id
        # First verify actual application data, then test mixed-format fixtures.
        ready();count(sum(p['active'] and p['visibility']=='public' for p in original))
        install_fixture(page)
        ready();count(4);selected('multi')
        assert page.locator('#indicator').inner_text()=='1 / 4'
        assert page.locator('[data-category="hidden"]').count()==0
        assert page.locator('[data-category="edu"]').count()==1
        assert page.locator('[data-category="secret"]').count()==0
        page.locator('#next').click();selected('edu-only')
        assert page.locator('#indicator').inner_text()=='2 / 4'
        page.keyboard.press('ArrowLeft');selected('multi')
        page.keyboard.press('ArrowLeft');selected('blog')
        page.keyboard.press('ArrowRight');selected('multi')
        page.wait_for_timeout(400)
        page.locator('[data-id="edu-only"]').click();selected('edu-only')
        page.wait_for_timeout(400)
        page.locator('#stage').hover();page.mouse.wheel(100,0);page.wait_for_timeout(100);selected('legacy')
        page.locator('[data-category="edu"]').click();count(2);selected('multi');assert 'category=edu' in page.url
        page.locator('[data-category="tech"]').click();count(1);assert page.locator('#next').is_hidden()
        page.go_back();page.wait_for_function("document.querySelectorAll('.project').length===2");count(2)
        ready('?category=apps');count(2);selected('multi')
        ready('?category=edu');count(2);selected('multi')
        ready('?category=tech');count(1);selected('multi')
        ready('?category=apps&access=test-key');count(3)
        assert page.locator('[data-category="hidden"]').count()==1
        page.locator('[data-category="hidden"]').click();count(1);selected('private');assert 'access=test-key' in page.url
        ready('?access=test-key');count(5)
        assert page.locator('[data-id="private-inactive"]').count()==0
        assert page.locator('[data-id="inactive"]').count()==0
        assert page.locator('[data-category="archived"]').count()==0
        ready('?access=incorrecta');count(4)
        ready('?category=inexistente');count(4);assert 'category=' not in page.url
        ready('?category=hidden');count(4)
        link=page.locator('.project.is-current');assert link.get_attribute('target')=='_blank';assert link.get_attribute('href')=='https://example.com/'
        page.emulate_media(color_scheme='dark',reduced_motion='reduce')
        assert page.locator('html').evaluate('(e)=>getComputedStyle(e).colorScheme')=='dark'
        assert link.evaluate('(e)=>getComputedStyle(e).transitionDuration').startswith('0s')
        # Alternate configurations and failure paths, served in-memory for the test only.
        alt_cfg=dict(cfg,infiniteCarousel=False,openLinksInNewTab=False,showPositionIndicator=False,showCategoryFilter=False,theme='light')
        page.route('**/config/config.json',lambda r:r.fulfill(json=alt_cfg))
        ready();assert page.locator('#previous').is_disabled();assert page.locator('#filters').is_hidden();assert page.locator('#indicator').is_hidden();assert page.locator('.project.is-current').get_attribute('target') is None
        assert page.locator('html').evaluate('(e)=>getComputedStyle(e).colorScheme')=='light'
        page.unroute('**/config/config.json')
        page.route('**/config/config.json',lambda r:r.fulfill(json=cfg))
        page.route('**/images/evalreport.svg',lambda r:r.fulfill(status=404,body=''))
        ready();page.locator('.project.is-current .fallback').wait_for();page.unroute('**/images/evalreport.svg')
        page.route('**/config/projects.json',lambda r:r.fulfill(json=[]));page.goto(base);page.get_by_text('No hay proyectos disponibles.').wait_for();page.unroute('**/config/projects.json')
        assert not errors,errors
        mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
        install_fixture(mobile)
        mobile.goto(base);mobile.locator('.project.is-current').wait_for()
        assert mobile.evaluate('document.documentElement.scrollWidth === innerWidth')
        # Send a real touchscreen swipe through Chromium's input API.
        cdp=mobile.context.new_cdp_session(mobile)
        box=mobile.locator('.project.is-current .project-image').bounding_box();x=box['x']+box['width']*.75;y=box['y']+box['height']*.5
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        for delta in [25,50,80,110]: cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x-delta,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        mobile.wait_for_timeout(450)
        assert mobile.locator('.project.is-current').get_attribute('data-id')=='edu-only'
        browser.close()
        print('OK: navegación, filtros, privacidad, estados, historial, configuración, fallback, modo oscuro y gesto táctil.')
finally:
    server.shutdown();server.server_close()
