import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadSysModules() {
  const ctx = { console, Math, Date, Array, Object, String, Number, Boolean, Map, Set, JSON, RegExp };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'hw-controls.js'), 'utf8'), ctx, { filename: 'hw-controls.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'sys-previews.js'), 'utf8'), ctx, { filename: 'sys-previews.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'sys-modules.js'), 'utf8'), ctx, { filename: 'sys-modules.js' });
  return { M: ctx.S88SysModules, P: ctx.S88SysPreviews };
}

const SAMPLE_SOURCES = {
  labApps: [
    { id: 'gallery', title: 'ALL STUDIOS', cat: 'INDEX', col: 'amber', about: 'Index' },
    { id: 'drone', title: 'DRONE LAB', cat: 'LABS', col: 'amber', about: '4-voice drone' },
    { id: 'visuals', title: 'VISUAL LAB', cat: 'VISUAL', col: 'cyan', about: 'Shaders' },
  ],
  libIndex: {
    studios: [
      { id: 'acid', name: 'Acid', path: 'spl/studios/acid.spl', about: '303 + 808 loop' },
      { id: 'tool-echo-chamber', name: 'Echo Chamber', path: 'spl/studios/tool-echo-chamber.spl', about: 'DSP room' },
    ],
    songs: [{ file: 'demo.json', name: 'Demo Song', bpm: 120, bars: 16, about: 'Starter track' }],
    repertoire: [{ id: 'bach', name: 'Invention', path: 'spl/repertoire/bach.spl', about: 'Two voices' }],
    racks: [{ id: 'west-cabinet', name: 'West Cabinet', path: 'spl/racks/west-cabinet.spl', about: 'Cream cabinet' }],
    micro: [{ id: 'tape-echo', name: 'Tape Echo', file: 'tape-echo.json', cost: 42, about: 'Stereo echo' }],
    pictures: [{ id: 'city', name: 'City', path: 'spl/pictures/city.spl', about: 'Night skyline' }],
    tutorials: [{ id: 'acid', title: 'Acid House', about: 'Build an acid line' }],
  },
  customGenres: [{ name: 'My Dub', bpm: 84, scale: 'MINOR', family: 'DUB' }],
  courses: [{ id: 'counterpoint', title: 'Counterpoint (FUX)' }],
  tutorials: [{ id: 'rock', title: 'Rock Beat' }],
  manual: [{ id: 'machine', title: 'The Machine', file: 'machine.json' }],
  localSampleCds: [{ name: '90sBreaksVol1' }],
};

test('buildCatalog populates all 8 MODULES categories with real items', () => {
  const { M } = loadSysModules();
  const cat = M.buildCatalog(SAMPLE_SOURCES);
  assert.equal(cat.byCat.studios.length, 6); // components + eurorack + 2 labs (skip gallery) + 2 studios
  assert.equal(cat.byCat.songs.length, 2);   // 1 song + 1 repertoire
  assert.ok(cat.byCat.genres.length >= 13);  // 1 custom + 12 builtins
  assert.ok(cat.byCat.learn.length >= 7);    // fux + course + 2 tuts + chords + form + ear + cof
  assert.equal(cat.byCat.racks.length, 3);   // eurorack + 1 rack + 1 micro
  assert.equal(cat.byCat.samples.length, 8); // 7 aging + 1 CD
  assert.equal(cat.byCat.pictures.length, 1);
  assert.equal(cat.byCat.manual.length, 1);
  assert.ok(cat.all.length >= 40);
});

test('filterItems matches title, badge, and about case-insensitively', () => {
  const { M } = loadSysModules();
  const cat = M.buildCatalog(SAMPLE_SOURCES);
  assert.equal(M.filterItems(cat.all, '303').length, 4); // Eurorack (studios+racks) + Acid studio + Acid House genre
  assert.equal(M.filterItems(cat.all, 'MY DUB').length, 1);
  assert.equal(M.filterItems(cat.byCat.studios, 'DSP').length, 1);
  assert.equal(M.filterItems(cat.all, '').length, cat.all.length);
});

