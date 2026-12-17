# FretLens for macOS

Launch FretLens.app from the project directory. Keep that directory in place. This Mac build uses the local Python environments, Sessions library, Demucs model cache and Homebrew FFmpeg.

## Play along

- Click No guitar to start video with the other five tracks. Click Original to return to the video soundtrack. All stems resets the mixer.
- Click a name or S to solo a stem. Click it again to restore your selection. M toggles mute and exits solo. Drag the sliders for individual volume. The six tracks share an audio clock. Some bleed can remain and a song may contain little or no sound on some tracks. Waveforms are normalised separately for visibility.
- Click or drag any waveform to seek. Two-finger scrolling also works over the tablature. Scroll horizontally or vertically with two fingers to scrub relative to the current time. In Just tabs, vertical scrolling browses the page. Hold Shift for finer control. These gestures keep your mix and resume only if already playing. Seeking outside a completed loop clears it. Use space to play or pause, arrows to step between attacks, and Loop to immediately repeat the highlighted tab passage or one tab window from the playhead. Playback starts at A and jumps back to A at B. Drag across the main waveform to replace the loop or use Set B while playing. Drag either A or B to adjust the loop. Hold Shift for fine adjustment. Clear ends looping.
- The diagram uses vertical fret wires and horizontal strings, high e at the top. Gold marks the attack, mint adds context. A line joins notes played with a barre. × means skip and O means open. Nearby shapes borrow a matching grip within 1.6 seconds. Chord names and fingerings are suggestions.
- Click the bottom-right chevron on the tab card to expand the note roll, hand readings and motion graph. Hz values represent equal-tempered note centres. Onset scores are model activations.

- Pick Scrolling, Fixed row or Just tabs on the tab card. The last two modes move the line across stationary notes. Just tabs follows all the rows on a single page. Hover over a chord name to see that specific voicing.
- Click an empty string, type a fret and press Return. Double-click a number to edit it or drag it to a new position. Right-click a fret to delete it or move it to an empty spot. While paused, click a fret and press Delete to remove it. Option bypasses grid snapping between attacks. Edit → Chord Editor allows precise timestamp and multi-string edits. Use the curved arrows or Edit → Undo (⌘Z) and Redo (⇧⌘Z) while the song stays open.
- Send to phone saves a portable file containing the corrected tab and three mixes. See the [phone guide](../Mobile/README.md).

## Compare a passage

Drag across empty strings or the time ruler, or Shift-drag starting on a fret. Click **Reanalyse selection** to update the highlighted time range. Use the Undo and Redo arrows to switch between versions. Press Escape to clear the selection.

For a preview, use Edit → Reanalyse Tab, or clear the selection and choose Loop and Set B, then Reanalyse… on the tab card. Set the time range, choose a method and click Compare. The two columns show the old and proposed frets from low E to high e. Apply changes commits the preview as one undoable edit. Cancel keeps the existing tab. See the [method guide](../README.md#reanalyse-a-section-on-mac).

## New session

1. Choose Import video (⌘O). Each session stores its own video, six AAC stems, detection data, fingerings and tab. Imports use the guitar stem for pitch detection.
2. Export tab (⌘S) includes suggested grips. Show files opens the saved session. Select previous sessions from Library.

The app caches the analysed rows in result.json and the interpreted shapes in presentation-v1.json. It prepares the score before playback. Resizing, changing the timeline width or toggling pitch visibility redraws the layout from those saved notes. None of these actions runs audio or video inference.

## Development

Run bash Mac/build.sh from the project directory to build the development copy. Run node Mac/test.js for the cached playback regression test and .venv/bin/python -m unittest for the fingering solver tests.
