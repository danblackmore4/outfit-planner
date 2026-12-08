# Background-removal model

`isnet-general-use-q8.onnx` is **IS-Net (DIS), general-use weights**, by Xuebin Qin et al.

- Original: https://github.com/xuebinqin/DIS (Apache License 2.0), ONNX export from
  rembg (https://github.com/danielgatis/rembg, MIT), `isnet-general-use.onnx`
  (sha256 60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a).
- Changed: weights quantised to 8 bits with
  `onnxruntime.quantization.quantize_dynamic(..., weight_type=QuantType.QUInt8)`,
  which cuts the file from 179 MB to 46 MB with near-identical masks.
- Input `input_image` [1, 3, 1024, 1024], RGB scaled to 0..1 then minus 0.5.
  Output `output_image` [1, 1, 1024, 1024], 0..1 per pixel.

Licensed under the Apache License 2.0 (http://www.apache.org/licenses/LICENSE-2.0).

Why this model: it is free for commercial use and needs under 1 GB of memory, so it
runs in any modern browser. BiRefNet (MIT) gives finer edges but needs about 7 GB at
this size, which browsers can't provide.
