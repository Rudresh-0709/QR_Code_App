# Multi-QR Shape Generator

This isolated package repeats one QR symbol across a logo and clips it to a refined silhouette. It supports antialiased QR modules, soft mask edges, and a contrast-checked pink-to-green palette. The original single-QR generator and application routes are separate and unchanged.

## Run the lotus example

```powershell
.\.venv\Scripts\python.exe -m app.multi_qr_shape.cli `
  --logo samples/multi_qr_shape_lotus_source.png `
  --payload https://lotus.example `
  --output samples/multi_qr_shape_lotus_tiled.png `
  --debug-output samples/multi_qr_shape_lotus_tiled_debug.png `
  --report-output samples/multi_qr_shape_lotus_tiled_report.json `
  --resolution 1200 --tile-size 116 --tile-scale 1 `
  --mode seamless_tiled_fill --style rounded
```

The default tile size is 116 px, which produces a 116 px symbol for the sample payload. Tile size is rounded to whole QR modules. Pixels outside the refined logo are transparent by default.

## Layout and size

- `--mode seamless_tiled_fill` repeats symbols edge to edge with zero spacing by default.
- `--mode seamless_staggered_fill` shifts alternate rows by half a tile pitch.
- `--mode scaled_density_variants` uses the configured tile size and scale; smaller tiles create denser repeats and larger tiles create fewer repeats.
- `--tile-size` (`--qr-size` alias) chooses the requested symbol size. `--tile-scale` (`--scale` alias) multiplies it.
- `--horizontal-spacing` and `--vertical-spacing` configure optional gaps. `--spacing` remains as a shared-gap alias. `--overlap`, `--row-offset`, and `--stagger-rows` remain available.
- `--resolution` (`--output-resolution` alias) takes an output width or `WIDTHxHEIGHT`.

## QR styling and color

- Rounded, 8x antialiased modules and rounded finder patterns are enabled by default. Use `--style square`, `--no-antialias`, `--antialias-scale 12`, `--no-round-finder-patterns`, or `--qr-rounding 0.18` to tune the look.
- `--gradient` enables the default deep-pink-to-green QR modules with a pale pink-to-mint light field. Use `--no-gradient` to render the solid `--foreground` and `--background` colors.
- `--gradient-colors TOP BOTTOM` and `--gradient-background-colors TOP BOTTOM` set the dark-module and light-field palettes. Both palettes are checked for at least 4.5:1 contrast throughout the gradient.
- `--region-color-mode vertical_gradient` blends continuously from top to bottom. `upper_lower` keeps the upper petals pink and transitions to green near the lower leaves.
- `--solid-background` makes the canvas outside the logo opaque; otherwise the exterior remains transparent.

## Silhouette edges and reporting

- `--edge-smoothing` is on by default. It preserves existing PNG alpha coverage and gently rounds contours in binary pixel masks before scaling.
- `--mask-upscale-factor 4` controls contour-refinement supersampling and accepts values from 1 to 16. Use `--no-edge-smoothing` to disable contour refinement.
- `--alpha-threshold` controls which input alpha pixels belong to the silhouette. For opaque images, `--remove-background` or `--foreground-threshold` can extract the mask.
- `--debug-output` shows the clipped pattern on a dark backdrop without tile outlines. `--report-output` saves coverage, styling, and QR scan metrics.

The generator encodes the payload once, renders and repeats the symbol matrix, and applies the refined coverage mask as its final clip. Partial boundary tiles are expected. The report checks one unclipped source QR with available decoders; it does not claim clipped copies are independently scannable.
