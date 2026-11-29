"""Photo zoom, public Markdown and recommendation. Chromium with embedded resources and simulated clipboard."""
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
import base64, json, os, tempfile, re
root=Path(__file__).resolve().parents[1]
app=Path(os.environ.get('EVALREPORT_APP_DIR',root))
out=Path(os.environ.get('EVALREPORT_TEST_OUTPUT',tempfile.mkdtemp(prefix='evalreport-v14-')));out.mkdir(parents=True,exist_ok=True)
project=json.loads((root/'examples/Demostracion.json').read_text());first=project['evaluations']['3']['studentIds'][0]
# Fictitious portrait, not a real student photo.
im=Image.new('RGB',(320,400),'#b5d3ec');draw=ImageDraw.Draw(im);draw.ellipse((102,65,218,181),fill='#526c92');draw.rounded_rectangle((62,190,258,380),radius=55,fill='#526c92');buf=BytesIO();im.save(buf,format='JPEG');project['photos'][first]={'mime':'image/jpeg','data':base64.b64encode(buf.getvalue()).decode(),'width':320,'height':400};project['uiState']={'view':'profile','studentId':first};project['settings']['theme']='light'
fixture=out/'fictional-photo.json';fixture.write_text(json.dumps(project))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':1440,'height':1000});page=ctx.new_page();errors=[];external=[]
    page.on('pageerror',lambda e: errors.append(str(e)));page.on('request',lambda r:external.append(r.url) if r.url.startswith(('http://','https://')) else None)
    html=(app/'index.html').read_text()
    html=html.replace('<link rel="stylesheet" href="css/styles.css">','<style>'+ (app/'css/styles.css').read_text()+'</style>')
    html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (app/m.group(1)).read_text().replace('</script','<\\/script')+'</script>',html)
    storage='<script>window.testStorage={};Object.defineProperty(window,"localStorage",{value:{getItem:k=>window.testStorage[k]??null,setItem:(k,v)=>window.testStorage[k]=v},configurable:true});Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{window.testClipboard=t},readText:async()=>window.testClipboard},configurable:true});</script>'
    page.set_default_timeout(10000);page.set_content(html.replace('</head>',storage+'</head>'));page.locator('#splash').wait_for(state='hidden',timeout=8000)
    assert page.locator('#tabs button').evaluate_all('bs=>bs.slice(-3).map(b=>b.lastChild.textContent.trim())')==['Configuración','Acerca de…','Recomendar']
    page.locator('[data-view="about"]').click();page.locator('#about-content h2').first.wait_for();assert 'GlobalEduca' in page.locator('#about-content').inner_text();assert '1.4.0' in page.locator('.about-brand').inner_text();assert page.locator('#about-content ol li').count()==6
    page.screenshot(path=str(out/'about-light.png'));page.locator('#theme-toggle').click();page.screenshot(path=str(out/'about-dark.png'))
    # Verify safe Markdown: headings, table, emphasis, quotation, code, no script/HTML/images/unsafe links.
    page.evaluate('''()=>ER.renderMarkdown(document.querySelector('#about-content'), '# Título\\n\\n**Negrita** *Cursiva*\\n\\n| A | B |\\n|---|---|\\n| 1 | 2 |\\n\\n> cita\\n\\n---\\n\\n`código`\\n\\n<script>alert(1)</script>\\n\\n<img src="https://example.invalid/a" onerror="alert(1)">\\n\\n[mal](javascript:alert(1)) [bien](https://www.ebenimeli.org/) ![foto](https://example.invalid/foto)')''')
    for tag in ['h1','strong','em','table','blockquote','hr','code']:assert page.locator('#about-content '+tag).count()==1,tag
    assert page.locator('#about-content script, #about-content img, #about-content [onerror]').count()==0
    assert page.locator('#about-content a[href^="javascript:"]').count()==0
    # Offline source is available even after navigating away from the view.
    page.locator('[data-view="load"]').click();page.locator('[data-view="about"]').click();assert 'GlobalEduca' in page.locator('#about-content').inner_text()
    # Recommendation without navigating, clipboard success and manual fallback.
    page.locator('[data-recommend]').click();assert page.locator('#recommend-dialog').is_visible();assert page.locator('#recommend-url').input_value()=='https://www.ebenimeli.org/apps/evalreport';page.wait_for_timeout(220);page.screenshot(path=str(out/'recommend-dark.png'))
    page.locator('#recommend-copy').click();page.get_by_text('¡Enlace copiado!',exact=True).wait_for();assert page.evaluate('navigator.clipboard.readText()')=='https://www.ebenimeli.org/apps/evalreport';page.keyboard.press('Escape');assert not page.locator('#recommend-dialog').is_visible();assert page.locator('[data-recommend]').evaluate('e=>document.activeElement===e');assert page.locator('#about-content').is_visible()
    page.evaluate('''()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(Error('denegado'))},configurable:true});document.execCommand=()=>false}''')
    page.locator('[data-recommend]').click();page.locator('#recommend-copy').click();page.get_by_text('Enlace seleccionado.',exact=False).wait_for();assert page.locator('#recommend-url').evaluate('e=>e.selectionEnd-e.selectionStart')==len('https://www.ebenimeli.org/apps/evalreport');page.mouse.click(10,10);assert not page.locator('#recommend-dialog').is_visible()
    # Photo zoom, no reflow and correct aspect, close on exit and keyboard.
    page.locator('#json-file').set_input_files(str(fixture));thumb=page.locator('.photo-zoom-trigger');thumb.wait_for();thumb.locator('img').evaluate('e=>e.decode()');page.evaluate('window.scrollTo(0,0)');page.mouse.move(1400,950);page.wait_for_timeout(150);before=thumb.bounding_box();page.mouse.move(before['x']+before['width']/2,before['y']+before['height']/2);overlay=page.locator('.photo-preview');overlay.wait_for();page.wait_for_timeout(200);box=overlay.bounding_box();assert abs(box['width']/box['height']-.8)<.01;assert abs(box['height']-before['height']*2.5)<2,(box,before);assert abs(box['y']-before['y'])<2;assert thumb.bounding_box()==before;page.screenshot(path=str(out/'zoom-light.png'))
    page.mouse.move(1400,950);overlay.wait_for(state='detached');thumb.focus();page.keyboard.press('Enter');overlay.wait_for();page.keyboard.press('Escape');overlay.wait_for(state='detached')
    page.locator('[data-action="session"]').click();page.wait_for_timeout(300);before=thumb.bounding_box();page.mouse.move(before['x']+before['width']/2,before['y']+before['height']/2);overlay.wait_for();box=overlay.bounding_box();assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=1440 and box['y']+box['height']<=1000
    page.locator('main').evaluate('e=>e.scrollTop=500');page.wait_for_timeout(200);assert overlay.is_visible();page.screenshot(path=str(out/'zoom-fullscreen.png'));page.keyboard.press('ArrowRight');overlay.wait_for(state='detached');assert page.locator('.photo-zoom-trigger').count()==0;page.locator('[data-session-move="prev"]').click();thumb.wait_for();page.locator('#session-exit').click()
    # CSS fallback, narrow viewport and touch-style activation.
    page.evaluate('()=>{document.documentElement.requestFullscreen=()=>Promise.reject(Error("denegado"))}');page.locator('[data-action="session"]').click();page.set_viewport_size({'width':390,'height':450});page.wait_for_timeout(200);thumb.focus();page.keyboard.press('Enter');overlay.wait_for();box=overlay.bounding_box();assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=390.1 and box['y']+box['height']<=450.1;page.keyboard.press('Escape');overlay.wait_for(state='detached');page.locator('#session-exit').click()
    # Privacy setting suppresses photo and preview.
    page.set_viewport_size({'width':1440,'height':1000});page.locator('[data-view="settings"]').click();page.locator('[data-setting="privacy"]').check();page.locator('[data-view="profile"]').click();assert page.locator('.photo-zoom-trigger').count()==0
    assert not errors,errors;assert not external,external
    ctx.close();browser.close()
print('Pruebas v1.4 superadas:',app,out)
