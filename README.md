# FretLens

**Generate an editable tab from a video on Mac, iPhone or Android.** On Mac, import a local recording, listen to the guitar on its own, slow down a phrase and follow the suggested tab. Switch to **No guitar** to practise with the remaining band.

FretLens runs locally. Its library keeps recent sessions, playback positions and playlists. The repository contains source code and a build script. Bring your own video.

![FretLens Just tabs view with a moving playhead, chord names and six strings](docs/just-tabs.png)

*The Just tabs view uses a synthetic practice exercise for this screenshot.*

**No LLM or hosted transcription service is involved.** Basic Pitch runs locally on all three platforms. The Mac also runs Demucs for instrument separation. You can transfer the finished session to the [iPhone or Android practice app](Mobile/README.md).

## Install on macOS

Tested on Apple silicon with macOS 27 and the Xcode Command Line Tools. Other configurations are unverified. Allow several GB of disk space for Python, model weights and temporary audio. Setup needs internet access.

1. Install the Xcode Command Line Tools if needed with `xcode-select --install`. Wait for installation to finish.
2. Install [Homebrew](https://brew.sh/) if you don't already have it.
3. In Terminal, run the following commands.

```sh
brew install ffmpeg uv
git clone https://github.com/SashaSaw/FretLens.git
cd FretLens
./setup.sh
open FretLens.app
```

Setup creates two local Python 3.11 environments, downloads the six-stem Demucs model, installs Basic Pitch's ONNX model and builds a locally signed Mac app. No API keys or subscription are required.

**Keep the checkout in place.** The app stores its engine path at build time. You can copy the app to your Applications folder, but keep the project directory and its hidden environments. If you move the checkout, recreate the environments and rebuild. This is a source installation. There is no standalone notarized installer.

## First practice session

1. From **Your library**, click **Import a video** or press ⌘O. Start with a short MP4 or MOV containing clear guitar and audio. The import runs on the CPU and may take a few minutes.
2. Click **Guitar** to hear that track with the video. **M** mutes a track and **S** solos it. Blend vocals, guitar, bass, drums, piano and other instruments with the sliders. **Original** returns to the recorded mix.
3. Click the chevron at the bottom right of the tab card to compare the detected notes with the tab. Use the arrows to inspect each attack. The diagram shows suggested fretting fingers, including barres. The high e string is at the top.
4. Choose a slower speed, press **Loop** and drag across the waveform, then try playing the phrase. **No guitar** mutes the separated guitar so you can take its place.
5. Return to **Library** to resume later. Create a playlist, name it and tick songs to include. The **＋** on a song card lets you add it to several playlists. Removing a playlist keeps the recordings.

| Control | Action |
| --- | --- |
| Space | Play or pause |
| Left / right arrow | Previous or next attack |
| Click or drag a waveform | Seek without changing the mix |
| Two-finger scroll on the tab or a waveform | Scrub backwards or forwards |
| Shift + scroll | Scrub more precisely |
| Click a fret or the time ruler | Seek to that position |
| Click an empty string | Add a fret at that position |
| Double-click a fret | Edit the number |
| Drag a fret | Move one note in time or to another string |
| ⌘Z / ⇧⌘Z | Undo or redo a tab edit |
| ⌘S | Export a text tab and fingering guide |

## Read and edit the tab

| View | What moves | Best for |
| --- | --- | --- |
| **Scrolling** | The tab moves beneath a stationary playhead. | Watching the guitarist while playing |
| **Fixed row** | The playhead moves across a stationary row. At the end it returns to the left of the next row. | Reading ahead without moving text |
| **Just tabs** | The playhead follows the music through all the rows on one scrollable page. | Playing from the complete score |

In **Just tabs**, hover over a chord name to see the grip for that timestamp. The diagram uses the strings and frets from that occurrence, including any corrections. Finger numbers are suggestions.

The view selector on the tab card remembers your preference. Choose 3, 6 or 12 seconds per row. The rows represent time windows independent of musical bar lines. In Just tabs, scroll vertically to browse and horizontally to scrub. Click a note on any row to start there. Play, looping, speed and the selected audio mix stay available when you change views. Press Escape to leave Just tabs.

### Loop a passage

Press **Loop** to immediately play from A and return to A every time playback reaches B. On Mac, a highlighted tab passage sets the boundaries. Otherwise the loop covers one tab window starting at the current playhead. With a 6-second view and the playhead at 0:20, the loop covers 0:20–0:26. Near the end, the window shifts back to fit.

- Drag across the main waveform in either direction. Releasing starts playback of the selected range. You can also press **Set B** during playback to set the end by ear.
- The waveform stays mint between A and B and turns grey outside. Drag either handle to trim the range. On Mac, hold Shift for finer dragging or focus a handle and use the arrow keys for 50 ms steps.
- Press **Clear** to stop looping. Click the waveform to seek. Seeking outside the active range clears it.

### Edit directly on the strings

**On Mac**, click an empty spot on a string, type a fret from 0 to 22 and press Return. Double-click an existing number to replace it. Press Escape to cancel or select the whole number and press Backspace to delete just that note. Click the time ruler or Shift-click a string to seek without adding a note.

**On a phone**, tap an empty spot or hold an existing number. Scroll the wheel to the fret you want and tap **Done**. The label shows the string, time and pitch. Choose **Delete** to clear the selected string, or **Move** and tap an empty destination.

**On Mac**, right-click an existing fret and choose **Delete note** or **Move note**, then click an empty destination for a move. While paused, you can also click a fret and press Delete. Escape cancels the selection.

**Drag a number** left or right to move it in time, or onto a different string to move the same fret number there. Changing strings changes the pitch. The destination previews as you move. Dropping onto an occupied spot leaves both notes intact. Use **Undo** to reverse the whole move.

Placement snaps to nearby recorded attacks, so you can add notes to an existing chord. In gaps it uses a 125 ms grid, or 250 ms when zoomed out. This is a time grid independent of tempo. Hold Option on Mac to bypass the grid between attacks. For exact timestamps or changing several strings together, use **Edit → Chord Editor** on Mac.

Corrections update the tab, suggested grips and text export. The waveform and raw pitch detections stay as recorded, so you can compare the correction to the model output.

### Reanalyse a section on Mac

Updates and playback reuse the saved tab. **Drag across empty strings or the time ruler** to highlight a passage. Hold Shift to start on an existing fret. In Just tabs you can drag across rows. Choose a detection method and click **Reanalyse selection** to apply the result immediately. The curved Undo and Redo arrows reverse or restore the entire change. Escape clears the highlight.

For a preview before applying, choose **Edit → Reanalyse Tab** with the passage selected. Alternatively, clear the selection, mark a loop using **Loop** and **Set B**, then click **Reanalyse…** on the tab card or choose **Edit → Reanalyse Tab**. Without a loop the app starts with the current time window. You can type exact seconds or select **Whole song**.

- **Find quieter notes** lowers the onset threshold to 0.42. **Reduce extra notes** raises it to 0.62. **Standard detection** uses 0.52. These run Basic Pitch on the saved AAC guitar track, with context from adjacent audio. The original import used an uncompressed stem, so even standard settings may yield differences.
- **Rethink string positions** reuses the original pitch events with audio-only fingering. **Restore session baseline** returns to the saved analysis.
- **Compare earlier .fretlens file** reads an earlier phone export with matching duration and pitch events. This can recover a previous voicing or a reviewed passage.

Click **Compare** to see each changed timestamp and the low-to-high frets. A time shift appears as a removal and an addition. **Apply changes** replaces only the chosen range, excluding the end time and protecting notes within 95 ms of manual corrections. Undo reverts the entire operation while the song stays open. The pitch display retains the original detections for comparison.

### Practise on your phone

Tap **Import → Generate tabs from video** and choose a local recording. The phone analyses the full soundtrack, displays the video with the score and saves both locally. For separate mixes, use a Mac export.

Choose **Send to phone** to save a portable file, then transfer it and tap **Import → Open a Mac session** in the phone app. The file includes the original mix, guitar solo and guitar-muted accompaniment. The phone player works offline. See [mobile builds and transfer instructions](Mobile/README.md) for Xcode and Android setup.

<img src="docs/phone-library.png" alt="Phone library with recent sessions" width="290"> <img src="docs/phone-score.png" alt="Full-page mobile score with waveform and playback controls" width="290">

These examples use synthetic songs. Tap a chord label to see its fingering. Tap **Original** to choose a practice mix. The sliders icon opens score settings.

## What to expect

- The solver assumes six strings in standard tuning with no capo. Alternate tunings, moving cameras, bends, quiet notes and overlapping instruments can produce errors.
- Chords and fingerings are suggestions. A nearby shape can include notes from another attack. A single note rarely establishes a chord by itself.
- Audio separation can leave some guitar in the other stems. Waveforms are normalised separately for visibility.
- Tab spacing follows recorded time. Exported text lists attacks and timestamps without detailed rhythm or articulation notation.
- The analysis runs on import. The player uses saved timings and shapes and prepares the scrolling score before playback. Changing zoom, window size or pitch visibility redraws the layout.

## Architecture and data flow

The macOS app has three parts. Swift owns the window, media files, worker processes and mixer. A local Python worker analyses the recording. A bundled WebKit interface reads the results, renders the score and handles the editor. The two phone apps reuse the player and editor without the Python worker.

```mermaid
flowchart TD
    A["Local video"] --> B["AppKit file picker and worker"]
    B --> C["FFmpeg • H.264 video and AAC mix"]
    C --> D["Demucs • six stems"]
    C --> V["OpenCV • frame motion"]
    D --> G["Guitar stem"]
    D --> M["AVAudioEngine • mute, solo and levels"]
    G --> P["Basic Pitch ONNX • note and onset scores"]
    P --> N["Filter attacks and group chord candidates"]
    V --> R
    N --> F["Enumerate possible strings and frets"]
    F --> S["Dynamic programming • choose a playable sequence"]
    S --> R["result.json • timed rows and raw detections"]
    R --> E["Apply edits.json by timestamp"]
    E --> K["Chord labels, fingers and barres"]
    K --> T["Cached grips, score rows and time index"]
    C --> Q["Video playback clock"]
    Q --> M
    Q --> T
    T --> U["Scrolling, Fixed row or Just tabs"]
    U --> X["Inline editor or chord editor"]
    X --> E
    K --> Y["Text export and fingering guide"]
    D --> Z["Portable session with three mixes"]
    E --> Z
    Z --> W["iPhone and Android offline player"]
    R --> J["Optional range comparison"]
    J -->|Apply| E
    L["Local phone video"] --> O["Web Audio • mono 22.05 kHz"]
    O --> I["Basic Pitch • ONNX Runtime Web worker"]
    I --> H["Group notes and solve string positions"]
    H --> DB["IndexedDB • clip, tab and corrections"]
    DB --> W
```

### How notes become guitar tab

1. **Prepare media.** [The Swift shell](Mac/main.swift) runs [studio.py](studio.py) as a separate process. FFmpeg creates the playback copy and decodes stereo audio at 44.1 kHz. The worker runs the six-source HTDemucs model on CPU. It saves guitar, vocals, bass, drums, piano and residual audio as AAC tracks and stores peak values for the waveforms.
2. **Find pitches and attacks.** [fretlens.py](fretlens.py) decodes the isolated guitar to mono at 22,050 Hz. The Basic Pitch ONNX model returns 88 note and onset scores per frame. Overlapping windows discard 16 frames at each end. A 256-sample hop gives about 11.6 ms between predictions. The detector considers MIDI pitches 40–86, applies a median filter, looks for onset peaks at or above 0.52, then checks for sustained note energy. It records start time, MIDI pitch, onset score and estimated end time.
3. **Group attacks.** The detector rejects some repeats during a sustained note and likely octave harmonics. It groups onsets within 95 ms of the first onset in a group, keeping up to six candidates. This can collapse a fast strum into one chord.
4. **Measure motion.** The worker samples frame differences four times a second for the motion graph. The player can display hand estimates in older sessions. The Mac app no longer offers manual tracking because the estimates depended heavily on camera position and lighting.
5. **Choose a playable sequence.** For each pitch, subtract the open-string MIDI values 40, 45, 50, 55, 59 and 64. For example, G4 (67) can be high e fret 3 or B fret 8. The solver considers frets 0–22, prevents two notes occupying one string, rejects fretted spans above five frets and can drop conflicting detections at a cost. It retains up to 100 partial combinations and 32 final shapes per attack. Dynamic programming adds a movement cost between shapes, then backtracks from the cheapest complete path. The worker also saves an audio-only solution for comparison.
6. **Suggest grips.** [shapes.js](Mac/shapes.js) considers playable notes that might still be ringing, matches pitch classes to chord templates and searches possible finger assignments including barres. When a single note fits a nearby shape within 1.6 seconds, the interface labels that suggestion separately. It can leave an ambiguous chord unnamed.
7. **Prepare playback.** [editor.js](Mac/editor.js) overlays replacements or deletions on the automatic rows using integer millisecond keys. [score.js](Mac/score.js) builds a time-to-attack index, pitch readouts and pre-rendered score rows. [app.js](Mac/app.js) caches grip diagrams. During playback the clock selects the prepared data. Seeking, looping and speed changes realign the playhead. Changing the layout redraws the score without running the models.
8. **Mix and transfer.** [Mixer.swift](Mac/Mixer.swift) starts the six player nodes on one audio clock and routes them through a common time stretcher. Original mode uses the video soundtrack. [portable.py](portable.py) packages a session and three mixes for offline use on a phone.

### Storage map

| Path inside Sessions | Contents |
| --- | --- |
| library.json | Playlist membership, last-opened times, resume positions and layout |
| song folder / video.mp4, cover.jpg, *.m4a | Playback media, thumbnail and separated tracks |
| result.json | Waveform peaks, motion, detections, visual estimates and solver output |
| calibration.json | Legacy reference frame, anchor, colour thresholds and fret markers |
| presentation-v1.json | Cached chord and fingering suggestions for the automatic rows |
| edits.json | Saved corrections keyed by milliseconds. A null value removes an attack. An optional `_rows` array stores the approved reanalysis before corrections. |
| tab.txt, fingerings.txt | Human-readable tab and grip guide |

## Files and privacy

The app writes media copies, stems, thumbnail images, analysis data and playlists under `Sessions/` inside the checkout. **Show files** reveals a song's directory. Back up `Sessions/` before deleting your checkout. The folder is ignored by Git. Keep recordings and generated files out of public commits and issue reports.

## Troubleshooting

- **Setup cannot find a command** — check `xcode-select -p`, `which ffmpeg` and `which uv`. Install missing prerequisites, then rerun `./setup.sh`.
- **Model download failed** — retry setup with internet access. The worker uses the local model cache during imports.
- **Import failed** — try a shorter clip with a video and audio track and check free disk space. FFmpeg and FFprobe should be available in the Homebrew bin directory.

## Development

The macOS shell uses Swift, AppKit, WebKit and AVFoundation. Python handles separation, transcription and OpenCV motion analysis. The playback UI uses HTML, CSS and JavaScript. After setup, build and run the tests from the project root. The JavaScript tests require Node.js 20 or later.

```sh
bash Mac/build.sh
.venv/bin/python -m unittest
node Mac/test.js
```

The tests use synthetic notes. No recording is required. See [the player guide](Mac/README.md) for additional controls and cache details.

## Credits

FretLens uses [Demucs](https://github.com/facebookresearch/demucs), [Spotify Basic Pitch](https://github.com/spotify/basic-pitch), [ONNX Runtime](https://github.com/microsoft/onnxruntime), [OpenCV](https://github.com/opencv/opencv) and [FFmpeg](https://ffmpeg.org/). [MIDI2TAB](https://github.com/stephenmthomas/midi2tab) inspired the sequence-based fingering approach. Dependencies and pretrained models are downloaded separately and retain their own licences.
