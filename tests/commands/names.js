'use strict';
// A scene, a track and a pattern may have a name of 24 letters, whichever way it comes in
module.exports = (H, assert) => {
  const { M } = H, { S88App: A, S88C: C, S88Doc: D } = window;
  const long = 'ABCDEFGHIJKLMNOPQRSTUVWX';
  return {
    'names: 24 letters stay whole, for a scene and a track'() {
      D.load(A.INIT.song());
      C.exec('scene.rename', { i: 0, value: long + 'YZ' });
      assert.equal(M.song.scenes[0].name, long);
      C.exec('track.rename', { t: 0, value: long + 'YZ' });
      assert.equal(M.song.tracks[0].name, long);
      const again = window.S88Schema.readSong(JSON.parse(JSON.stringify(M.song)));
      assert.equal(again.scenes[0].name, long, 'and in a file');
    },
    'names: a copy keeps its number, however long the name'() {
      const names = window.S88Names, song = list => ({ scenes: list.map(name => ({ name })) });
      assert.equal(names.copyName(song(['VERSE']), 'VERSE'), 'VERSE 2');
      assert.equal(names.copyName(song(['ABCDEFGHIJKLM 99']), 'ABCDEFGHIJKLM 99'), 'ABCDEFGHIJKLM 100');
      const two = long.slice(0, 22) + ' 2';
      assert.equal(names.copyName(song([long]), long), two);
      assert.equal(names.copyName(song([long, two]), long), long.slice(0, 22) + ' 3');
    },
  };
};
