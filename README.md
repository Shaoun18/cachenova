# CacheNova 1.2.0: install, test and release guide

## Which file is which
| File | Use |
|---|---|
| `cachenova-1.2.0.zip` | Release build. Install this and upload this to WordPress.org. |
| `cachenova-1.2.0-source.zip` | Source, tests and `build.sh`. For GitHub. Never upload to WordPress.org. |

## What changed from 1.1.0
**Security fixes**
1. Password-protected posts could be cached and shown to anyone (reproduced).
2. The file object cache, including password hashes, was downloadable from the web (reproduced).
3. Private (logged-in) cache file names were guessable.
4. A request header could switch off local SSL verification.
5. On multisite, any site admin could change server-wide files.

**Bug fixes**
- Saving a post deleted every plugin's transients (reproduced).
- The scheduled clear made expired transients permanent (reproduced).
- Page cache was shared across domains and protocols.
- Dashboard version label was hard-coded.

**Also:** one clear per save, minified admin files, WordPress version check, headless module foundation (off; no Next.js connection yet, that is a later version).

## Run it on your PC (easiest: LocalWP)
1. Install LocalWP from localwp.com and create a site (PHP 8.0 or newer).
2. WP Admin > Dashboard > Updates: make sure it is on WordPress 7.2 or newer.
3. Plugins > Add New > Upload Plugin > `cachenova-1.2.0.zip` > Install > Activate.
4. Settings > CacheNova.

Do not unzip the release file first. To test the upgrade path, install 1.1.0, change some settings, then upload 1.2.0 and choose "Replace current with uploaded".

## Your manual test checklist
- [ ] Settings save and stay after reload.
- [ ] "Clear Cache Now" and the admin bar button work.
- [ ] Private window, open a page twice: DevTools > Network shows `X-Cache: HIT`.
- [ ] Edit that page, reload: new content shows.
- [ ] Password-protected post: unlock in one browser, a second private window still asks for the password.
- [ ] Object cache (File) on, then off: site keeps working.
- [ ] Early cache on: header `X-Cache-Engine: ACC-Early-Bypass`. Off again: header gone.
- [ ] Database optimize (take a backup first).
- [ ] Your theme and page builder; WooCommerce cart and checkout if you use them.
- [ ] Deactivate and reactivate.

## Automated tests
40 integration tests passed on WordPress 7.2, PHP 8.3, MariaDB 10.11, with no PHP errors logged; the admin screen was also rendered in a simulated browser.

Median server response on a small test site: uncached 46 ms, plugin cache 11 ms, early cache under 1 ms. Your numbers will differ.

To rerun (Linux, macOS or WSL, disposable site only, it deletes cache data and uninstalls settings):
1. Serve-ready WordPress with its URL set to `http://127.0.0.1:8099` and CacheNova installed.
2. `WP=/path/to/wordpress bash tests/run.sh`

**Not tested:** a real browser click-through, nginx/Apache, PHP 8.0, Redis, Memcached, Divi, Elementor, WooCommerce, multisite, PHPCS and Plugin Check. Install the "Plugin Check" plugin and run it before releasing.

## Release to WordPress.org (SVN)
Replace `cachenova` with your directory slug if it differs. You need your SVN password (WordPress.org profile > Account & Security).

```
svn checkout https://plugins.svn.wordpress.org/cachenova cachenova-svn
cd cachenova-svn
rm -rf trunk/*
# copy the CONTENTS of the unzipped cachenova folder into trunk/
svn add --force trunk
svn status | grep '^!' | awk '{print $2}' | xargs -r svn delete
svn status
svn cp trunk tags/1.2.0
svn commit -m "Release 1.2.0: security fixes, transient bug fixes, WordPress 7.2 compatibility" --username YOUR_WPORG_USERNAME
```

Check before committing: `Version: 1.2.0` in `cachenova.php`, `Stable tag: 1.2.0` in `readme.txt`. If release confirmation is enabled, approve the email. The listing can take a few hours to refresh.

**Git commit message**
```
Release 1.2.0

- Security: protect password posts, object cache file, private cache keys
- Fix: keep active transients on save; never revive expired ones
- Perf: single clear per save, minified admin assets
- Add: WP version check, module foundation
- Tested up to WordPress 7.2
```

## WordPress.org search (SEO)
The readme is updated, but nobody can guarantee the #1 spot. Active installs, ratings, resolved support threads and regular updates matter a lot. Answer every support thread, ask happy users for honest reviews, and add real screenshots.

## One version at a time
Test 1.2.0, release it, watch support for a few days, then start 1.3.0. Suggested first item: review private caching for logged-in users, which is on by default and can serve pages with expired security tokens.