test('classifyAction maps every item kind to its real double-click action', () => {
  const { M } = loadSysModules();
  const cat = M.buildCatalog(SAMPLE_SOURCES);
  assert.equal(M.classifyAction(cat.byCat.studios.find(x => x.id === 'drone')), 'workspace_lab');
  assert.equal(M.classifyAction(cat.byCat.studios.find(x => x.id === 'acid')), 'workspace_room');
  assert.equal(M.classifyAction(cat.byCat.songs.find(x => x.kind === 'song')), 'load_song');
  assert.equal(M.classifyAction(cat.byCat.songs.find(x => x.kind === 'repertoire')), 'run_spl_music');
  assert.equal(M.classifyAction(cat.byCat.genres.find(x => x.kind === 'custom_genre')), 'use_genre');
  assert.equal(M.classifyAction(cat.byCat.learn.find(x => x.kind === 'fux')), 'workspace_fux');
  assert.equal(M.classifyAction(cat.byCat.learn.find(x => x.kind === 'course')), 'workspace_course');
  assert.equal(M.classifyAction(cat.byCat.learn.find(x => x.kind === 'tutorial')), 'workspace_tutorial');
  assert.equal(M.classifyAction(cat.byCat.learn.find(x => x.kind === 'ear')), 'workspace_ear');
  assert.equal(M.classifyAction(cat.byCat.racks.find(x => x.kind === 'rack')), 'workspace_room');
  assert.equal(M.classifyAction(cat.byCat.racks.find(x => x.kind === 'micro')), 'install_micro');
  assert.equal(M.classifyAction(cat.byCat.samples.find(x => x.kind === 'aging')), 'apply_aging');
  assert.equal(M.classifyAction(cat.byCat.samples.find(x => x.kind === 'sample_cd')), 'filter_samples');
  assert.equal(M.classifyAction(cat.byCat.pictures[0]), 'add_picture');
  assert.equal(M.classifyAction(cat.byCat.manual[0]), 'workspace_manual');
});

test('buildCatalog supports full 516-genre genresCatalog when supplied', () => {
  const { M } = loadSysModules();
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui', 'genres.json'), 'utf8'));
  const cat = M.buildCatalog(Object.assign({}, SAMPLE_SOURCES, { genresCatalog: raw.genres }));
  assert.ok(cat.byCat.genres.length >= 516);
  const house = cat.byCat.genres.find(g => g.title === 'HOUSE');
  assert.ok(house);
  assert.equal(house.raw.bpm, 122);
  assert.ok(Array.isArray(house.raw.kin) && house.raw.kin.length > 0);
});

test('S88SysPreviews parses real studio, picture, course, and genre assets into flat HTML previews', () => {
  const { P } = loadSysModules();

  const studioSrc = fs.readFileSync(path.join(ROOT, 'ui', 'spl', 'studios', 'east-coast.spl'), 'utf8');
  const sp = P.parseStudioSpl(studioSrc);
  assert.equal(sp.surface, 'rack');
  assert.equal(sp.tempo, 96);
  assert.ok(sp.knobs.length >= 4);
  assert.ok(sp.cables.length >= 2);
  assert.ok(sp.lessons.length >= 5);
  const studioHtml = P.renderStudioPreviewHtml({ id: 'east-coast' }, sp);
  assert.match(studioHtml, /sys-prev-box/);
  assert.match(studioHtml, /CUTOFF|Cutoff/i);
  assert.match(studioHtml, /GUIDED PATCH OUTLINE/);

  const picSrc = fs.readFileSync(path.join(ROOT, 'ui', 'spl', 'pictures', '80-prism.spl'), 'utf8');
  const pp = P.parsePictureSpl(picSrc);
  assert.equal(pp.gallery, '1980s Loops');
  assert.ok(pp.palette.length >= 6);
  assert.equal(pp.palette[0].hex, '#110022');
  assert.ok(pp.sliders.length >= 2);
  const picHtml = P.renderPicturePreviewHtml({ id: '80-prism' }, pp);
  assert.match(picHtml, /sys-prev-pic/);
  assert.match(picHtml, /#110022/);

  const courseSrc = fs.readFileSync(path.join(ROOT, 'ui', 'spl', 'courses', 'counterpoint.spl'), 'utf8');
  const cp = P.parseCourseSpl(courseSrc);
  assert.equal(cp.title, 'COUNTERPOINT');
  assert.equal(cp.bpm, 80);
  assert.ok(cp.phases.length >= 2);
  const courseHtml = P.renderCoursePreviewHtml({ id: 'counterpoint' }, cp);
  assert.match(courseHtml, /THE INTERVALS/);
  assert.match(courseHtml, /FIRST SPECIES/);

  const genresRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui', 'genres.json'), 'utf8')).genres;
  const house = genresRaw.find(g => g.name === 'HOUSE');
  const gp = P.parseGenreRecord(house);
  assert.equal(gp.bpm, 122);
  assert.equal(gp.meter, '4/4');
  assert.ok(gp.drums.K);
  const genreHtml = P.renderGenrePreviewHtml(house, false);
  assert.match(genreHtml, /16-STEP GROOVE MATRIX/);
  assert.match(genreHtml, /MELODIC CONTOUR/);
  assert.match(genreHtml, /AUDITION GROOVE/);
  assert.match(genreHtml, /data-sys-prev-kin=/);

  const srcPrev = P.renderSourcePreviewHtml('pictures', picSrc, { id: '80-prism' });
  assert.match(srcPrev, /VSE-88 SCENE/);
});
