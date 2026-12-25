# The compiler for the Move, on the Debian that Schwung's own modules are built with. Made once, by hand (it downloads):
#   docker build -t stellate-move move
# After that `node tools/build.mjs move` finds it.
FROM debian:bookworm
RUN apt-get update && apt-get install -y --no-install-recommends \
    cmake ninja-build gcc-aarch64-linux-gnu g++-aarch64-linux-gnu && rm -rf /var/lib/apt/lists/*
