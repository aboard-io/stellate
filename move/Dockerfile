# Make this separately. The ordinary build only runs an existing image offline.
#   docker build -t stellate-move move
# Jammy supplies CMake 3.22 and an ARM sysroot with glibc 2.35.
FROM ubuntu:22.04
RUN apt-get update && apt-get install -y --no-install-recommends \
    cmake ninja-build gcc-aarch64-linux-gnu g++-aarch64-linux-gnu \
    libc6-dev-arm64-cross binutils-aarch64-linux-gnu \
    && rm -rf /var/lib/apt/lists/*
