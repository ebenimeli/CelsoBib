"""Pruebas de integración con Chromium. pip install playwright; playwright install chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, mimetypes, os, shutil
ROOT=Path(__file__).resolve().parents[1]
# Intercept requests in browser, serving files from disk. No network/server needed.
def route(r):
    from urllib.parse import urlparse, unquote
    rel=unquote(urlparse(r.request.url).path).lstrip('/') or 'index.html'
    p=(ROOT/rel).resolve()
    if ROOT not in p.parents or not p.is_file(): return r.fulfill(status=404,body='Not found')
    r.fulfill(status=200,body=p.read_bytes(),content_type=mimetypes.guess_type(p.name)[0] or 'application/octet-stream')
with sync_playwright() as pw:
    exe=shutil.which('chromium') or shutil.which('chromium-browser')
    browser=pw.chromium.launch(executable_path=exe, args=['--no-sandbox'] if exe else [])
    context=browser.new_context(viewport={'width':1000,'height':760});context.route('https://widget.test/**',route)
    page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto('https://widget.test/examples/custom.html');card=page.locator('[data-projects-widget] .card');card.wait_for(timeout=5000)
    assert card.locator('.message').inner_text()=='Descubre más proyectos';assert card.locator('a').get_attribute('href')=='https://www.ebenimeli.org/projects/'
    assert card.locator('img').evaluate('(el)=>el.complete && el.naturalWidth>0')
    assert card.evaluate('(el)=>el.getBoundingClientRect().left')<30
    card.locator('button').click();card.wait_for(state='detached');card.wait_for(timeout=8000)
    page.evaluate('ProjectsWidget.destroy()')
    page.evaluate('ProjectsWidget.mount({appearance:{theme:"dark"}, timing:{visibleDuration:0}, animation:{entrance:"none"}},{preview:true,immediate:true})');card.wait_for();assert card.evaluate('(el)=>getComputedStyle(el).backgroundColor')=='rgb(37, 37, 39)'
    page.set_viewport_size({'width':320,'height':640});assert card.evaluate('(el)=>el.getBoundingClientRect().right')<=320
    page.goto('https://widget.test/index.html');page.locator('#groups details').first.wait_for();frame=page.frame_locator('#preview');frame.locator('[data-projects-widget] .message').wait_for();assert frame.locator('[data-projects-widget] .message').inner_text()=='Más proyectos'
    page.get_by_label('Mensaje',exact=True).fill('Mi portfolio');assert frame.locator('[data-projects-widget] .message').inner_text()=='Mi portfolio'
    page.locator('#hide').click();frame.locator('[data-projects-widget] .card').wait_for(state='detached');page.locator('#show').click();frame.locator('[data-projects-widget] .card').wait_for()
    assert not errors,errors
    browser.close();print('Pruebas de integración superadas.')
