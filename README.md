# ASN Canada

[Explore Canadian ASNs](https://coolcode.ca/asn-canada/)

Search a Canadian registration by name or ASN. Sort by address space or prefix count, inspect individual ranges, and download the matching directory or selected ranges as CSV. Import large IPv6 integers as text in spreadsheets to preserve all digits.

<!-- coolcode:guide -->
Open National history to compare announced Canadian network numbers with exchange memberships. Shared dates use observations from both archives. Switch to a single source for every saved date. Download the selected totals or carry two dates into IX Ledger.
Compare TELUS AS852 with Bell AS577. Switch between province, city, country and registry decade, then download each network’s counts. A single city label can stand in for many locations. No address is contacted.
Try AS852 and compare its distinct IPv4 total with its overlapping announcements. Pick an example IP or enter your own to find covering ranges. The DShield table shows individual IPv4 addresses reported by at least ten targets for one destination port and protocol. Follow up in IP Snapshot or RPKI Guard. Reports can include ordinary traffic, and a missing match gives no assurance of safety.
<!-- /coolcode:guide -->

The registry selection uses [RIPEstat’s country-ASN report](https://stat.ripe.net/data/country-asns/data.json?resource=ca&lod=1). The country identifies a registration and gives no physical router location. Labels come from the [RIPE ASN name file](https://ftp.ripe.net/ripe/asnames/asn.txt). A missing name leaves the registry number searchable.

The IPv4 and IPv6 breakdowns count each exact prefix whose single-number origin matches the ASN and which at least ten [RIPE RIS peers](https://ris.ripe.net/docs/ris-whois/) observed in their combined tables. Default routes and AS-set origins are excluded. These are observed prefix counts. Address space utilization, customer counts and network ownership require different records. Country routing and prefix clocks can differ. The interface displays the date attached to each source.

**Sources and coverage** also compares the two lists. A registration can be listed as unrouted in the country report while showing qualifying prefixes in a separate RIS snapshot, or the reverse. The comparison counts each network once across both address families. The `visibility` fields in [status.json](web/data/status.json) include the registration numbers exclusive to each list, totals for each family, their union, the overlap with the routed registry list and a digest of the normalized network rows. The release checks reconcile them against [networks.json](web/data/networks.json) and verify prefix totals and address coverage against the saved routes. These figures do not change either source’s date or classification.

## Compare IPv4 distributions

The first view compares [TELUS and Bell by region](https://coolcode.ca/asn-canada/?network=852&compare=577#footprint). Search by name or number to change the primary selection. Choose a second network or **One network** for the original standalone view. Use **Swap networks** to reverse the pair and reset directory filters. Group by region, country, city label or registry decade. Each selection uses the saved comparison edition identified under the chart.

**Share (%)** uses the total distinct IPv4 addresses within each network, including unmatched addresses. Both tracks span 0 to 100%. **Addresses** uses a common scale from zero to the larger network total. The highlighted row shows the largest absolute difference between comparable named labels, using unrounded values. It excludes pooled categories, unknown labels and the catch-all for addresses outside Canada. A dash indicates a city that could be included in the other network’s pooled city labels. Only the individual published counts go into the CSV. Recreate a share by dividing Addresses by Network total and multiplying by 100.

**Copy link** includes the network numbers, grouping and selected unit. It leaves off directory search text and any separate lookup fragment. A shared link uses the edition on the site when it opens. Add comparison shortcuts as label and two ASN numbers in `web/compare.mjs`. Unavailable examples are skipped. The family summary in National history counts each qualifying network once in the IPv4 only, IPv6 only or both category for the displayed RIS day. A registration can have no qualifying announcements.

## National history

[Compare national totals](https://coolcode.ca/asn-canada/#history) on shared dates or choose one source to see all its observations. The first two shared days are December 1 and 15, 2026. The announced count moved from 1,634 to 1,636 and the exchange membership count from 935 to 947. These two changes describe different populations. They cannot tell us which networks joined exchanges or whether one change caused the other.

* The [RIPE summary](https://coolcode.ca/asn-canada/data/history.json) counts a Canadian registration once if the RIS snapshot shows a qualifying announcement in either address family. Dual-stack networks count once. Both RIS files must share a date. The separate registry date identifies the registration list, which can be older. The RIPEstat routed flag follows its own clock and definition.
* The [IX Ledger summary](https://coolcode.ca/ix-ledger/data/membership-history.json) uses CAIDA’s archived PeeringDB listings. It counts one membership per ASN per Canadian exchange. A network registered abroad can qualify. Each snapshot also counts distinct network numbers across the listed exchanges. These are listings, with no inference about traffic, commercial relationships or ownership.
* The join uses exact calendar days, with no interpolation or substitution of a nearby observation. Each bar starts at zero on a separate scale. Single-source CSVs leave measures from the other source blank.

Opening National history requests just two additional same-origin aggregate files. It sends no search, network or address to IX Ledger. The optional link to an individual exchange carries only the chosen dates. A missing, malformed or delayed source leaves the other series available. The page flags observations more than 14 days old and shows both latest dates.

## Counting addresses

We collapse nested, duplicated and adjacent ranges separately for each origin and family, then sum their sizes including endpoints. We repeat that union across all registrations for the directory total. Two origins may cover the same IP, so adding their individual totals can overcount. A more specific route, possibly outside the Canadian selection, may carry traffic instead. One IPv6 /64 equivalent is 2⁶⁴ addresses. The example IP is selected arithmetically and may be unused. No hosts are probed.

## Where do the addresses map?

[Compare TELUS and Bell](https://coolcode.ca/asn-canada/?network=852&compare=577#footprint). We join each origin’s distinct visible IPv4 ranges to two public bulk sources. We count every overlapping address arithmetically, without looking up individual subscribers. A shared address can appear in both networks. Every view includes unmatched addresses in its denominator. Display percentages are rounded.

* [IP Geolocation by DB-IP](https://db-ip.com). We aggregate the monthly [City Lite CSV](https://db-ip.com/db/download/ip-to-city-lite) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Location labels can reflect a central office or a default. Neighbourhood names stay separate. The city view shows up to ten labels with at least 256 addresses each. Other named cities are pooled separately from missing labels. No coordinates or individual location records are published.
* The [NRO delegated statistics](https://ftp.ripe.net/pub/stats/ripencc/nro-stats/latest/) give dates for assigned or allocated address ranges. See the [file specification](https://www.arin.net/reference/research/statistics/nro_extended_stats_format.pdf). A date can precede a transfer. It cannot establish how long the current network has used the addresses.

## Reading individual reports

The [DShield daily sources feed](https://isc.sans.edu/feeds_doc.html) comes from SANS Technology Institute, [Internet Storm Center](https://isc.sans.edu/). We sample one file per weekly refresh. The date is the file update time. The [adapted extract](web/data/reports.json) is distributed under [CC BY-NC-SA 2.5](https://creativecommons.org/licenses/by-nc-sa/2.5/) as marked in the feed. It keeps IPv4 rows inside the visible ranges with at least ten distinct reporting targets. For each exact source IP we show the row with the most targets, breaking ties by reports, port and protocol in descending order. Counts refer to that row alone.

The ten-target cutoff is a CoolCode display choice. DShield publishes a separate network blocklist. ASN Canada does not check blocklist membership. DShield warns these unfiltered observations contain false positives. Spoofing, legitimate scans, shared addresses, reassignment and routing changes all complicate attribution. An IP can appear under several covering announcements. Never infer intent, ownership or network-wide reputation from this match. A missing match may reflect coverage, timing or the threshold. Live third-party records can differ.

The directory search and filters appear in the page query string. The separate IP lookup runs locally and puts a checked address in the URL fragment. Shared links reveal their contents. Follow-up links pass the IP to the chosen tool or website. IP Snapshot provides exposure context and RPKI Guard checks routing authorization. Neither establishes malicious activity.

## Expand or customize

The normal refresh updates `web/data/history.json` from the validated registration rows. A newer run on the same RIS day replaces that day, including when the registry advances. Mixed IPv4 and IPv6 dates leave the earlier history intact. The offline build reconciles the latest comparable totals against the directory and matches the set of announcing numbers to the published route coverage. The aggregate schema carries a source date in `latest`, a collection date in `retrieved` and a row count in `count`.

To audit the backfill, use a full mainline clone and run `python3 scripts/announcement_history.py > /tmp/asn-history.json`, then `diff -u web/data/history.json /tmp/asn-history.json`. Inspect discrepancies before replacing any records. The initial backfill reviewed ten captures from November 19 through December 16, 2026 and kept the last on each of eight RIS dates. The historical and current layouts preserve the same two family histograms. Review any new layout or visibility threshold separately before combining it with this series. Keep the 10-peer rule in the collector, history validator, browser checks, visible labels and tests synchronized. IX Ledger regenerates its own summary from dated files during every offline build.

## Updating the edition

The comparison is regenerated by `scripts/footprint.py` during the same refresh. Allow about 1 GB of temporary space for the verified CSV. The collector checks the publisher’s uncompressed SHA-1 digest, the NRO IPv4 record count and range ordering. It writes `web/data/footprint.json` and small files grouped by ASN remainder. The browser loads only the groups needed. If a source fails, the workflow warns and retains the complete previous comparison with its original route date and totals. Check `retained` and `routes` in the metadata after a refresh. Review upstream changes and run the refresh again before advancing the date. To adjust city pooling, update `compact`, the page explanation and tests together.

The weekly GitHub Action refreshes and validates the edition before replacing it. Run `python scripts/refresh.py` to update it, `node --test tests/*.test.mjs` and `python -m unittest discover -s tests` to check it, and `python scripts/build.py` to produce an offline-buildable Pages site.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/asn-canada/actions) with the [published freshness data](https://coolcode.ca/asn-canada/data/status.json).
<!-- /schedule-reliability -->
