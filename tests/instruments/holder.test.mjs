import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { assembleRoom, assemble, readParts, parseParts, header, performance } from '../../tools/instrument.mjs';
import { load } from '../../tools/table-things.mjs';
import { drawn, T, Throw } from '../table/drawn.mjs';
import { start, table } from '../table/harness.mjs';

test('Room chooses by construction and permits an inherited fit to opt out or change posture', () => {
  for (const name of ['marimba','celesta','open-piano','jazz-kick','room-kick'])
    assert.equal(assembleRoom(readParts(name)).stand,undefined,name);
  for (const id of ['cello','guitar','clarinet','saxophone','trombone'])
    assert.equal(load(id).instrument,undefined,id);
  assert.equal(assembleRoom(readParts('clarinet')).stand.type,'reed');
  const build = choice => assembleRoom(parseParts('use violin\nholder '+choice));
  assert.equal(build('none').stand,undefined);
  assert.equal(build('lap').stand.pose.roll,Math.PI/2);
  assert.throws(() => build('unknown'));
  const p = readParts('flute'), before = assembleRoom(p);
  p.bore.length += .1;
  const after = assembleRoom(p);
  assert(after.stand.span[0] > before.stand.span[0]+9);
  assert(after.grams > before.grams);
});

test('detaching the holder keeps the original voices and moving parts', () => {
  for (const k of T.THINGS.filter(k => k.holder)) {
    const { instrument:s } = load(k.id), raw = assemble(readParts(k.id));
    assert.deepEqual(s.voices,raw.voices,k.id);
    assert.deepEqual(s.tables,raw.tables,k.id);
    assert.deepEqual(s.ratios,raw.ratios,k.id);
    const free = drawn(k.id,{ detached:i => i===1 });
    assert.equal(free.filter(p => /^near/.test(p.name)).length,s.draw.filter(q => !q.holder).length,k.id);
    assert(free.every(p => p.points.every(v => v[1]>0)),k.id);
  }
});

test('play leaves the mount upright, a brick frees it and a hard landing breaks the melodic tom', async () => {
  for (const { id } of T.THINGS.filter(k => k.holder)) {
    const s = table([[id]]), e = await start(s,{ note:64 });
    e.render(.3);
    assert.equal(e.status().tabletop.damage[0][0],0,id);
    const { from,way } = Throw.aim(T,s,{ slot:0,what:'brick' });
    e.call('tabletopThrow',0,0,0,from,way,[-way[1]/120,0,0],[0,0,0,1],-1);
    e.render(2.5);
    const now = e.status().tabletop, rows = now.bodies.filter(b => b[1]===0);
    const parent = rows.find(b => b[2]<0), holder = rows.find(b => b[2]===1);
    assert(parent && holder,id);
    assert(now.damage[0][0]>=2,id);
    // A released instrument can settle back on its wide tray.
    assert.notDeepEqual(parent.slice(3,6),holder.slice(3,6),id);
    if (id === 'melodic-tom') {
      assert(now.damage[0][0]>=3);
      assert(rows.some(b => b[2]===0 && b[14]>0));
    }
  }
});

