#!/bin/sh
# Build both renderers. Run from this folder. Needs g++ (C++20).
set -eu
cd "$(dirname "$0")"
F="-std=c++20 -O3 -march=native -ffast-math -fno-math-errno"
g++ $F film_depa.cpp -o render_depa
g++ $F film_bhayc1.cpp -o render_bhayc1
echo "ok: render_depa render_bhayc1"
