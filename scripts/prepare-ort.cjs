const fs=require("node:fs");
const path=require("node:path");
const src=path.join(__dirname,"../node_modules/onnxruntime-web/dist");
const dest=path.join(__dirname,"../public/ort");
fs.mkdirSync(dest,{recursive:true});
for(const file of ["ort.wasm.min.mjs","ort-wasm-simd-threaded.mjs","ort-wasm-simd-threaded.wasm"])fs.copyFileSync(path.join(src,file),path.join(dest,file));
