# Desktop app icon

`icon-source.png` is the unmodified full-bleed painting from built-in ImageGen. The desk, Painted Ladies and gaslit gate storyboards in `public/assets/art/storyboards/` supplied the palette and brushwork reference.

- `icon.png` is the 1024 px macOS master. Pillow resampled the painting to an 824 px tile, centered it on a transparent canvas, and added antialiased 184 px corner radii and a soft offset shadow.
- `icon.icns` was compiled with `iconutil -c icns AppIcon.iconset -o build/icon.icns` from 16, 32, 128, 256 and 512 px PNGs at 1× and 2×.
- `icon.ico` uses the square painting at 16, 24, 32, 48, 64, 128 and 256 px. `public/favicon.png` uses the same 64 px artwork for the browser tab and the Windows/Linux Electron window.
- All reductions use Lanczos resampling. The 16–64 px exports receive light sharpening to retain the bridge and brass rim.

## ImageGen prompt

Create a square 1024x1024 full-bleed artwork master for an original San Francisco mystery game's desktop icon. Attached storyboard contact sheet is style and palette reference only. Paint a single oversized solid brass magnifying glass, angled with its thick short handle toward lower right. The circular lens shows a single centered, immediately recognizable dark burnt-orange Golden Gate Bridge tower (two sturdy upright legs and wide crossbars) silhouetted against luminous pale cool blue-gray fog, with a hint of suspension cable. Antique brass rim catches warm gaslight from upper left. Outside the glass use a rich midnight teal-blue fog vignette with very understated brush texture, no separate scene or extra objects. Classic painterly realistic adventure illustration, reduced to bold unmistakable shapes, very high contrast ring and bridge silhouette for readability at 16 pixels. Magnifier occupies roughly 78% of the canvas width and height, optically centered as a whole, well clear of the four corners. Fully opaque edge-to-edge square artwork without exterior drop shadow or corner mask, since macOS mask will be applied in packaging. No text, lettering, logos, badges, or inset rectangular frame.
