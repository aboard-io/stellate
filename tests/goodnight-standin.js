// Only used while the picture is missing. Same hit tests as a finished room needs.
(function (root) {
'use strict';
function make(canvas) {
  const pen = canvas.getContext('2d');
  let w, h, spots;
  function size(width, height, scale) {
    w = width;
    h = height;
    canvas.width = w * scale;
    canvas.height = h * scale;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function draw(s) {
    pen.clearRect(0, 0, w, h);
    pen.font = '13px system-ui';
    pen.textAlign = 'center';
    spots = {};
    function spot(id, x, y) {
      const p = { x: Math.max(24, Math.min(w - 24, w * x)), y: h * y, r: 23 };
      spots[id] = p;
      pen.beginPath();
      pen.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      pen.fillStyle = s.held === id ? '#f2ce67' : '#fffaf0';
      pen.fill();
      pen.stroke();
      pen.fillStyle = '#281c14';
      pen.fillText(id, p.x, p.y + 4);
    }
    const left = q => 0.5 + q.x / 400;
    spot('clock', 0.5, 0.23);
    spot('tape', 0.32, 0.34);
    spot('knocker', 0.87, 0.36);
    spot('nell', left(s.nell), 0.52);
    spot('bert', left(s.bert), 0.52);
    spot('pram', left(s.pram), 0.67);
    spot('bell', left(s.pram) + 0.15, 0.67);
    spot('stick', left(s.stick), 0.67);
    s.pegs.forEach((p, i) => spot('peg' + i, 0.1 + 0.8 * p.cm / s.tape.length, 0.85));
    spots.sky = { x: w / 2, y: h * 0.1, r: 22 };
  }
  return { size, draw, where: id => spots?.[id] || null,
    ground: x => ({ cm: (x / w - 0.5) * 400, z: 0 }),
    at: (x, y) => Object.keys(spots).find(id => {
      const p = spots[id];
      return Math.hypot(p.x - x, p.y - y) <= p.r;
    }) || null };
}
root.S88GoodnightArt = { make };
})(window);
