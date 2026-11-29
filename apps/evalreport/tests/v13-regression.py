"""Template, heatmap and pinned header tests; source or dist (EVALREPORT_APP_DIR)."""
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET
import os, tempfile, subprocess, time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
app=Path(os.environ.get('EVALREPORT_APP_DIR',root))
out=Path(os.environ.get('EVALREPORT_TEST_OUTPUT',tempfile.mkdtemp(prefix='evalreport-v13-')));out.mkdir(parents=True,exist_ok=True)
ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    import re
    html=(app/'index.html').read_text()
    html=re.sub(r'<link\s+rel=["\']?stylesheet["\']?\s+href=["\']?css/styles\.css["\']?\s*/?>',lambda m:'<style>'+ (app/'css/styles.css').read_text()+'</style>',html)
    html=re.sub(r'<script\s+src=["\']?([^"\' >]+)["\']?\s*></script>',lambda m:'<script>'+ (app/m.group(1)).read_text().replace('</script','<\\/script')+'</script>',html)
    storage='<script>window.testStorage={};Object.defineProperty(window,"localStorage",{value:{getItem:k=>window.testStorage[k]??null,setItem:(k,v)=>window.testStorage[k]=v},configurable:true});</script>'
    page.set_content(html.replace('</head>',storage+'</head>'))
    page.locator('.splash-icon svg').wait_for();page.screenshot(path=str(out/'splash-icon.png'));page.locator('#splash').wait_for(state='hidden',timeout=8000)
    assert page.locator('link[rel="icon"]').get_attribute('href')=='favicon.svg'
    assert page.locator('#template-count').input_value()=='10'
    with page.expect_download() as dl:page.locator('[data-action="template-xlsx"]').click()
    template=out/'EvalReport_Plantilla.xlsx';dl.value.save_as(template)
    with ZipFile(template) as z:
        x=ET.fromstring(z.read('xl/worksheets/sheet1.xml'));rows=x.findall('.//s:row',ns);assert len(rows)==1
        headers=[c.find('.//s:t',ns).text for c in rows[0]];assert headers==['Alumnos/as','Pendientes','Nota media','Suspensos','Ausencias Par. Centro','Ausencias Tot. Centro','Ausencias Tot. Materia']+[f'A{i}' for i in range(1,11)]
        assert x.find('.//s:pane',ns).get('state')=='frozen';assert rows[0][0].get('s')=='1';assert rows[0][7].get('s')=='2'
        assert 'xl/styles.xml' in z.namelist();assert not x.findall('.//s:f',ns)
    page.locator('#template-count').fill('3')
    with page.expect_download() as dl:page.locator('[data-action="template-xlsx"]').click()
    custom=out/'custom.xlsx';dl.value.save_as(custom)
    filled=out/'filled.xlsx'
    with ZipFile(custom) as zin, ZipFile(filled,'w') as zout:
        for f in zin.infolist():
            data=zin.read(f.filename)
            if f.filename=='xl/worksheets/sheet1.xml':
                assert b'A3' in data and b'A4' not in data
                data=data.replace(b'</sheetData>',b'<row r="2"><c r="A2" t="inlineStr"><is><t>Prueba, Ada</t></is></c><c r="H2"><v>0</v></c><c r="I2"><v>8.5</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Prueba, Alex</t></is></c><c r="H3"><v>4</v></c><c r="I3"><v>4</v></c></row></sheetData>')
            zout.writestr(f,data)
    page.locator('[data-excel="1"]').set_input_files(str(filled));page.get_by_text('Validar e importar',exact=True).click();page.get_by_text('Incorporar evaluación',exact=True).click();assert '3 asignaturas' in page.locator('[data-drop="1"]').inner_text()
    page.get_by_text('Continuar al resumen general →',exact=True).click();page.locator('[data-view="subjects"]').click();page.get_by_text('Mostrar matriz de correlación de Pearson (pares válidos)').click()
    cells=page.locator('.correlation-cell');assert cells.count()==9
    assert cells.nth(1).locator('span').inner_text()=='-1,00';assert cells.nth(2).locator('span').inner_text()=='—';assert cells.nth(2).evaluate('e=>e.classList.contains("unavailable")');assert cells.nth(1).evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(33, 102, 172)'
    cells.nth(1).locator('button').focus();assert 'Pares válidos: 2' in page.locator('#correlation-detail').inner_text()
    page.locator('#new-project').click();page.locator('[data-action="demo"]').click();page.locator('[data-view="subjects"]').click();page.get_by_text('Mostrar matriz de correlación de Pearson (pares válidos)').click();page.locator('.correlation-legend').scroll_into_view_if_needed();page.locator('#toast').wait_for(state='hidden',timeout=8000);page.locator('.correlation-wrap').screenshot(path=str(out/'heatmap-light.png'));page.locator('#theme-toggle').click();page.locator('.correlation-wrap').screenshot(path=str(out/'heatmap-dark.png'))
    page.locator('[data-view="profile"]').click();page.locator('[data-action="session"]').click();page.locator('.session-nav').wait_for();page.wait_for_timeout(200)
    def scroll_check():
        a=page.locator('.profile-primary').bounding_box();page.locator('main').evaluate('e=>e.scrollTop=500');page.wait_for_timeout(100);b=page.locator('.profile-primary').bounding_box();assert page.locator('main').evaluate('e=>e.scrollTop')>0;assert abs(a['y']-b['y'])<2,(a,b);assert page.locator('.profile-primary').evaluate('e=>getComputedStyle(e).position')=='sticky'
    scroll_check();page.screenshot(path=str(out/'pinned-dark.png'));page.keyboard.press('ArrowRight');assert page.locator('main').evaluate('e=>e.scrollTop')==0;scroll_check();page.locator('#session-theme').click();page.screenshot(path=str(out/'pinned-light.png'))
    page.locator('#session-exit').click();assert page.locator('.profile-primary').evaluate('e=>getComputedStyle(e).position')!='sticky'
    page.evaluate('()=>{document.documentElement.requestFullscreen=()=>Promise.reject(new Error("denied"))}');page.locator('[data-action="session"]').click();page.wait_for_timeout(100);scroll_check();page.set_viewport_size({'width':390,'height':360});page.wait_for_timeout(200);assert page.locator('main').evaluate('e=>e.scrollHeight>e.clientHeight');page.locator('main').evaluate('e=>e.scrollTop=e.scrollHeight');assert page.locator('#summary').bounding_box()['y']<360
    page.locator('#session-exit').click();page.set_viewport_size({'width':1440,'height':1000});page.locator('#new-project').click()
    html=out/'synthetic.xls';html.write_text('<html><body><table><tr><th>Alumnos/as</th><th>Matemáticas</th></tr><tr><td>Prueba, Ada</td><td>7,5</td></tr></table></body></html>')
    page.locator('[data-excel="1"]').set_input_files(str(html));page.get_by_text('Validar e importar',exact=True).click();page.get_by_text('Incorporar evaluación',exact=True).click();assert '1 asignaturas' in page.locator('[data-drop="1"]').inner_text();assert not errors,errors
    browser.close()
print('Pruebas v1.3 superadas:',app,out)
