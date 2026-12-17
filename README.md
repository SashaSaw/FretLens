# FretLens

**Learn a guitar part from a performance video on your Mac.** Import a local recording, listen to the guitar on its own, slow down a phrase and follow the suggested tab. Switch to **No guitar** to practise with the remaining band.

FretLens runs locally. Its library keeps recent sessions, playback positions and playlists. The repository contains source code and a build script. Bring your own video.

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
3. Click **Show pitches** to compare the detected notes with the tab. Use the arrows to inspect each attack. The diagram shows suggested fretting fingers, including barres. The high e string is at the top.
4. Choose a slower speed, set **Loop A** and **Set B**, then try playing the phrase. **No guitar** mutes the separated guitar so you can take its place.
5. Return to **Library** to resume later. Create a playlist, name it and tick songs to include. The **＋** on a song card lets you add it to several playlists. Removing a playlist keeps the recordings.

| Control | Action |
| --- | --- |
| Space | Play or pause |
| Left / right arrow | Previous or next attack |
| Click or drag a waveform | Seek without changing the mix |
| Two-finger scroll on the tab or a waveform | Scrub backwards or forwards |
| Shift + scroll | Scrub more precisely |
| Click the tab | Jump to a nearby attack |
| ⌘S | Export a text tab and fingering guide |

## Use the video to refine fingerings

Audio alone can leave several ways to play the same pitch. For a steady shot, pause on a clear view of the instrument and choose **Track hand**. Enter the numbers of two visible frets as far apart as possible. Click a fixed detail on the guitar body, the centres of the two fret spaces in ascending order, then a finger touching the strings.

FretLens tracks that region and uses the estimated hand position to score string choices. Gold tab numbers indicate visual support. The remaining passages rely on audio and the surrounding sequence. Recalibrating replaces the automatic tab for that session.

## What to expect

- The solver assumes six strings in standard tuning with no capo. Alternate tunings, moving cameras, bends, quiet notes and overlapping instruments can produce errors.
- Chords and fingerings are suggestions. A nearby shape can include notes from another attack. A single note rarely establishes a chord by itself.
- Audio separation can leave some guitar in the other stems. Waveforms are normalised separately for visibility.
- Tab spacing follows recorded time. Exported text lists attacks and timestamps without detailed rhythm or articulation notation.
- The analysis runs on import. The player uses saved timings and shapes and prepares the scrolling score before playback. Changing zoom, window size or pitch visibility redraws the layout.

## Files and privacy

The app writes media copies, stems, thumbnail images, analysis data and playlists under `Sessions/` inside the checkout. **Show files** reveals a song's directory. Back up `Sessions/` before deleting your checkout. The folder is ignored by Git. Keep recordings and generated files out of public commits and issue reports.

## Troubleshooting

- **Setup cannot find a command** — check `xcode-select -p`, `which ffmpeg` and `which uv`. Install missing prerequisites, then rerun `./setup.sh`.
- **Model download failed** — retry setup with internet access. The worker uses the local model cache during imports.
- **Import failed** — try a shorter clip with a video and audio track and check free disk space. FFmpeg and FFprobe should be available in the Homebrew bin directory.
- **No hand estimates** — use a steadier shot, choose a more distinctive body detail and repeat calibration. You can still use the audio-only tab.

## Development

The macOS shell uses Swift, AppKit, WebKit and AVFoundation. Python handles separation, transcription and OpenCV tracking. The playback UI uses HTML, CSS and JavaScript. After setup, build and run the tests from the project root. The JavaScript tests require Node.js 20 or later.

```sh
bash Mac/build.sh
.venv/bin/python -m unittest
node Mac/test.js
```

The tests use synthetic notes. No recording is required. See [the player guide](Mac/README.md) for additional controls and cache details.

## Credits

FretLens uses [Demucs](https://github.com/facebookresearch/demucs), [Spotify Basic Pitch](https://github.com/spotify/basic-pitch), [ONNX Runtime](https://github.com/microsoft/onnxruntime), [OpenCV](https://github.com/opencv/opencv) and [FFmpeg](https://ffmpeg.org/). [MIDI2TAB](https://github.com/stephenmthomas/midi2tab) inspired the sequence-based fingering approach. Dependencies and pretrained models are downloaded separately and retain their own licences.
