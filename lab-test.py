from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (375, 1280):
        page = browser.new_page(viewport={"width":width,"height":850})
        page.goto(Path('lab.html').resolve().as_uri())
        assert page.locator('#cards button').count() == 6
        for i, sequence in enumerate(['RCU','RCC','RCU','RUC','RCRR','RCU']):
            page.locator('#cards button').nth(i).click()
            for j, expected in enumerate(sequence):
                page.select_option('#observation',index=j)
                assert page.inner_text('#result strong')[0] == expected, (width,i,j,expected,page.inner_text("#result"))
                assert page.evaluate('document.documentElement.scrollWidth') <= width
        page.close()
    browser.close()
