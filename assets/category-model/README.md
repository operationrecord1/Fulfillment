# Browser category model

Self-hosted quantized all-MiniLM-L6-v2 (Apache-2.0), revision pinned in manifest.json. Runtime @xenova/transformers 2.17.2 (Apache-2.0); ONNX Runtime Web WASM binaries (MIT). All runtime/model requests use this origin. No external inference endpoint. This is a sentence encoder, not a generative LLM. Similarity is not calibrated probability.

Model loads only for fallback; one WASM thread in a module worker supports non-isolated static hosting. Model/runtime assets can be cached by the browser. No credentials or product titles are stored in these assets.
