# Models

## mannequin.glb

A faceless female shop-display mannequin.

- Source: "Store Display Mannequin" from mint.gg (https://mint.gg/free-3d-models/store-display-mannequin)
- Licence: CC0 1.0 Universal (public domain), according to the source page. Commercial use is allowed and no attribution is required.

`scripts/bake-mannequin.py` makes this file from the original download. It removes the display stand and support rod, scales the model so it is 1.68 m tall with the soles at y = 0, keeps its chrome material and textures, and adds an `_ARMWEIGHT` attribute (1 on the arms, 0 on the body) so the arms can move separately when the body is reshaped. It also writes `src/lib/body/mannequin-profile.ts`, which holds the measured outline and arm line.

To rebake from the original file:

```
python3 scripts/bake-mannequin.py path/to/store-display-mannequin.glb public/models/mannequin.glb src/lib/body/mannequin-profile.ts
```

The script needs Python 3 and numpy.
