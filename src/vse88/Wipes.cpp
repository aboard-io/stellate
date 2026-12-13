// VSE-88 wipe ROM (43.8, 43.9). SPL defines the geometry, tile names and
// variations. Saved cues address a tile by its position in the ROM.
#include "Vse88.h"
#include <initializer_list>
#include <iterator>

namespace vse88 {
namespace {
struct Tile {
  const char *name;
  int family;
  PixProg program;
};

struct WipeRom {
  struct Variant {
    const char *name;
    std::initializer_list<int32_t> values;
  };
  std::vector<Tile> tiles;
  void add(int family, std::initializer_list<PixInstr> code, std::initializer_list<int> params,
           std::initializer_list<Variant> variants) {
    for (const auto &v : variants) {
      auto &tile = tiles.emplace_back();
      tile.name = v.name;
      tile.family = family;
      tile.program.kind = PixKind::WIPE;
      tile.program.code = code;
      auto value = v.values.begin();
      for (int slot : params) tile.program.code[size_t(slot)].imm = *value++;
    }
  }
};

#include "WipeRom.inc"

const std::vector<Tile> &tiles() {
  static const WipeRom rom = [] {
    WipeRom result;
    load(result);
    return result;
  }();
  return rom.tiles;
}
const Tile *tile(int id) {
  return id >= 0 && id < int(tiles().size()) ? &tiles()[size_t(id)] : nullptr;
}
}  // namespace

int wipeCount() { return int(tiles().size()); }
int wipeFamilies() { return int(std::size(families)); }
int wipeFamily(int id) { const auto *t = tile(id); return t ? t->family : -1; }
const char *wipeFamilyName(int f) { return f >= 0 && f < wipeFamilies() ? families[f] : ""; }
std::string wipeName(int id) { const auto *t = tile(id); return t ? t->name : ""; }
const PixProg *wipeProgram(int id) { const auto *t = tile(id); return t ? &t->program : nullptr; }

int wipeRamp(int id, int x, int y) {
  const auto *program = wipeProgram(id);
  return program ? std::clamp(int(pixRun(*program, PixCtx{}, x, y)), 0, 255) : 0;
}

int wipeAt(int wipe, int x, int y) { return wipeRamp(wipe & 31, x, y); }
}  // namespace vse88
