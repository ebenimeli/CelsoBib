"""Optional regression suite. Requires Python playwright, Chromium and PyMuPDF."""
from pathlib import Path
import json, tempfile, time, os
from playwright.sync_api import sync_playwright
import fitz
root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get('EVALREPORT_TEST_OUTPUT',tempfile.mkdtemp(prefix='evalreport-test-')))
output.mkdir(parents=True,exist_ok=True)
legacy=json.loads((root/'examples/Demostracion.json').read_text())
legacy['appVersion']='1.0.0'
legacy['reportSettings'].update(group=True,tutorial=True)
legacy['settings']['theme']='dark'
legacy['uiState']['view']='profile'
first=legacy['evaluations']['3']['studentIds'][0]
legacy['academicSummaries'].setdefault(first,{})['3']='MARCADOR PRIVADO: media del grupo y nombre de otro alumno.'
legacy['tutorialRecords'].setdefault(first,{})['3']={'Observaciones del tutor':'MARCADOR TUTORIAL PRIVADO'}
legacyfile=output/'legacy.json';legacyfile.write_text(json.dumps(legacy))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
    errors=[];dialogs=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
    html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="css/styles.css">','<style>'+ (root/'css/styles.css').read_text()+'</style>')
    for script in ['libs/jszip.min.js','js/core.js','js/importer.js','js/pdf.js','libs/marked.min.js','js/extras.js','js/app.js']:
        html=html.replace(f'<script src="{script}"></script>','<script>'+ (root/script).read_text()+'</script>')
    # about:blank has no persistent storage; emulate only the theme preference in the test.
    storage='<script>window.testStorage={};Object.defineProperty(window,"localStorage",{value:{getItem:k=>window.testStorage[k]??null,setItem:(k,v)=>window.testStorage[k]=v},configurable:true});</script>'
    start=time.monotonic();page.set_content(html.replace('</head>',storage+'</head>'));page.locator('#splash').wait_for(state='visible');assert page.locator('#splash').inner_text().split()==['EvalReport','Enrique','Benimeli'];assert page.locator('.shell').evaluate('(e)=>e.inert')
    page.screenshot(path=str(output/'splash-light.png'))
    page.locator('#splash').wait_for(state='hidden',timeout=8000);assert time.monotonic()-start>=4.8;assert not page.locator('.shell').evaluate('(e)=>e.inert')
    assert page.locator('#open-project').inner_text()=='Abrir' and page.locator('#save-project').inner_text()=='Guardar'
    page.locator('#json-file').set_input_files(str(legacyfile));page.locator('[data-action="student-pdf"]').wait_for()
    assert page.locator('html').evaluate('(e)=>e.classList.contains("dark")')
    assert 'Seguimiento tutorial' not in page.locator('main').inner_text()
    assert page.locator('[data-tutorial]').count()==0
    assert 'Comparativa con el grupo' in page.locator('main').inner_text()
    page.screenshot(path=str(output/'profile-dark.png'))
    for view in ['load','dashboard','grades','subjects','students','compare','profile','reports','settings']:
        page.locator(f'[data-view="{view}"]').click()
        assert 'JSON' not in page.locator('body').inner_text(),view
        assert not page.locator('#splash').is_visible()
        white=page.locator('main').evaluate('''el=>[...el.querySelectorAll('section, .metric, .upload, .banner, .tablewrap, th, td, input, select, textarea')].filter(e=>{let s=getComputedStyle(e);return s.backgroundColor==='rgb(255, 255, 255)'}).map(e=>e.className)''')
        assert not white,(view,white)
    page.locator('[data-setting="theme"]').select_option('light');assert not page.locator('html').evaluate('(e)=>e.classList.contains("dark")')
    page.locator('[data-setting="theme"]').select_option('dark')
    page.locator('[data-view="reports"]').click();assert page.locator('[data-report="group"], [data-report="tutorial"]').count()==0
    page.screenshot(path=str(output/'reports-dark.png'))
    page.locator('[data-view="profile"]').click();page.locator('#student-select').select_option(first)
    for action,name in [('student-pdf','individual.pdf'),('all-pdf','collective.pdf'),('general-pdf','general.pdf')]:
        if action=="general-pdf":page.locator('[data-view="reports"]').click()
        with page.expect_download(timeout=60000) as dl: page.locator(f'[data-action="{action}"]').click()
        dl.value.save_as(output/name)
    for name in ['individual.pdf','collective.pdf']:
        with fitz.open(output/name) as pdf:
            assert all(p.rect.width==960 and p.rect.height==540 for p in pdf)
            text='\n'.join(p.get_text() for p in pdf)
            for forbidden in ['Dif. grupo','Grupo:','MARCADOR PRIVADO','MARCADOR TUTORIAL PRIVADO','media del grupo','Observaciones del tutor']:
                assert forbidden.lower() not in text.lower(),(name,forbidden)
            if name=='individual.pdf':
                assert len(pdf)==1
                for s in legacy['students']:
                    if s['id']!=first: assert s['name'] not in text
                pdf[0].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(output/'individual-render.png')
            else: assert len(pdf)==len(legacy['evaluations']['3']['studentIds'])
    with fitz.open(output/'general.pdf') as pdf: assert len(pdf)>3; assert 'Comparativa' in '\n'.join(p.get_text() for p in pdf)
    assert any('uso interno docente' in msg for msg in dialogs)
    page.locator('[data-view="profile"]').click()
    with page.expect_download() as dl:page.locator('#save-project').click()
    dl.value.save_as(output/'saved.json');saved=json.loads((output/'saved.json').read_text());assert saved['tutorialRecords']==legacy['tutorialRecords'];assert saved['academicSummaries']==legacy['academicSummaries'];assert saved['evaluations']==legacy['evaluations'];assert saved['appVersion']=='1.4.0'
    assert page.evaluate('window.testStorage["evalreport-theme"]')=='dark';page.close();page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True);page.on('pageerror',lambda e: errors.append(str(e)));page.set_content(html.replace('</head>',storage.replace('window.testStorage={}',"window.testStorage={'evalreport-theme':'dark'}")+'</head>'));page.locator('#splash').wait_for(state='visible');assert page.locator('html').evaluate('(e)=>e.classList.contains("dark")');page.screenshot(path=str(output/'splash-dark.png'));page.locator('#splash').wait_for(state='hidden',timeout=8000)
    page.locator('#json-file').set_input_files(str(output/'saved.json'));page.locator('[data-action="student-pdf"]').wait_for()
    # Verify a fresh project can import the three XLSX files one by one.
    page.on('dialog',lambda d:d.accept())
    page.locator('#new-project').click()
    for k in (1,2,3):
        page.locator(f'[data-excel="{k}"]').set_input_files(str(root/f'examples/Evaluacion_{k}_ficticia.xlsx'))
        page.get_by_text('Validar e importar',exact=True).click()
        page.get_by_text('Incorporar evaluación',exact=True).click()
        assert page.locator(f'[data-drop="{k}"]').get_attribute('class').find('loaded')>=0
    page.get_by_text('Continuar al resumen general →',exact=True).click()
    page.locator('[data-view="compare"]').click()
    assert 'Comparativa' in page.locator('main h1').inner_text()
    assert not errors,errors
    browser.close()
print('Pruebas de navegador y PDF superadas:',output)
