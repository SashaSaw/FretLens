#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
python3 build.py
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
tools="$sdk/build-tools/36.0.0"
android="$sdk/platforms/android-36/android.jar"
mkdir -p build/android/{classes,assets,dex}
cp build/index.html build/android/assets/
javac --release 11 -cp "$android" -d build/android/classes Android/MainActivity.java
"$tools/d8" --min-api 28 --lib "$android" --output build/android/dex build/android/classes/app/fretlens/practice/*.class
"$tools/aapt2" link -I "$android" --manifest Android/AndroidManifest.xml -A build/android/assets -o build/android/base.apk
(cd build/android/dex && zip -q ../base.apk classes.dex)
"$tools/zipalign" -f 4 build/android/base.apk build/android/aligned.apk
store=build/android/debug.keystore
if [ ! -e "$store" ]; then
  keytool -genkeypair -keystore "$store" -storepass android -alias androiddebugkey -keypass android -dname "CN=FretLens Debug" -keyalg RSA -validity 3650
fi
"$tools/apksigner" sign --ks "$store" --ks-pass pass:android --out build/FretLens.apk build/android/aligned.apk
"$tools/apksigner" verify build/FretLens.apk
echo 'Built Mobile/build/FretLens.apk'