// Direct cable, bypassing room propagation. Includes the new bow and pickups
// (6f2022361, c85d50587), winds and bars (3bad1d0c8, 363d576ca, 74cd7392b)
// and struck keys (66f39fbc2). The recorder keeps its f7167df60 voicing.
// Bowed strings and oud measured on 61a044b37.
const dry = {
  // Free reeds now share the bellows and speak at different times (337f19fb0).
  "accordion": "f1f8567ff8030e4aff729309a0858e4520f6d11f3dd6bacb2dbb1eec95533b2b",
  "agogo": "a52cd9c7d385e9c88f4a9963a88d163939bd81df7a188c973ea7e0a3a2e1f8be",
  "alto-sax": "b5cbcd633a0d7db0003bb4047fb49a3d52bbe186628cddb3b47552cd448131f9",
  "bagpipe-trumpet": "b3410b5aaf16c0c3ebf0f22ee5610ead8c6e3f2c9b7ea08c59fa6dd8e5bee140",
  "banjo": "1d01e182150375142bef42f2f16d66ddfec2b3a3d5722186ad755c11f09b837b",
  "baritone-sax": "064fd319b00a863636b6e7ee3cb04724d03c01772bfb7bba43ba5ad660a9014f",
  "bass-clarinet": "ba66c24678fa3efafc07555f22a411792d32415858f9a0e44422467b58eba9a4",
  "bass-viol": "931fa2b1011f33039a1ef58c88a82701f62b65d95a7fdeb8e92af56a5e01f4a0",
  "bassoon": "85c1bd6c2fbb37741334975fe1a37cd71ab610fc6a380f16c1805d07a910c03b",
  "bongo": "4e7e52efed011b329aa010d36bc2df2f786737af9ff6abdd88155df1c16c500a",
  "bowed-cello": "3e928b684a8cf3df48d4f604625e8a04bc7d928fd7050663faaa5e9d6e227b85",
  "celesta": "5c73731a7a3a3249a4a4a1304f1f32375d3c0490c5f571b8374085dc74fa25fc",
  "clarinet": "885f8101aab537d8871ec779ba689c14543d47599a554aa2ae1edeed9d9806a5",
  "clav": "850d9c791fe71914c20c518c13a3e93718fa19d4f808a84f81a890ee9cfd191f",
  "closed-hat": "6124bd88ea0534fd2122557beefce8d243a40d4f781a8920263540fa05a49832",
  "concert-vibraphone": "ecb0f3514520ebb417e4b3257db9ab1040df94eea6ad7851e28e922aeaf9e397",
  "conga": "e7f9474c63734ea16322ee4d631792de8407cf9b1e76e0746939063ccd5db30f",
  "contrabassoon": "c65b10284fdf1caab9ebccc23c89960839c3704a44b8421315dd69d3622d0c8b",
  "cornett": "8861bcb8faecc2997c66faf37fb938d639608055a825e39e313b5c1a7f35e5a4",
  "cowbell": "266ba79c33fbd5fd8141fff8dfbd630fd7ec6eb1ac89d436c19cf1793c5fc2c1",
  "crash": "13eb279435fcf7f95c48b61dc87760327451ac247eef93295bac9d50ce305728",
  "crotales": "7aa2264a16723ba819c0fe30032f71761eda3485141171056a4888c758aa3cf0",
  "dhol": "9658ac8dbcda9370cbe36c9eb3cbb95f22dcc36ca8528be5964f6acdab539d7b",
  "double-bass": "eac66f76f5b0a7affbff0e6592a37d52bec0c6e98634d8baffb68bae24d274da",
  "dulcimer": "02d98f6c7e71d1b7b3c3c339f8a5703343509a17c2197c189b0492010efb39b8",
  "electric-guitar": "056c08cbd24338150535fa7787bce2f27b84ac37e6a6504572bbb5c33fa110da",
  "english-horn": "c3cfac59a026f7ff655e0a2440c1cc69661e9b8e1c9015b9ef5d95462cabf533",
  "erhu": "f0a58216be03c33da3e2537d14c6956172539d25c6e5384379322751f13fa72a",
  "fiddle": "7d35a6e93fdc900bf01af3b643ca79ab601c9a94dce81ffa77615687d05923e8",
  "finger-bass": "4e9be0ca32b53f7c0fc17d805209cacb0234cd831f2df7063e3501a80cd54fa8",
  "floor-tom": "0519925e0f0ef0f52eab32756d58c52ca65cf68000a992e2a348c3511b1748ee",
  "flugelhorn": "c64806a27b6fb657312785486516baee2b797212eed19476e56f53292188436d",
  "flute": "332c57a4fd071401aa647bb3067652773d301f57b1b146fc2b8f83df111eeb04",
  "glockenspiel": "51c60a9f01cf9f1d42e89d8fae7794e160a98712c277674331c28b4b93d5cf8e",
  "gong-ageng": "433dddaca074ba0ca0299c5c5d3aee5ccb0f29c379b1d46f8944541f3ada54b2",
  // Harmonium uses the same shared reed supply and expression (d0fd8ad0f).
  "harmonium": "d99e8b1b2893ee7e4f1a7eee70d81bbd700e297ad8ad7946825da0484f5f4293",
  "harpsichord": "85f72ea76c54fd011d414c8d70d22c3f176369a4f748aae5d6133c4c435e356e",
  "horn": "717ab8a1d2de3aeb780130ed6dcc4c0b7b118df75049e3d8b1f988bdc102c9a5",
  "jazz-kick": "1291d9b287c6471ca32fb9b2d79a9b79f4628cf4d1d9fc77e6907bbb4ef1cff0",
  "jazz-ride": "e044411d47f99993c3adf291cd30427836671d6c904c9fad079c5dcb9c447fae",
  "jazz-snare": "f8ab23b14ba18181c1457850ab46972cc54e54c2c50de6c92ee6c13ff6c31717",
  "kalimba": "c6db868473d9ee6b3d1589fa83fd7e36a9ed24b04b0eae8832acc04934490917",
  "kendang": "68ce01ad5fb06a975bf81e4fc92604c94ae27a1dddaee42c210b01f812659a22",
  "koto": "d0f7c71c4c3c5cdedf50dfc186ac3091caa2575b785f4c1b217b043f2f7ff32d",
  "mandolin": "04dccfac3e3065120010edc2c26bfbe8ba802028f487bf0f7e74bad561222181",
  "marimba": "0b6ea07e9f56c5e214c4102377dcf698a4e7e8a19851ac0a705a87dd1a8d5d7c",
  "melodic-tom": "65a3d14c752fadc7de02609d10652c3273c6fe90f5867de678c79e513f70c58e",
  "mridangam": "df2d98597eb770ad2402c62d58c5422640b40c01490bdff8afdd4f95100ba027",
  "music-box": "c5df9d1834adf2d6ef877c7d2856a77187b696376a7dc82270b8d4577481339c",
  "nylon-guitar": "8c8018c87544fe49786a34c6fc6c3444f4c2da2c7280126b19bfcf5a5483c9b2",
  "oboe": "2792344a92ac024f72b43679187433b5c5c0a58dfd788e43e0a21d958807bed3",
  "open-hat": "6c8bb6b2d5947b8d464d4e2fca0f22aa5a981effcd9bf5b649b915834109f1c8",
  "open-piano": "972d79ace9cb82de39020ee324cb33512e90c8591a29bd3af7542b86ebc994a3",
  "oud": "f3cf1dd6dc6cee167e32b024bf13dbf3021933d51b81c9d4f0fb7da9985aa355",
  "overdriven-guitar": "2daaef73b94e5ab47ade0f5cc63b3319fff93e1e150a39641a31936e9f3a8819",
  "paired-disc": "00705aa4d9eaec170ef2407ec2b20f8edd15620f91bf31b4ad6a2c36c7fffcfa",
  "pan-pipes": "d42cfc04acccae40c0199434e804b9b3c06a4de239b26fc300111d520473e8f9",
  "pedal-harp": "e4c03a1d50b81bbd548d81ceb8b4cf68f2efc5294ed599c00501b4d695f47da6",
  "piccolo": "9e965989b46f669413b8049a852e8c1c51f24b36f1cc0291616edeaf95192eeb",
  // Pipes draw from one windchest and release into the room (50b2405a5).
  "pipe-organ": "b7908dc5a38658ee4f3275f4e1f4b3dd4ea04c4b430afe6118c0da500b632a16",
  "plucked-cello": "d4675a2672b359d16c78c79b346890c4e3eebeb99301de39294b6179c8d854c2",
  "recorder": "b10e658023c8268c782cce983a5971ca2f3d8919e3db895087ef76fc509a5cb4",
  "reed-piano": "9de35a2199ae3e3ff0e244ecab262675e2f1fa436fb467cd71cf4eccd87def65",
  "room-kick": "7b4558519156486dcb7ca5087ec8f450c9efc1eb6a4afb4bf3972fe740d15de4",
  "room-snare": "b2bda4123c607d44c2a8d970973fe5f3627587d8cff939b06345581c602a8382",
  "sarangi": "080204a9710d9a4156d2a96e3d2b5d20bcc079c0a10f6d8b87f35a1b695680a3",
  "saron": "dfe9e02aaa508857cc493eb3c7939ae8eb0d9e2902aa8ea4596ffbcf9a139c99",
  "shakuhachi": "f65d43250dd02d8b88ebdc83db5a4d63747b4d8f40c1888c5799ec19a49edcbb",
  "sitar": "498c8830b0c87002f313e5826f9048ee8d8d4ca934fbacbde8da978ece6ccd9f",
  "soprano-sax": "818e2834af825f5f2fac722046df99c4d359f12df585bcc8b6e0f5b4331c1c44",
  "steel-guitar": "ba3d5ddaf641f4553bd14c60dc0a2bdc6fc9c566a874fb34c346e53cb26f168e",
  "steel-marimba": "8d950f886468a69c957b8cdf3f116026190c9da838b77d7f1d131f449e8a67f7",
  "steel-pan": "ab770d951d79bb79c49fca8b242e69b63dbd70cb45d0972aa85c17478d0527b7",
  "surdo": "a66c8d41e1f181ae449bf7aa4fce9f8303255168b94c742a562bbd57d63aeb49",
  "tabla": "40c7772ce537abb44a962618dfe54b9d991917c0f99082e3ddb7810eb78e703c",
  "taiko": "763bfee9a6cb38c11d5a3f3765a6768994934cd8859c66d8ffd09bc26e4e18e9",
  "tambourine": "1b483d596a37f24532f3a49b3cc77e484d8de5104f20169c72f80872811dd2cc",
  "tenor-sax": "1f6c500e303bc99243edcff173dae8d7bef8ea4ade55342dd2e407b0361a0f53",
  "tenor-trombone": "78e8404a7a91ba71c387af6804a6a628e085a928ecb4237d6761d9be3248effe",
  "timbales": "d65ef4a001d5d7558f29b385301f2eb3d8a23d290181b5f6847b3d626c74b5e7",
  "tine-piano": "9dfe5145e63416aa69706ee078488d2d37a500db35219dc98225fd4c88fb517c",
  "tonewheel-organ": "69eac496a432846f5af995648038289a4c4a087ec741409b1d2b00ef74f723b8",
  "trumpet": "1d12c4c0d9332f20103140dbefdbccb33de49633f6bd5748bc9819853d66b443",
  "tuba": "883992f1cec79bef88e7724867b889a0ac25909a445f9e011b25b3f89403938e",
  "tubular-bells": "21d0d7297d9591306939c986aee9168b99999af240878230ea55a06e9da1d1c9",
  "twelve-string": "0ad611431aa64680e28b72f5cf291f673c14ade15e64c8cbfb7898871fbb343c",
  "ukulele": "77aed29dac9d25876082086ee294a5db3db4a261239772071633e0e61a07c2ab",
  "upright-bass": "de967f08b747681cef4e8b3577a27575f28fb8010d58fddc9c612c7289ed1c90",
  // Wave 2 now plays the upright soundboard and hammer.
  "upright-piano": "5b03377836a89b0845b36d674525ad2d319fb34d9a37be16d8ef3da0592c913f",
  "viola": "1feb8c38660bb745559815aaa386184562539fd305a904a10384104a635b6fae",
  "violin": "881f41a3d09900c3b50c30cbc52964128f7290b7d85190cffe824603353001ec",
  "wood-hoop-snare": "f079d06c8d5a13aea0c99c298f027a244d95fa6dd6e23d6dacdf274e8fd37247",
  "woodblock": "1b44c54874c2726f7dce58729985ac7cb63a01a62f1dbf4a49958c364aeb54db",
  "xylophone": "e1efad6fa71eef8a8942bcb7f2b4d96e0158679a8c6d168cdf26107ccf508690"
};

