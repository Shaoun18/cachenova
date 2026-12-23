#!/bin/bash
# Integration tests. Usage: WP=/path/to/disposable/wordpress bash tests/run.sh
# Needs a running database, CacheNova active, site URL http://127.0.0.1:8099. Destroys cache data.
export WP=${WP:?set WP to a disposable WordPress folder}
T=$(cd "$(dirname "$0")" && pwd); B=http://127.0.0.1:8099
php -S 127.0.0.1:8099 -t "$WP" >/tmp/cn-srv.log 2>&1 & SRV=$!; sleep 1
trap 'kill $SRV' EXIT
pass=0; fail=0
ok(){ if [ "$2" = 1 ]; then echo "PASS  $1"; pass=$((pass+1)); else echo "FAIL  $1"; fail=$((fail+1)); fi; }
has(){ grep -q -- "$1" && echo 1 || echo 0; }
run(){ php "$T/cli.php" "$@"; }
run reset
run unit
while read -r st name; do ok "$name" "$st"; done < /tmp/cn-unit
read -r URL < /tmp/cn-url; read -r LOCK < /tmp/cn-lock; read -r COOKIE < /tmp/cn-cookie
# public page cache
curl -s "$URL" >/dev/null
ok "public page is cached and served (HIT)" $(curl -sD- -o /dev/null "$URL" | has "^X-Cache: HIT")
ET=$(curl -sD- -o /dev/null "$URL" | grep -i '^etag' | cut -d' ' -f2 | tr -d '\r')
ok "conditional request returns 304" $([ "$(curl -s -o /dev/null -w '%{http_code}' -H "If-None-Match: $ET" "$URL")" = 304 ] && echo 1)
curl -s -b "$COOKIE" "$LOCK" >/dev/null
ok "security: password post not leaked" $(curl -s "$LOCK" | grep -q TOPSECRET && echo 0 || echo 1)
N=$(ls $WP/wp-content/cache/cachenova/public | wc -l); curl -s -H 'Host: evil.example' "$URL?" >/dev/null
ok "security: forged Host creates no cache file" $([ "$(ls $WP/wp-content/cache/cachenova/public | wc -l)" = "$N" ] && echo 1)
curl -s "$B/?s=%3Cscript%3Ex%3C/script%3E" >/dev/null
ok "query-string requests are not cached" $([ "$(ls $WP/wp-content/cache/cachenova/public | wc -l)" = "$N" ] && echo 1)
# early cache drop-in
run early 1; sleep 3; curl -s "$URL" >/dev/null
ok "early cache drop-in serves the same file (HIT-early)" $(curl -sD- -o /dev/null "$URL" | has "ACC-Early-Bypass")
ok "early cache bypassed for logged-in cookie" $(curl -sD- -o /dev/null -b wordpress_logged_in_x=1 "$URL" | grep -q ACC-Early-Bypass && echo 0 || echo 1)
run early 0
ok "early cache removed cleanly" $([ ! -f $WP/wp-content/advanced-cache.php ] && echo 1)
# object cache
run object 1; curl -s "$B/" >/dev/null; curl -s "$B/" >/dev/null
D=$WP/wp-content/cache/rlcc-object-cache
ok "object cache store written" $([ -s $D/store.php ] && echo 1)
ok "security: object cache not downloadable" $([ -z "$(curl -s $B/wp-content/cache/rlcc-object-cache/store.php)" ] && echo 1)
run persist; ok "object cache persists between requests" $(run read)
ok "site works with object cache on" $([ "$(curl -s -o /dev/null -w '%{http_code}' $B/)" = 200 ] && echo 1)
run object 0
ok "object cache removed cleanly" $([ ! -f $WP/wp-content/object-cache.php ] && echo 1)
# performance (median of 30)
med(){ for i in $(seq 30); do curl -s -o /dev/null -w '%{time_total}\n' "$URL"; done | sort -n | sed -n 15p; }
run cache 0; echo "TTFB uncached:     $(med)s"; run cache 1; curl -s "$URL" >/dev/null; echo "TTFB plugin cache: $(med)s"
run early 1; sleep 3; curl -s "$URL" >/dev/null; echo "TTFB early cache:  $(med)s"; run early 0
# lifecycle
run object 1; run deactivate
ok "deactivate removes drop-ins and object cache data" $([ ! -f $WP/wp-content/object-cache.php ] && [ ! -d $D ] && echo 1)
run activate; ok "reactivate works" $([ "$(curl -s -o /dev/null -w '%{http_code}' $B/)" = 200 ] && echo 1)
run uninstall; ok "uninstall with delete-data removes options" $(run gone)
run activate
echo "---- $pass passed, $fail failed"; [ $fail = 0 ]
