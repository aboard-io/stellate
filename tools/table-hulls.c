// Build collision data offline with the same Box3D that consumes it.
// Input and output are sequences of length-prefixed arrays (table-hulls.mjs).
#include "box3d/collision.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

// A triangulated convex hull has at most 6n - 12 half edges.
// Box3D stores their indices in bytes.
enum { LIMIT = (UINT8_MAX + 12) / 6 };
static const float target = .24f, shift = .26f, tolerance = .28f;

// Farthest point sampling against the current solid, including edges
// and corners. A support plane in any direction then misses by at most
// the largest remaining distance. Keep a little room for solver slop.
static float farthest(const b3Vec3* mesh, int count, const b3Vec3* points,
                      int n, b3Vec3* next, b3Vec3* fit,
                      const b3Vec3* source) {
    b3DistanceInput in = { .proxyA = { points, n, 0 }, .transform = b3Transform_identity };
    float worst = 0;
    for (int i = 0; i < count; ++i) {
        in.proxyB = (b3ShapeProxy){ mesh + i, 1, 0 };
        b3SimplexCache cache = {0};
        b3DistanceOutput gap = b3ShapeDistance(&in, &cache, NULL, 0);
        float d = gap.distance;
        if (fit && d > target) {
            // Move the nearest face towards the missed vertex, keeping
            // every corner within 0.26 cm of its source.
            for (int j = 0; j < cache.count; ++j) {
                int k = cache.indexA[j];
                b3Vec3 r = b3Sub(points[k], source[k]);
                r = b3MulAdd(r, d - target, gap.normal);
                fit[k] = b3MulAdd(source[k], shift / fmaxf(shift, b3Length(r)), r);
            }
        }
        if (d > worst) {
            worst = d;
            *next = mesh[i];
        }
    }
    return worst;
}

static b3HullData* cook(const b3Vec3* mesh, int count) {
    b3Vec3 points[LIMIT], source[LIMIT];
    source[0] = points[0] = mesh[0];
    for (int n = 1; n <= LIMIT; ++n) {
        b3Vec3 next;
        if (n >= 4) {
            for (int i = 0; i < 3; ++i)
                farthest(mesh, count, points, n, &next, points, source);
        }
        const float gap = farthest(mesh, count, points, n, &next, NULL, NULL);
        if (n >= 4 && gap <= tolerance) return b3CreateHull(points, n, n);
        if (n == LIMIT || gap == 0) break;
        source[n] = points[n] = next;
    }
    return NULL; // split the mesh and try the smaller pieces
}

int main(void) {
    int count;
    while (fread(&count, sizeof count, 1, stdin)) {
        if (count <= 0) return 1;
        b3Vec3* mesh = malloc(count * sizeof *mesh);
        if (!mesh || fread(mesh, sizeof *mesh, count, stdin) != (size_t)count) return 1;
        b3HullData* h = cook(mesh, count);
        // Check again after Box3D merges nearby vertices and faces.
        b3Vec3 spare;
        if (h && farthest(mesh, count, b3GetHullPoints(h), h->vertexCount,
                          &spare, NULL, NULL) > tolerance) return 1;
        int bytes = h ? h->byteCount : 0;
        fwrite(&bytes, sizeof bytes, 1, stdout);
        if (h) {
            fwrite(h, 1, bytes, stdout);
            b3DestroyHull(h);
        }
        free(mesh);
    }
}
