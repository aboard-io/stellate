// @needs S88Plain S88.FILTERS S88.filterUses S88D.filterCurve
(function (W) {
'use strict';
const P = W.S88Plain;
P.filterPlot = {
  get types() { return W.S88.FILTERS; },
  uses: (...a) => W.S88.filterUses(...a),
  curve: (...a) => W.S88D.filterCurve(...a)
};
})(window);
