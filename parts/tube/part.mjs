// A return bend. Work in its own plane, then rotate about the straight.
export function bend(x, y, z, r, direction, tilt) {
  return Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * i / 12, h = r * (1 - Math.cos(a));
    return [x + direction * r * Math.sin(a), y + h * Math.cos(tilt),
      z + h * Math.sin(tilt)];
  });
}

export function shell(diameter, wall, length) {
  return Math.PI * wall * (diameter + wall) * length;
}
