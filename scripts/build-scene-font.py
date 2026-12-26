"""
Builds src/fonts/scene-font.woff2, the font scenes are drawn with: JetBrains Mono
NL Bold, cut down to the characters people use in ASCII art. It is baked into
every HTML export, so size matters (the full font is 73 KB, this is 27 KB).

Only needed to change the character set or font version. Needs fonttools and brotli:
  python3 scripts/build-scene-font.py path/to/JetBrainsMonoNL-Bold.ttf
Release used: https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

RANGES = [
    (0x20, 0x7E), (0xA0, 0x17F),       # Latin
    (0x370, 0x3FF), (0x400, 0x45F),    # Greek, Cyrillic
    (0x2010, 0x205E),                  # punctuation
    (0x2190, 0x23FF),                  # arrows, math, technical
    (0x2500, 0x27BF),                  # box drawing, blocks, shapes, symbols
]

options = subset.Options()
options.flavor = "woff2"
options.layout_features = []
options.hinting = False
options.name_IDs = ["*"]  # keeps the copyright and license entries

font = TTFont(sys.argv[1])
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=[code for first, last in RANGES for code in range(first, last + 1)])
subsetter.subset(font)
font.flavor = "woff2"
out = Path(__file__).parent.parent / "src/fonts/scene-font.woff2"
font.save(out)
print(out, out.stat().st_size, "bytes,", len(font.getBestCmap()), "characters")