test('stock Room voices are sample-identical at the output jack', async () => {
  for (const [id,hash] of Object.entries(dry)) {
    const s = table([[id],['out',200,0]],[[0,0,1,0,100,0]]);
    const e = await start(s,{ notes:[[0,60,1,85],[2,64,1,97]] });
    const { L,R } = e.render(.48);
    assert.equal(createHash('sha256').update(L).update(R).digest('hex'),hash,id);
  }
});

// For the newer plucked and drum families, freeze every note mapping
// as well as the short two-note recording. Panel projections (c85d50587),
// unused vowel removed (ecdb413b3) and typed layer level (cc0dfa0a8).
// Named models expand operator defaults and omit inactive layers.
// (1 January 2027: every one differs from the last only by `harmony: 0`, a field of Neural 9, which is gone)
const compiled = {
  "banjo": "bbb62ad81fd16554c0a7c950e3e2474223b08a99ef4cd7c582820f3539931748",
  "bongo": "39185d7af1ce6de6a9a4b7d4e93cb67ffaa60e3e5b35250eead37aee90f7f750",
  "conga": "35a21cd56a827460939627076c1464d528fd3f4746d906063f564ff12dc3684c",
  "cowbell": "04cfd32caf562e22cad5a29591c4ccb7e0fc0030139ffd1e7b61be23d9d35fcb",
  "dhol": "3ca15a516ba353e6f53ce57aea9044f2c7d7be54a3ef70ccc2c6a62f47f84fbe",
  "dulcimer": "4a768be3d1ef08915deedee60a2a2cfc792973bf4a1e39f43f359b5ce0ba53d9",
  "electric-guitar": "a183dd227d9ea8cf95f8f4466a4f3df32197f9e7e3fc8434120e290e5cc70b6e",
  "finger-bass": "87fa747ba6f7f2715546c9fedc035022b4337e184f7f677b4b2d2c3e4016fe69",
  "kendang": "8c4951ec1f49d17868c9eac1ebb4cc58fdb62092d9131991826468401d06e1ae",
  "koto": "39a51b9f1faee7ebe186a5921819dc01581b0d5fd0b9820ed0a17e2a157744af",
  "mandolin": "581adec94f661e440d438c853db4625d5e2d21541681cecff3dfddc79c6b6f2c",
  "mridangam": "8b7ab7587c6cd52e84213eba8276c6e330451e19bcd840fe3a3a3996c157a3bd",
  "nylon-guitar": "bc15cc4682c72fce2c1e18eb46ee9c315a9a90a9be0a4bc429ad79ef47f282dc",
  "oud": "13d711404dddede8b206d809daf4f0fd48b31ee6f1cbd43592ab1a56d9c2e50d",
  "sitar": "754d1e770f68aac87133a1a9ef259fcce567d711a232867b41709d977f7f6074",
  "surdo": "62566151ec3c195db0063e391429d5cbfe848eb0b9d6127da34578287f68eb92",
  "tabla": "e0968cc46f7b5c67d300b373eea107ebb93bd86264b78fb7fb7a761e9b6422d4",
  "taiko": "bebbc0511f563feb31d736009822a3877acedbd0d1dada9ad3d01e28f8bfd128",
  "tambourine": "184f106162be0427348cc6e55619761ec4544f7b7b363441bf43031eed989e83",
  "timbales": "9da86dfcf32a27c72027cbedae27fb67b645d70f6c5e70c5a2d65019565958ae",
  "twelve-string": "63c63b104243feac4a8fc4db6a477b9ba1ea7f701205f6673e0ead45b7056438",
  "ukulele": "ddb50392ba2a3b4fb90dc802f8c8b006d1cf61eb4d6776ee833890b12630cdb2"
};
test('the new plucked instruments and drums retain every stock voice and patch',()=>{
  for (const [id,hash] of Object.entries(compiled)) {
    const s=assembleRoom(readParts(id));
    const data=[header('Study',s,{id,dials:[{id:'LOUD'},{id:'HARD'}]}),
      s.voices?.map(v=>performance(s,v.note).patch)];
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),hash,id);
  }
});
