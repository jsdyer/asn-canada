"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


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
                page.wait_for_selector('.where-chart li')
                assert 'AS852' in page.inner_text('#where-results')
                page.select_option('#compare','577')
                page.wait_for_selector('.where-chart:nth-child(2) li')
                assert 'AS577' in page.inner_text('#where-results')
                page.select_option('#breakdown','decades')
                page.wait_for_selector('.where-chart li')
                assert 'breakdown=decades' in page.url and 'compare=577' in page.url
                page.reload()
                page.wait_for_selector('.where-chart:nth-child(2) li')
                assert page.input_value('#breakdown') == 'decades'
                with page.expect_download() as totals:
                    page.click('#where-csv')
                assert totals.value.suggested_filename == 'AS852-decades.csv'
                page.select_option('#breakdown','cities')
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
                page.click('summary')
                assert page.locator('#lengths').get_by_text('IPv4 /24',exact=True).count() == 1
                page.fill('#query','no-such-asn-name-here')
                assert page.locator('#title').inner_text() == 'No matching network'
                assert not page.locator('#signals').is_visible()
                page.fill('#query','AS852')
                with page.expect_download() as out:
                    page.click('#export')
                assert out.value.suggested_filename.endswith('.csv')
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: source-backed interaction, CSV and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
