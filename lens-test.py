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
        page.goto(Path('data-lens.html').resolve().as_uri())
        answer=page.locator('#answer')
        expect(answer).to_contain_text('SHA-256')
        for name,phrase in [('Mask','[EMAIL-1]'),('Compare','Changed'),('Timeline','TIME UNKNOWN'),('Transform','received')]:
            page.get_by_role('button',name=name,exact=True).click()
            expect(answer).to_contain_text(phrase)
            assert page.evaluate('document.documentElement.scrollWidth')<=width
        page.click('#sequence button:first-child')
        expect(page.locator('#foot')).to_contain_text('step 1')
        page.fill('#source','UNIQUE_PRIVATE_TEST_395')
        assert page.is_disabled('#copy')
        with page.expect_download() as dl:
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
        page.click('#demoSplunk')
        expect(page.locator('#body')).to_contain_text('Access, portal')
        page.click('#demoDefender')
        expect(page.locator('#body')).to_contain_text('FileCreated')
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
        assert not errors,errors
        assert not requests,requests
        print(width,'passed')
        page.close()
    browser.close()
