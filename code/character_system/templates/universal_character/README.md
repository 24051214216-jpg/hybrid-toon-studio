# Universal Character Template

Duplicate this folder for each character production. Add transparent artwork into `layers/`, customize `character_manifest.json`, and record pivots/anchors for the character's own proportions. The template is intentionally neutral and does not prescribe a character design.

Recommended per-character layout:
```text
characters/<character_id>/
├── character_manifest.json
├── layers/
│   ├── head/
│   ├── eyes/
│   ├── eyebrows/
│   ├── mouth/
│   ├── hair/
│   ├── arms/
│   ├── hands/
│   ├── body/
│   ├── legs/
│   └── accessories/
├── expressions/
└── poses/
```
