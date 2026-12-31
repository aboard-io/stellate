// @needs S88Plain S88.watch
(function (W) {
'use strict';
const P = W.S88Plain;
P.meters = {
  get source() { return W.S88; },
  get said() { return W.S88RackLabs?.said; }
};
})(window);
