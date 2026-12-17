# FretLens for macOS

Launch FretLens.app from the project directory. Keep that directory in place. This Mac build uses the local Python environments, Sessions library, Demucs model cache and Homebrew FFmpeg.

## Play along

- Click No guitar to start video with the other five tracks. Click Original to return to the video soundtrack. All stems resets the mixer.
- Click a name or S to solo a stem. Click it again to restore your selection. M toggles mute and exits solo. Drag the sliders for individual volume. The six tracks share an audio clock. Some bleed can remain and a song may contain little or no sound on some tracks. Waveforms are normalised separately for visibility.
- Click or drag any waveform to seek. Two-finger scrolling also works over the tablature. Scroll horizontally or vertically with two fingers to scrub relative to the current time. In Just tabs, vertical scrolling browses the page. Hold Shift for finer control. These gestures keep your mix and resume only if already playing. Seeking outside a completed loop clears it. Use space to play or pause, arrows to step between attacks, and Loop A then Set B to repeat a passage.
- The diagram uses vertical fret wires and horizontal strings, high e at the top. Gold marks the attack, mint adds context. A line joins notes played with a barre. × means skip and O means open. Nearby shapes borrow a matching grip within 1.6 seconds. Chord names and fingerings are suggestions.
- Click Show pitches to expand the note roll, hand readings and motion graph. Hz values represent equal-tempered note centres. Onset scores are model activations.

- Pick Scrolling, Fixed row or Just tabs above the video. The last two modes move the line across stationary notes. Just tabs follows all the rows on a single page.
- Click an empty string, type a fret and press Return. Double-click a number to edit it or drag it to a new position. Option bypasses grid snapping between attacks. Chord editor allows precise timestamp and multi-string edits. Undo reverses changes while the song stays open.
- Send to phone saves a portable file containing the corrected tab and three mixes. See the [phone guide](../Mobile/README.md).

## New session

1. Choose Import video (⌘O). Each session stores its own video, six AAC stems, detection data, fingerings and tab. Imports use the guitar stem for pitch detection.
2. For a new video pause on a steady shot. Choose Track hand. Enter two visible fret numbers. Click a distinctive fixed guitar detail, the centres of those two fret spaces in ascending fret order, then a fretting finger. This regenerates the session's tab. The technique assumes stable framing, lighting and standard tuning with no capo.
3. Export tab (⌘S) includes suggested grips. Show files opens the saved session. Select previous sessions from the top menu.

The app caches the analysed rows in result.json and the interpreted shapes in presentation-v1.json. It prepares the score before playback. Resizing, changing the timeline width or toggling pitch visibility redraws the layout from those saved notes. None of these actions runs audio or video inference.

## Development

Run bash Mac/build.sh from the project directory to build the development copy. Run node Mac/test.js for the cached playback regression test and .venv/bin/python -m unittest for the fingering solver tests.
