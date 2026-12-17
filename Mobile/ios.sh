#!/bin/bash
set -eu
cd "$(dirname "$0")"
python3 build.py
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
cd iOS
xcodegen generate
xcodebuild -project FretLens.xcodeproj -scheme FretLens -destination 'generic/platform=iOS Simulator' -derivedDataPath ../build/ios CODE_SIGNING_ALLOWED=NO build
