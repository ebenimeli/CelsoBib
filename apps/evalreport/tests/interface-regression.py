"""UI regression: Playwright + Chromium. Test native fullscreen and CSS fallback."""
from pathlib import Path
import os, time, json, tempfile
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('EVALREPORT_TEST_OUTPUT',tempfile.mkdtemp(prefix='evalreport-ui-')));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="css/styles.css">','<style>'+ (root/'css/styles.css').read_text()+'</style>')
    for script in ['libs/jszip.min.js','js/core.js','js/importer.js','js/pdf.js','libs/marked.min.js','js/extras.js','js/app.js']:
        html=html.replace(f'<script src="{script}"></script>','<script>'+ (root/script).read_text()+'</script>')
    storage='<script>window.testStorage={};Object.defineProperty(window,"localStorage",{value:{getItem:k=>window.testStorage[k]??null,setItem:(k,v)=>window.testStorage[k]=v},configurable:true});</script>'
    start=time.monotonic();page.set_content(html.replace('</head>',storage+'</head>'));page.locator('#splash').wait_for()
    page.wait_for_timeout(700)
    def progress():return page.locator('.splash-fill').evaluate('e=>new DOMMatrix(getComputedStyle(e).transform).a')
    a=progress();assert 0<a<.5,a
    page.wait_for_timeout(1700);b=progress();assert a<b<1,(a,b)
    page.screenshot(path=str(out/'splash-progress.png'))
    page.locator('#splash').wait_for(state='hidden',timeout=8000);assert time.monotonic()-start>=4.5
    page.locator('[data-action="demo"]').click()
    page.locator('#theme-toggle').click();assert page.locator('html').evaluate('e=>e.classList.contains("dark")')
    assert page.locator('#theme-toggle').get_attribute('aria-label')=='Activar modo claro'
    page.locator('[data-view="settings"]').click();assert page.locator('[data-setting="theme"]').input_value()=='dark'
    page.locator('#theme-toggle').click();assert page.locator('[data-setting="theme"]').input_value()=='light'
    page.locator('[data-setting="theme"]').select_option('dark');assert page.locator('#theme-toggle').get_attribute('aria-label')=='Activar modo claro'
    page.locator('[data-view="grades"]').click()
    def aligned():
        rects=[page.locator(q).bounding_box() for q in ['#eval-select','[data-action="export-xlsx"]','[data-action="export-csv"]']]
        assert max(r['y'] for r in rects)-min(r['y'] for r in rects)<=1,rects
        assert max(r['height'] for r in rects)-min(r['height'] for r in rects)<=1,rects
    aligned();page.screenshot(path=str(out/'grades-aligned-dark.png'))
    page.set_viewport_size({'width':390,'height':844});assert page.locator('.heading-actions').evaluate('e=>e.scrollWidth<=e.clientWidth+1');page.set_viewport_size({'width':1440,'height':1000})
    page.locator('[data-view="profile"]').click();page.locator('#sort').select_option('mean');page.locator('[data-action="reverse"]').click()
    options=page.locator('#student-select option').evaluate_all('es=>es.map(e=>e.value)');assert len(options)>2
    page.locator('#student-select').select_option(options[1]);page.locator('[data-action="session"]').click();page.locator('.session-nav').wait_for();assert not page.locator('.top').is_visible();assert not page.locator('#nav').is_visible();assert not page.locator('.heading').is_visible();assert not page.locator('.profile-filters').is_visible();assert page.locator('#session-position').inner_text()==f'2 / {len(options)}'
    page.keyboard.press('ArrowRight');assert page.locator('#student-select').input_value()==options[2]
    page.locator('[data-session-move="prev"]').click();assert page.locator('#student-select').input_value()==options[1]
    page.keyboard.press('Home');assert page.locator('#student-select').input_value()==options[0];assert page.locator('[data-session-move="prev"]').is_disabled()
    page.keyboard.press('End');assert page.locator('#student-select').input_value()==options[-1];assert page.locator('[data-session-move="next"]').is_disabled()
    page.locator('#session-theme').click();assert not page.locator('html').evaluate('e=>e.classList.contains("dark")');assert page.locator('.session-nav').is_visible()
    page.locator('#session-theme').click();page.screenshot(path=str(out/'fullscreen-dark.png'))
    page.keyboard.press('Escape');page.locator('.session-nav').wait_for(state='hidden');assert page.locator('.top').is_visible();assert page.locator('#student-select').input_value()==options[-1];assert page.locator('#sort').input_value()=='mean';assert page.locator('[data-action="reverse"]').inner_text().endswith('Descendente')
    # Force request failure to exercise the CSS fallback independently.
    page.evaluate('''()=>{document.documentElement.requestFullscreen=()=>Promise.reject(new Error('denied'));document.documentElement.webkitRequestFullscreen=undefined}''')
    page.locator('[data-action="session"]').click();page.wait_for_timeout(150);assert page.locator('.session-nav').is_visible();assert not page.locator('.top').is_visible();assert not page.evaluate('!!document.fullscreenElement')
    page.keyboard.press('ArrowLeft');assert page.locator('#student-select').input_value()==options[-2];page.locator('#session-exit').click();assert page.locator('.top').is_visible();assert not page.locator('.session-nav').is_visible()
    assert not errors,errors
    browser.close()
print('Pruebas de interfaz superadas:',out)
