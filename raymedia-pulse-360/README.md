# Raymedia Pulse 360 0.3.0

New independent Astrofox 2.x display. Versions 0.1.0 and 0.2.0 remain unchanged.

## Install

Use Manage Plugins → Add with the raw URL of this folder's `astrofox.plugin.json`, then Displays → Raymedia Pulse 360. Default: full ring. Enable Crown mode to return to a top-focused outline.

## Center image (offline)

The Astrofox plugin API does not expose a native file-picker control. Download `image-helper.html` (GitHub Download raw file), open it locally in a browser, choose a picture, copy the generated data URI and paste it into `Center image (paste image data)`. The helper downsizes to 384 px and can preserve PNG transparency. No network permissions, no upload. Image is clipped to the rim and cover-fitted. Use Image zoom, offset X/Y and opacity; clear the text to remove it. Wait until it is visible before exporting. Malformed input falls back to the selected center color. Images become part of project settings; avoid sharing projects containing private photos.

## Full-ring settings

Spectrum amplitude controls the overall height; Bass impact controls audio bass response; Full ring variation controls spatial randomness; Bass travel speed controls how quickly seeded zones move; Peak width sets lobe width. White rim deformation is independent. Crown mode switches to top-only peaks. Randomness is reproducible from timeline time and seed; no wall-clock or network.

## Tests

`node test.mjs` checks synthetic FFT response, repeatability, bass in all quadrants, crown mode, particle toggle, mocked image decode/crop and stale-resource handling. Real Astrofox image-field length/decoding, appearance, project reopening and video export still require a desktop smoke test.
