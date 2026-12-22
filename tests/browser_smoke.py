"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import csv
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def national_history(page, base):
    # Public aggregate fixture. No live data service or other repo needed in CI.
    source = '**/ix-ledger/data/membership-history.json'
    archive = dict(schema=1,count=3,latest='2026-12-15',retrieved='2026-12-17',rows=[
        dict(date='2026-11-30',exchanges=28,memberships=936,distinct_asns=642),
        dict(date='2026-12-01',exchanges=28,memberships=935,distinct_asns=641),
        dict(date='2026-12-15',exchanges=28,memberships=947,distinct_asns=647)])
    page.route(source,lambda r:r.fulfill(json=archive))
    page.goto(base+'#history')
    page.wait_for_selector('#history-cards article:nth-child(2)')
    assert page.input_value('#history-mode')=='both'
    assert page.locator('.history-delta').all_text_contents()==['2 more','12 more']
    assert page.get_attribute('#history-ix','href')=='/ix-ledger/?from=2026-12-01&to=2026-12-15#main'
    page.click('#history-count')
    assert page.locator('#history-table tbody tr').count()==2
    for width in (320,390,1280):
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    with page.expect_download() as download:
        page.click('#history-csv')
    with download.value.path().open(newline='',encoding='utf8') as file:
        header,a,b=csv.reader(file)
    assert len(header)==8 and a[4:]==['1634','935','28','641'] and b[4:]==['1636','947','28','647']
    page.select_option('#history-mode','ix')
    assert page.input_value('#history-from')=='2026-11-30'
    page.select_option('#history-from','2026-12-01')
    page.select_option('#history-to','2026-12-01')
    assert page.input_value('#history-from')=='2026-11-30'
    page.select_option('#history-mode','ris')
    assert page.is_hidden('#history-ix')
    assert page.input_value('#history-from')=='2026-11-19'
    page.click('#history a[href="#main"]')
    page.wait_for_selector('#history',state='hidden')
    page.unroute(source)
    page.route(source,lambda r:r.fulfill(json=dict(archive,count=999)))
    page.reload()
    page.click('a[href="#history"]')
    page.wait_for_selector('#history-retry')
    assert page.input_value('#history-mode')=='ris'
    assert 'IX Ledger history unavailable' in page.inner_text('#history-status')
    page.unroute(source)
    page.route(source,lambda r:r.fulfill(json=archive))
    page.click('#history-retry')
    page.wait_for_selector('#history-cards article:nth-child(2)')
    page.route('**/data/history.json',lambda r:r.abort())
    page.reload()
    page.wait_for_selector('#history-retry')
    assert page.input_value('#history-mode')=='ix'
    page.unroute(source)
    page.unroute('**/data/history.json')


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_function("document.querySelector('#title').textContent.includes('AS852')")
                assert 'Distinct IPv4' in page.inner_text('#stats')
                page.wait_for_selector('#graph .mirror li')
                assert page.input_value('#compare')=='577'
                assert 'percentage points' in page.inner_text('#pair-note')
                assert page.locator('.mirror li.highlight').count()==1
                page.click('[data-choose="b"]')
                page.fill('#name-filter','AS812')
                page.press('#name-filter','Enter')
                assert page.is_hidden('#choose')
                page.wait_for_selector('#graph .mirror li')
                assert page.input_value('#compare')=='812'
                page.click('[data-choose="b"]')
                page.fill('#name-filter','Bell')
                page.locator('#choices').get_by_text('AS577',exact=True).click()
                page.wait_for_selector('#graph .mirror li')
                assert page.input_value('#compare')=='577'
                page.click('#counts')
                assert 'unit=count' in page.url and 'addresses' in page.inner_text('#pair-note')
                page.click('#swap')
                page.wait_for_selector('#graph .mirror li')
                assert page.input_value('#network')=='577' and page.input_value('#compare')=='852'
                page.reload()
                page.wait_for_selector('#graph .mirror li')
                assert page.get_attribute('#counts','aria-pressed')=='true'
                assert page.input_value('#network')=='577'
                page.click('#share')
                page.click('#presets [data-a="852"]')
                page.wait_for_selector('#graph .mirror li')
                assert 'unit=count' not in page.url and page.input_value('#network')=='852'
                page.click('#expand')
                assert page.locator('.mirror li:visible').count()>6
                page.locator('#individual summary').click()
                page.wait_for_selector('.where-chart li')
                assert 'AS852' in page.inner_text('#where-results')
                page.select_option('#compare','')
                page.wait_for_selector('#individual[open] .where-chart li')
                assert page.is_hidden('#paired')
                page.select_option('#compare','577')
                page.wait_for_selector('#graph .mirror li')
                page.locator('#individual summary').click()
                page.wait_for_selector('#individual[open] .where-chart:nth-child(2) li')
                assert 'AS577' in page.inner_text('#where-results')
                page.select_option('#breakdown','decades')
                page.wait_for_selector('#graph .mirror li')
                assert 'breakdown=decades' in page.url and 'compare=577' in page.url
                page.reload()
                page.wait_for_selector('#graph .mirror li')
                assert page.input_value('#breakdown') == 'decades'
                with page.expect_download() as totals:
                    page.click('#where-csv')
                assert totals.value.suggested_filename == 'AS852-decades.csv'
                page.select_option('#breakdown','cities')
                page.wait_for_selector('#graph .mirror li')
                page.locator('#individual summary').click()
                page.wait_for_selector('.where-chart:nth-child(2) li')
                page.locator('.where-chart button').first.click()
                assert page.locator('.where-chart').first.locator('li:visible').count() > 5
                page.set_viewport_size({"width": 320, "height": 850})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.set_viewport_size({"width": 1280, "height": 1000})
                page.select_option('#compare','')
                page.select_option('#breakdown','regions')
                if page.locator('#signals button').count():
                    assert 'Blocklist status unknown' in page.inner_text('#signals')
                    assert '10 distinct target IPs' in page.inner_text('#signals')
                    assert 'met the reporting threshold' not in page.inner_text('#signals')
                    page.locator('#signals a').click()
                    assert page.locator('#only').is_checked()
                    assert page.locator('#reports button').count() >= 1
                    page.locator('#only').uncheck()
                page.click('#next')
                page.click('#prev')
                page.fill('#range','/24')
                assert '/24' in page.locator('#ranges tbody td').first.inner_text()
                with page.expect_download() as ranges:
                    page.click('#download')
                assert ranges.value.suggested_filename == 'AS852-ranges.csv'
                page.locator('#ranges button').first.click()
                assert 'AS852' in page.inner_text('#answer')
                assert '#ip=' in page.locator('#answer a[href*="ipsnapshot"]').get_attribute('href')
                page.reload()
                page.wait_for_selector('#answer h3')
                if page.locator('#reports button').count():
                    page.locator('#reports button').first.click()
                    assert 'DShield recorded' in page.inner_text('#answer')
                    assert 'Blocklist status unknown' in page.inner_text('#answer')
                    assert 'Possible scanning or abuse' in page.inner_text('#answer')
                page.fill('#ip','2001:db8::1')
                page.click('#find button')
                assert 'IPv4 only' in page.inner_text('#answer')
                page.fill('#ip','not a valid IP')
                page.click('#find button')
                assert 'Enter one' in page.inner_text('#answer')
                page.fill('#query','TELUS')
                assert page.locator('#network option').count() >= 1
                page.select_option('#family','v4')
                page.locator('summary',has_text='Prefix lengths seen by RIS').click()
                assert page.locator('#lengths').get_by_text('IPv4 /24',exact=True).count() == 1
                page.fill('#query','no-such-asn-name-here')
                assert page.locator('#title').inner_text() == 'No matching network'
                assert not page.locator('#signals').is_visible()
                assert page.is_disabled('#copy-pair')
                page.fill('#query','AS852')
                assert page.input_value('#directory-query')=='AS852'
                with page.expect_download() as out:
                    page.click('#export')
                assert out.value.suggested_filename.endswith('.csv')
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                national_history(page,f"http://127.0.0.1:{server.server_port}/example-tool/")
                assert not errors, errors
                browser.close()
            print("Browser checks passed: source-backed interaction, CSV and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
