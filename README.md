<div align="center">

<img src="docs/media/hero.webp" alt="A ringed planet drawn in ASCII characters, with a green aurora, meteors, and twinkling stars moving behind it" width="900">

# txtfx

**Turn any image into living ASCII. Free, open source, and embeddable anywhere.**

[![CI](https://github.com/Wavefire5201/txtfx/actions/workflows/ci.yml/badge.svg)](https://github.com/Wavefire5201/txtfx/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/github/license/Wavefire5201/txtfx?color=7defa0)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![WebGL2](https://img.shields.io/badge/WebGL2-990000?logo=webgl&logoColor=white)](docs/ARCHITECTURE.md)

[**Open the editor**](https://txtfx.wavefire.co/editor) · [Effects gallery](https://txtfx.wavefire.co/effects) · [Docs](https://txtfx.wavefire.co/docs)

</div>

Most ASCII tools hand you a video file. txtfx is a small animation engine with an editor on top: the scene you make stays a scene, and you can drop it into any web page, still rendering live.

- **A real engine.** 18 effects are simulated on the character grid and drawn by a WebGL2 renderer. The editor, the embeds, and the shared pages all run the same code.
- **Free embeds.** Two lines of HTML, or a single snippet that contains everything. No account, no watermark, no API key.
- **The same every time.** Every effect is seeded. One scene and one seed always give the same frames, so scrubbing is stable and an export matches its preview.
- **Private by default.** Everything runs in your browser. Your image is only uploaded if you press Share.

<table>
  <tr>
    <td width="33%"><img src="docs/media/storm.webp" alt="ASCII city skyline in the rain with lightning"></td>
    <td width="33%"><img src="docs/media/matrix.webp" alt="ASCII eye with green code falling behind the iris"></td>
    <td width="33%"><img src="docs/media/volcano.webp" alt="ASCII volcano throwing sparks"></td>
  </tr>
  <tr>
    <td align="center"><sub>rain + lightning</sub></td>
    <td align="center"><sub>matrix, masked behind the iris</sub></td>
    <td align="center"><sub>custom emitter + fire</sub></td>
  </tr>
</table>

<sub>Everything on this page was made in txtfx and exported from it. Rebuild it with `bun run media`.</sub>

## Put it on your site

Share a scene to get its id, then:

```html
<script src="https://txtfx.wavefire.co/v1/txtfx-scene.js" async></script>
<txtfx-scene scene-id="abc12345" style="display:block;aspect-ratio:16/9"></txtfx-scene>
```

The script is about 1 KB and loads the scene in a sandboxed iframe. It pauses off-screen and in background tabs, and respects `prefers-reduced-motion`.

Don't want to depend on a server? **Export → Copy embed snippet** gives you one self-contained block of HTML with the image, the scene, and the engine inside (about 23 KB gzipped, plus your image). The only thing it fetches is the JetBrains Mono font, and it falls back to a system font without it. **Export → Standalone HTML** gives you the same thing as a file.

## The editor

<table>
  <tr>
    <td><img src="docs/media/editor.webp" alt="The txtfx editor: tools on the left, canvas in the middle, settings on the right, timeline below"></td>
    <td width="25%"><img src="docs/media/phone.webp" alt="The editor on a phone, with the canvas on top and panels in tabs"></td>
  </tr>
</table>

- **Convert** with control over the ramp, gamma, contrast, dithering, edge glyphs, and type size
- **Layer effects**: twinkle, meteors, rain, snow, fire, matrix, scanline, glitch, typewriter, decode, fireworks, plasma, aurora, game of life, spiral, orbit, lightning, and an emitter for building your own
- **Mask** with brushes, by clicking an object, or by detecting the subject (the model runs in your browser), so effects pass behind it
- **Time it** on a timeline with trimmable effects, then loop it
- **Export** PNG, GIF, APNG, or video, including transparent PNG, APNG, and WebM
- **Use it anywhere**: it works on phones, by touch

It also runs in a terminal:

```bash
bun run terminal play --image photo.png --effect rain --ansi --loop
```

## Run it locally

You need [Bun](https://bun.sh).

```bash
git clone https://github.com/Wavefire5201/txtfx.git
cd txtfx
bun install
bun dev
```

The editor and every export work with no configuration. Only share links need a database and a storage bucket: see [self-hosting](docs/SELF_HOSTING.md).

## Contributing

Bug reports, new effects, and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). [The architecture guide](docs/ARCHITECTURE.md) explains how a frame gets made, and [the roadmap](docs/ROADMAP.md) lists what's next.

[MIT](LICENSE)
