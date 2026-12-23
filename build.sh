#!/bin/bash
# Creates the release zip: bash build.sh   (needs zip)
set -e
cd "$(dirname "$0")"; rm -rf dist; mkdir -p dist/cachenova
cp -r assets includes integration languages templates cachenova.php readme.txt uninstall.php LICENSE* dist/cachenova/ 2>/dev/null || true
(cd dist && zip -qr cachenova-release.zip cachenova) && echo dist/cachenova-release.zip
