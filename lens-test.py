from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in (375,1280):
        page=browser.new_page(viewport={'width':width,'height':850})
        page.set_default_timeout(6000)
        errors=[]
        requests=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('request',lambda r: requests.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
        page.goto(Path('lens/workspace/index.html').resolve().as_uri())
        answer=page.locator('#answer')
        expect(page.locator('#source')).to_have_value('')
        page.fill('#source','eyJhIjoxfQ==')
        expect(answer).to_contain_text('"a": 1')
        page.click('#editDetected')
        expect(page.locator('#sequence div')).to_have_count(2)
        expect(page.locator('#source')).to_have_value('eyJhIjoxfQ==')
        page.get_by_role('button',name='Auto',exact=True).click()
        page.fill('#source','https://example.test/?x=test_marker_239')
        expect(page.locator('#insights')).to_contain_text('test_marker_239')
        page.click('#clear')
        expect(page.locator('#insights')).to_be_empty()
        page.get_by_role('button',name='Inspect',exact=True).click()
        expect(answer).to_contain_text('SHA-256')
        for name,phrase in [('Mask','[EMAIL-1]'),('Compare','Changed'),('Timeline','TIME UNKNOWN'),('Transform','received')]:
            page.get_by_role('button',name=name,exact=True).click()
            expect(answer).to_contain_text(phrase)
            assert page.evaluate('document.documentElement.scrollWidth')<=width
        page.locator('#sequence button').first.click()
        expect(page.locator('#foot')).to_contain_text('step 1')
        page.fill('#source','UNIQUE_PRIVATE_TEST_395')
        assert page.is_disabled('#copy')
        with page.expect_download() as dl:
            page.click('#planMore summary')
            page.click('#savePlan')
        data=json.loads(dl.value.path().read_text())
        assert data=={'format':'vidrarch-lens-1','actions':['Decode Base64','Format JSON']}
        page.set_input_files('#planFile',{'name':'bad.json','mimeType':'application/json','buffer':b'{"format":"vidrarch-lens-1","actions":["remote"]}'})
        expect(page.locator('#status')).to_contain_text('Unsupported')
        with page.expect_download() as dl:
            page.click('#offline')
        path=dl.value.path()
        assert 'UNIQUE_PRIVATE_TEST_395' not in path.read_text()
        copy=path.with_suffix('.html')
        copy.write_bytes(path.read_bytes())
        page.goto(copy.resolve().as_uri())
        page.fill('#source','SGVsbG8=')
        expect(answer).to_have_text('Hello')
        page.goto(copy.resolve().as_uri()+'?test#inspect')
        expect(answer).to_contain_text('SHA-256')
        page.get_by_role('button',name='Mask',exact=True).click()
        page.fill('#source','<img src=x onerror=alert(1)>')
        page.click('#execute')
        expect(answer).to_contain_text('<img')
        assert answer.locator('img').count()==0
        page.get_by_role('button',name='Events',exact=True).click()
        assert page.input_value('#source')==''
        expect(page.locator('#body tr')).to_have_count(25)
        assert page.evaluate('document.documentElement.scrollWidth')<=width
        page.click('#next')
        expect(page.locator('#body tr')).to_have_count(13)
        page.select_option('#quality','repeat')
        expect(page.locator('#body tr')).to_have_count(1)
        page.click('#demoPostcards')
        expect(page.locator('#body')).to_contain_text('Print, postcard')
        page.click('#demoStudio')
        expect(page.locator('#body')).to_contain_text('Sketch')
        page.click('#pasteBtn')
        page.fill('#paste','user,status\nTEST_ONLY_115,success')
        page.click('#process')
        page.click('#facets button')
        expect(page.locator('#body')).to_contain_text('TEST_ONLY_115')
        with page.expect_download() as dl:
            page.click('#offline')
        assert 'TEST_ONLY_115' not in dl.value.path().read_text()
        page.click('#wipe')
        assert 'TEST_ONLY_115' not in page.content()
        page.get_by_role('button',name='Verify',exact=True).click()
        page.set_input_files('#hashFile',{'name':'sample.bin','mimeType':'application/octet-stream','buffer':b'abc'})
        import hashlib
        page.fill('#expected',hashlib.sha256(b'abc').hexdigest())
        expect(page.locator('#verdict')).to_contain_text('Match')
        page.fill('#expected','0'*64)
        expect(page.locator('#verdict')).to_contain_text('Mismatch')
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
        assert not page.input_value('#expected')
        expect(page.locator('#actual')).to_contain_text('No file')
        page.get_by_role('button',name='Transform',exact=True).click()
        results=page.evaluate("""async()=>{let failures=[];for(const [name,item] of catalog){
          try{const out=await compose(item.example,[name]);if(typeof out!=='string')failures.push(name)}
          catch(e){failures.push(name+' '+e.message)}
        }return [catalog.size,failures]}""")
        assert results==[166,[]],results
        page.fill('#source','hello')
        page.fill('#search','uppercase')
        page.click('#apply')
        expect(answer).to_have_text('HELLO')
        page.click('#append')
        page.click('#sequence div:first-child button:last-child')
        assert page.locator('#sequence div').count()==1
        page.get_by_role('button',name='Diff',exact=True).click()
        expect(answer).to_contain_text('Moonlight')
        page.get_by_role('button',name='Image',exact=True).click()
        import base64
        png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
        page.set_input_files('#imageFile',{'name':'test.png','mimeType':'image/png','buffer':png})
        expect(page.locator('#downloadImage')).to_be_enabled()
        with page.expect_download() as converted:
            page.click('#downloadImage')
        assert converted.value.path().read_bytes().startswith(b'\x89PNG')
        assert not errors,errors
        assert not requests,requests
        print(width,'passed')
        page.close()
    browser.close()

from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in (375,1280):
        page=browser.new_page(viewport={'width':width,'height':850})
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(base+'/')
        for link in ['Workspace','Free tools','GitHub']:
            item=page.locator('header a').filter(has_text=link)
            expect(item).to_be_visible()
            box=item.bounding_box()
            assert box['x']+box['width']<=width and box['y']<300,box
        assert page.evaluate('document.documentElement.scrollWidth')<=width
        page.click('.lens-demo')
        expect(page.locator('#answer')).to_have_text('apple\nfig\npear',use_inner_text=True)
        assert page.locator('#sequence div').count()==2
        page.goto(base+'/')
        page.locator('header a[href="lens/"]').click()
        assert page.locator('article').count()==12
        page.fill('#lookup','photo')
        expect(page.locator('article:visible')).to_have_count(1)
        page.fill('#lookup','uppercase')
        page.get_by_role('link',name='Uppercase',exact=True).click()
        expect(page.locator('#answer')).to_have_text('BLUE SKY 42')
        for slug,phrase in [('units','107.6'),('clean-link','?id=7#reviews'),('writing','afternoon'),('base64','Hello'),('json-formatter','Ocean'),('hash-generator','ba7816bf'),('uuid-generator','-'),('csv-to-json','pear'),('timestamp-converter','2023-11-14'),('text-diff','Meet at 4'),('image','pixels'),('verify','ba7816bf')]:
            page.goto(base+'/lens/')
            page.locator('.cards a[href="'+slug+'/"]').click()
            if slug in ['image','verify']:
                page.set_input_files('#file',{'name':'test.png','mimeType':'image/png','buffer':png if slug=='image' else b'abc'})
            page.click('#run' if slug in ['image','verify','uuid-generator'] else '#demo')
            expect(page.locator('#notice' if slug=='image' else '#result')).to_contain_text(phrase)
            assert page.evaluate('document.documentElement.scrollWidth')<=width,slug
            if slug=='text-diff':
                page.fill('#input','one\ntwo\nthree')
                page.fill('#other','one\nextra\ntwo\nthree')
                page.click('#run')
                expect(page.locator('#notice')).to_contain_text('1 added · 0 removed')
                expect(page.locator('.plus')).to_have_count(1)
            if slug=='csv-to-json':
                expect(page.locator('#preview td').first).to_have_text('pear')
                page.click('#swap')
                expect(page.locator('#result')).to_contain_text('"pear"')
            if slug=='base64':
                page.click('#swap')
                expect(page.locator('#result')).to_have_text('SGVsbG8=')
            if slug=='image':
                expect(page.locator('#notice')).to_contain_text('KiB')
                with page.expect_download() as saved:
                    page.click('#download')
                assert saved.value.path().read_bytes().startswith(b'\xff\xd8')
            if slug=='writing':
                expect(page.locator('#meter')).to_contain_text('3 words')
                page.click('#clear')
                page.set_input_files('#import',{'name':'test.txt','mimeType':'text/plain','buffer':b'test notes'})
                expect(page.locator('#meter')).to_contain_text('2 words')
            if slug=='units':
                page.click('#swap')
                expect(page.locator('#result')).to_have_text('42')
            page.click('#clear')
            expect(page.locator('#out')).to_be_hidden()
        page.goto(base+'/data-lens.html#plan=%5B%22Uppercase%22%5D')
        expect(page.locator('#answer')).to_have_text('BLUE SKY 42')
        assert '/lens/workspace/' in page.url
        page.fill('#source','  moon  ')
        expect(page.locator('#answer')).to_contain_text('MOON')
        page.click('#chainMode')
        page.fill('#search','Trim each line')
        page.press('#search','Enter')
        expect(page.locator('#answer')).to_have_text('MOON')
        assert page.locator('#sequence div').count()==2
        page.uncheck('#live')
        page.fill('#source','earth')
        expect(page.locator('#copy')).to_be_disabled()
        page.click('#execute')
        expect(page.locator('#answer')).to_have_text('EARTH')
        page.check('#live')
        page.fill('#source','pear\npear\napple')
        page.select_option('#starters','0')
        expect(page.locator('#answer')).to_have_text('apple\npear')
        page.click('#emptyPlan')
        expect(page.locator('#sequence div')).to_have_count(0)
        page.fill('#search','')
        page.select_option('#group','Hash')
        expect(page.locator('#libraryList button')).to_have_count(3)
        page.locator('#libraryList button').first.drag_to(page.locator('#sequence'))
        expect(page.locator('#sequence div')).to_have_count(1)
        assert page.evaluate('document.documentElement.scrollWidth')<=width
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
