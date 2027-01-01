#!/bin/sh
# voice/engine.wasm from engine.c (clang with the wasm32 target, and wasm-ld)
cd "$(dirname "$0")" && clang --target=wasm32 -O3 -msimd128 -mbulk-memory -nostdlib -ffreestanding -fno-math-errno -Wl,--no-entry -Wl,--strip-all -Wl,--max-memory=268435456 -Wl,-z,stack-size=65536 -o ../../voice/engine.wasm engine.c && ls -l ../../voice/engine.wasm
