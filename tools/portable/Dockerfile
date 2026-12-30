# Make this separately. The ordinary build only runs an existing image offline.
#   docker build -t stellate-portable tools/portable
# Debian 12 has glibc 2.36. The build looks at what the library asks for and
# withholds it if that is newer than the controller's.
FROM debian:bookworm
# On an ARM machine the ordinary compiler is the one for the controller, under the same name.
RUN apt-get update \
    && if [ "$(dpkg --print-architecture)" = arm64 ]; then tools="gcc g++ binutils"; \
       else tools="gcc-aarch64-linux-gnu g++-aarch64-linux-gnu libc6-dev-arm64-cross binutils-aarch64-linux-gnu"; fi \
    && apt-get install -y --no-install-recommends cmake ninja-build $tools \
    && rm -rf /var/lib/apt/lists/*
