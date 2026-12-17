# FretLens on iPhone and Android

Generate an editable tab from a local video on iPhone or Android. The bundled Basic Pitch model runs offline. The phone keeps its own library, playlists and note corrections.

<img src="../docs/phone-library.png" width="270" alt="Library"> <img src="../docs/phone-score.png" width="270" alt="Practice screen">

Home shows the latest session and resume position. Songs lists the library alphabetically. Use Playlists to build a practice set, or tap the plus beside a song to add it to several lists.

## Generate tabs from a video

1. Tap **Import → Generate tabs from video** and select a clip. Start with a short MP4 containing AAC audio and clear guitar. Codec support depends on the device. Large videos can exceed available memory during decoding.
2. Keep the app open during analysis. The video, waveform, pitches and string assignments are saved together locally. Reopening the saved song reuses its tab.
3. Tap Play to follow the score. Use **Show video** or **Hide video** to change the space available for tabs. Tap a string to add a note or hold a number to correct it.

Direct imports analyse the complete soundtrack. Vocals and other instruments can create extra notes. The phone uses video for playback and derives fingerings from audio. For six-stem separation and a guitar-muted accompaniment, use the Mac workflow below.

## Practise a loop

Tap **Loop** to immediately repeat one row’s duration from the playhead. Drag across the waveform to replace the loop and start playing at A. The range between A and B stays mint. Drag either handle to change its boundary, or tap **Clear** to stop looping.

## Move a song

1. Open the analysed session in FretLens on the Mac and choose **Send to phone**. Choose a filename ending in `.fretlens`. Finder reveals the file when it is ready.
2. Transfer the file to Files on iPhone or Downloads on Android with AirDrop, USB or a file service you choose.
3. Open FretLens on the phone, choose **Import → Open a Mac session** and select that file. If a picker filters unknown types, choose all files.
4. Tap the mix button above the score to select **Original**, **Guitar only** or **No guitar**. Tap play, tap a note to seek, or drag the waveform. Open the sliders menu. Use **Full page** to read the whole piece or **Fixed row** for one line at a time. Swipe vertically to browse the full score. Tap a chord label to inspect that grip.
5. Tap an empty spot on a string to add a note, or press and hold a number to correct it. Scroll the fret wheel and tap **Done**. Hold a fret and choose **Delete** to remove only that note. Drag a note to move it, or hold it, choose **Move** and tap an empty spot. To scroll the page, swipe between the numbers. The two curved arrows undo and redo edits while the session stays open. Changes are local to the imported copy. Export a new session from the Mac to transfer later Mac changes. Importing a second file creates a separate session.

The file contains audio and note data. Only share it with people who should have access. Keep the original export as a backup. Removing the app or clearing web storage can remove the phone library. The phone does not sync changes back to the Mac.

## Shared build dependencies

Install Python 3, Node.js and npm. The build reads the ONNX model from the project’s Basic Pitch installation. If you already ran the Mac setup you have the model. For a mobile-only build, run these commands from the repository root.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install --no-deps basic-pitch==0.4.0
npm ci --prefix Mobile --ignore-scripts
node Mobile/test.js
```

The model, ONNX Runtime Web and notices are included in the built app. No download is needed on the phone. Licences are available under **Import → Open-source licences**.

## Build for iPhone

Use a Mac with Xcode, the iOS SDK, Python 3 and [XcodeGen](https://github.com/yonaskolb/XcodeGen). From the repository root run

```sh
brew install xcodegen
./Mobile/ios.sh
open Mobile/iOS/FretLens.xcodeproj
```

The script builds the simulator target. In Xcode select the FretLens target and your signing team under Signing & Capabilities. Choose a unique bundle identifier, select your connected iPhone and run. The deployment target is iOS 17. A simulator build cannot be installed on a physical iPhone.

## Build for Android

Install JDK 21, Python 3, Android SDK Platform 36 and Build Tools 36.0.0. Set `ANDROID_HOME` to the SDK directory if it differs from `~/Library/Android/sdk`. Use a recent Android System WebView. From the repository root run

```sh
./Mobile/android.sh
adb install -r Mobile/build/FretLens.apk
```

The second command requires platform tools and an authorised Android device. Alternatively, transfer the APK and install it from the device. This development APK uses a local debug keystore created under Mobile/build. Keep that keystore for upgrades on your own device. A release for distribution needs its own signing process.

## Components

- **Mobile/Web/transcribe.js** decodes the full recording to mono at 22,050 Hz and measures its waveform. **Mobile/Web/worker.js** runs Basic Pitch via single-threaded WebAssembly, filters onsets, groups simultaneous pitches and searches playable fingerings. The worker exits after import or cancellation. The direct import has one video track. The three-track format below applies to Mac exports.

- **Mobile/build.py** combines the dedicated interface in **Mobile/Web** with the shared score, editor and playlist logic into one HTML file. Both platform build scripts run this step.
- **Mobile/iOS/FretLens.swift** hosts the bundled interface in WKWebView. **Mobile/Android/MainActivity.java** hosts it in Android WebView and provides a system file picker. The Android app requests no internet permission.
- **Mobile/Web/phone.js** validates the session header, stores song metadata and media in IndexedDB and creates temporary playback URLs. The app stores playlist membership and resume positions in local storage.
- **portable.py** writes the eight ASCII bytes FRETLENS, a four-byte little-endian JSON length, a UTF-8 JSON header, then three M4A tracks. The header includes track byte lengths, note events, string assignments, visual estimates and edits. It excludes source video, file paths and other songs. The reader limits headers to 16 MiB and sessions to four hours. Use individual songs because imports are read into memory.
