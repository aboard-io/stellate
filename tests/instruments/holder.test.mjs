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

// Before the geometry revision. Direct cable, bypassing room propagation.
const dry = {
  "accordion": "64afa4c1c1d2ddfea422cc721b024b2373ed49256e05e8638e5fa201ce0e4b1c",
  "agogo": "a52cd9c7d385e9c88f4a9963a88d163939bd81df7a188c973ea7e0a3a2e1f8be",
  "alto-sax": "dfce270ead8c13e0bc7345e720208a9132f43ed7bcd8b522c4399135bdfbc5b1",
  "bagpipe-trumpet": "4fc653cf828d8b2172f16972a06a493f8d2aeba5dc66567e0f97b2d3d97f8a12",
  "banjo": "1d01e182150375142bef42f2f16d66ddfec2b3a3d5722186ad755c11f09b837b",
  "baritone-sax": "ae4676d4fe9ea484aaddcf110db25fb177beb660e832630ea1c0b11cf842767c",
  "bass-clarinet": "9097fe1505202ff9ccc4f8bb085d46d21c5e8d6063013d8b3fbb3c80336ddaf9",
  "bass-viol": "e7df8bdcccdecd857fa8f85aef7b41ed4af232564d72fb61e67e2698a03c3047",
  "bassoon": "9304b9a403f97a035eaebcb6ce07d0d1ed73edd67150321ec6feca64c9d3a315",
  "bongo": "4e7e52efed011b329aa010d36bc2df2f786737af9ff6abdd88155df1c16c500a",
  "bowed-cello": "143d10d921ab631f355f93206ad88e651d040c66420f6684fc6a347ee533674e",
  "celesta": "20191c8fb187fa7a17ea5caa7dfa800af4207d1d6b856342a5d20abef4c00b2b",
  "clarinet": "2763583ccff3340dc2a07fd9a7f876a24deedecb7fc071a3f0c5e39bae6f07c7",
  "clav": "1f6f6fc61e840610cc9f636d2acfb60aeae46baa4804ce31e02f92961f97b453",
  "closed-hat": "6124bd88ea0534fd2122557beefce8d243a40d4f781a8920263540fa05a49832",
  "concert-vibraphone": "51b5d59b8c27ab802a4f18249d4f638c10321c20a03ed702a851dab45b09e537",
  "conga": "e7f9474c63734ea16322ee4d631792de8407cf9b1e76e0746939063ccd5db30f",
  "contrabassoon": "c65b10284fdf1caab9ebccc23c89960839c3704a44b8421315dd69d3622d0c8b",
  "cornett": "9ff2b1150a369077f44fe69a0697246a8d0f6e7baed65c203df098c3b655d6b3",
  "cowbell": "266ba79c33fbd5fd8141fff8dfbd630fd7ec6eb1ac89d436c19cf1793c5fc2c1",
  "crash": "13eb279435fcf7f95c48b61dc87760327451ac247eef93295bac9d50ce305728",
  "crotales": "91670dbae2a1c8c169cd4165741fd812a20e3ea6293842b14bbd2d92a294f8d1",
  "dhol": "9658ac8dbcda9370cbe36c9eb3cbb95f22dcc36ca8528be5964f6acdab539d7b",
  "double-bass": "7596e25344679b5e982bbcce15f8f8fdd3b5fa58aed7370f6411fc5f0b937028",
  "dulcimer": "a3f126eba023ac29f63bc8d9667a11bee28593cc08496923c1443f412329016f",
  "electric-guitar": "056c08cbd24338150535fa7787bce2f27b84ac37e6a6504572bbb5c33fa110da",
  "english-horn": "4182d8ed5a2ca9b7e687a40c583481f34375a19696de71499acb7165428a892a",
  "erhu": "98a02fd9a8810d780897a113494ccbfd94b250db1f89ad6c4bdda4dde7db88b2",
  "fiddle": "f49dc107260ef75d37b9f84b18d9b51e6bd31c7fe29a3a1c864bd15bbacea09b",
  "finger-bass": "4e9be0ca32b53f7c0fc17d805209cacb0234cd831f2df7063e3501a80cd54fa8",
  "floor-tom": "0519925e0f0ef0f52eab32756d58c52ca65cf68000a992e2a348c3511b1748ee",
  "flugelhorn": "44865601777fbd2f5bc5c96dc234e3aee2efcb9a63c1dfa0d3e528b4543c7903",
  "flute": "332c57a4fd071401aa647bb3067652773d301f57b1b146fc2b8f83df111eeb04",
  "glockenspiel": "d7ac9ef78ad1cfc946eac0035faa6b5a836e21b52a9d2da48ab71fc21ceffa9b",
  "gong-ageng": "433dddaca074ba0ca0299c5c5d3aee5ccb0f29c379b1d46f8944541f3ada54b2",
  "harmonium": "d686477402123e861f342fce196fa9151a6d8e5a795f768343b6e372931c9e40",
  "harpsichord": "9ad2a1fe52d227f38f9ef4adaeef2ad3efe97a4d5b8c1ac54e100d9cda514713",
  "horn": "f45070c7ae1834f852c45c697a2a681d7ed767e09035a13f4303501145b942be",
  "jazz-kick": "1291d9b287c6471ca32fb9b2d79a9b79f4628cf4d1d9fc77e6907bbb4ef1cff0",
  "jazz-ride": "e044411d47f99993c3adf291cd30427836671d6c904c9fad079c5dcb9c447fae",
  "jazz-snare": "f8ab23b14ba18181c1457850ab46972cc54e54c2c50de6c92ee6c13ff6c31717",
  "kalimba": "4afdcc4e0810a370c94e15aa245f328a327a24efe805c01d414beb6ac91ab94f",
  "kendang": "68ce01ad5fb06a975bf81e4fc92604c94ae27a1dddaee42c210b01f812659a22",
  "koto": "d0f7c71c4c3c5cdedf50dfc186ac3091caa2575b785f4c1b217b043f2f7ff32d",
  "mandolin": "04dccfac3e3065120010edc2c26bfbe8ba802028f487bf0f7e74bad561222181",
  "marimba": "0b6ea07e9f56c5e214c4102377dcf698a4e7e8a19851ac0a705a87dd1a8d5d7c",
  "melodic-tom": "ad4f9badcf12a5a5bef066d7c9a72a2c67818db4ccc37954cdad4a9e4b5c8ef8",
  "mridangam": "df2d98597eb770ad2402c62d58c5422640b40c01490bdff8afdd4f95100ba027",
  "music-box": "13601e229f07c15d3a781928bb4707e14c64abacc7878e4e4746206b65cb7b77",
  "nylon-guitar": "8c8018c87544fe49786a34c6fc6c3444f4c2da2c7280126b19bfcf5a5483c9b2",
  "oboe": "845aaa98e8920600b9ab8c76f228b43eda7c1ff20aa3760ea05fef8a8987844f",
  "open-hat": "6c8bb6b2d5947b8d464d4e2fca0f22aa5a981effcd9bf5b649b915834109f1c8",
  "open-piano": "972d79ace9cb82de39020ee324cb33512e90c8591a29bd3af7542b86ebc994a3",
  "oud": "dd1d05ce750b843cecd1014140d91736d2da21e5609ab90b62d34843a53295ab",
  "overdriven-guitar": "2997cedbfb8f912722f33f16ba157c898707d683953152be81752e553d54ff61",
  "paired-disc": "00705aa4d9eaec170ef2407ec2b20f8edd15620f91bf31b4ad6a2c36c7fffcfa",
  "pan-pipes": "a0284d31affaa305572066ace0cf689362cd7f8ba9b39cf6d3cf080abe2e3d7a",
  "pedal-harp": "e4c03a1d50b81bbd548d81ceb8b4cf68f2efc5294ed599c00501b4d695f47da6",
  "piccolo": "4ac08bd961b63f2b4a255c3d5b387b08a9f0c7dcbdc4d16eb466da8e789153e9",
  "pipe-organ": "88fe12f7831e3284e8e9f554589a47b6cf6775d076e64bd906772eb33a57cb3c",
  "plucked-cello": "d4675a2672b359d16c78c79b346890c4e3eebeb99301de39294b6179c8d854c2",
  "recorder": "b10e658023c8268c782cce983a5971ca2f3d8919e3db895087ef76fc509a5cb4",
  "reed-piano": "9de35a2199ae3e3ff0e244ecab262675e2f1fa436fb467cd71cf4eccd87def65",
  "room-kick": "7b4558519156486dcb7ca5087ec8f450c9efc1eb6a4afb4bf3972fe740d15de4",
  "room-snare": "b2bda4123c607d44c2a8d970973fe5f3627587d8cff939b06345581c602a8382",
  "sarangi": "dc8f4af4d8e871be1bda0349a94193f3455837d1292a0d972da7a73a5c0a8c2f",
  "saron": "dfe9e02aaa508857cc493eb3c7939ae8eb0d9e2902aa8ea4596ffbcf9a139c99",
  "shakuhachi": "341c5fe5ce7d3939c93621ea6c4c4c28e614279ea6cb937503e8175341a27c05",
  "sitar": "498c8830b0c87002f313e5826f9048ee8d8d4ca934fbacbde8da978ece6ccd9f",
  "soprano-sax": "3085a2a475419e4e716337d7cb0dce77c45ce42fe8f90d6247e6fa79f1e9d126",
  "steel-guitar": "ba3d5ddaf641f4553bd14c60dc0a2bdc6fc9c566a874fb34c346e53cb26f168e",
  "steel-marimba": "ab161a447b5659e55004d2095f911c9bc37d56303e80d8397db892ef483ddc92",
  "steel-pan": "8cb257c29f04f4ac81f0ac23121608a642f87532338653d6eb5e3ab0e5de84cc",
  "surdo": "a66c8d41e1f181ae449bf7aa4fce9f8303255168b94c742a562bbd57d63aeb49",
  "tabla": "40c7772ce537abb44a962618dfe54b9d991917c0f99082e3ddb7810eb78e703c",
  "taiko": "763bfee9a6cb38c11d5a3f3765a6768994934cd8859c66d8ffd09bc26e4e18e9",
  "tambourine": "1b483d596a37f24532f3a49b3cc77e484d8de5104f20169c72f80872811dd2cc",
  "tenor-sax": "9fc12e6cfb13a40ca5ece356e12e7446a66375fd6e91164d3471fc86d6388626",
  "tenor-trombone": "8a47ac06358d362bccc53b3d64942173507c53d74e834f0a2726aee225514634",
  "timbales": "d65ef4a001d5d7558f29b385301f2eb3d8a23d290181b5f6847b3d626c74b5e7",
  "tine-piano": "1771c328243ff13c71f7f2b3dcd51571e7c78861af77a83881a4ea20d541e3e1",
  "tonewheel-organ": "69eac496a432846f5af995648038289a4c4a087ec741409b1d2b00ef74f723b8",
  "trumpet": "b736112b819910f02b4b5dc80dcb6e67ab937ac33edda00c73f57fa51f7577fc",
  "tuba": "8688a69325a9b2fa09f1b4b48d7fb05a907a09fa024f62153ccb3ef007609dba",
  "tubular-bells": "870451b264ca3fbe4dc665f7bb3f95c6c46081b16009a488d87ead93df3f937f",
  "twelve-string": "0ad611431aa64680e28b72f5cf291f673c14ade15e64c8cbfb7898871fbb343c",
  "ukulele": "77aed29dac9d25876082086ee294a5db3db4a261239772071633e0e61a07c2ab",
  "upright-bass": "58c3c81c39426279200f62c7bfd05b3c6eef768a7bd15fd925a94706d19e0dcc",
  "upright-piano": "aedd0e6a5da7e5d3d510709681286e214315cfd02f1a42d694aacea804920b41",
  "viola": "8dd660652124210e6d3f8c69ecdecca6cb1613d27fd69167b239f093e1a37cb4",
  "violin": "8c84c78463756b88c9377bbca3cef2186f10e2cccf428bfa7bf472c64ee34ae2",
  "wood-hoop-snare": "f079d06c8d5a13aea0c99c298f027a244d95fa6dd6e23d6dacdf274e8fd37247",
  "woodblock": "1b44c54874c2726f7dce58729985ac7cb63a01a62f1dbf4a49958c364aeb54db",
  "xylophone": "ccefff4ec968c7971c03138aca95d45300ef89e6eac57bdaa4ba8ce4bfd996dc"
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
// as well as the short two-note recording.
const compiled = {
  "banjo": "2329c6046ad88e5a8b550692a9ffe64e582d4f9671596f03b5956c39af5937d5",
  "bongo": "ed64bfd00c6b4a96832bc9f31e496925ff086b1dd4ef52d8d4f604d4218e0f7a",
  "conga": "1d083336859f10726756e8826192fad6d11ef3ed5ba6b9f0dd3a66bf15f44556",
  "cowbell": "260c02fb2284828c2fcb9f5f49caacf17bda7290a9addf042275a0a802c777fc",
  "dhol": "ea5805a82436c9c6b4aaf351b5fa6da94c107d4eb4051b29ea633dae80b7f1e0",
  "dulcimer": "6cc0910bbd669d580101f61268db8b1e607fab8cda2bebeab9e5b36521abcfba",
  "electric-guitar": "7ae5ba1a908e51a0e1f94c6844cee11d41702a8e0a0609fba93122fc8d4d36b2",
  "finger-bass": "c5796772e8f6aeb0aef98c0fcb0f56f0316a7af0d024c9c83b913f421e157aff",
  "kendang": "6aa154402fbb8e079e98f47930122c28685a84bb4124d838cbb4d78eb1d8c07d",
  "koto": "eea4cff99cdb6afc391f1dd9e136e4ee8c63fc242675655c25719e9374849376",
  "mandolin": "48e914b1787445b6bddf3d1fff26514d7ab7986ee438391a7b56934087dd8b11",
  "mridangam": "be76ed0f1c87794e398978450e2865a63c72f7b78606ef0d53f92e16c026d654",
  "nylon-guitar": "4a95f1f7d2865a5e26acf3b7ec4e8f575151145fa4bf9c2d906177bd0a892a85",
  "oud": "8757ebac627431a33b7ad526e41e18d27c39ed7d386ea4f4ae9902cc42c4483d",
  "sitar": "49886083368a82e67ed37ea4598ff3f8c9c6fc78c2ededec1ef15a9526b98065",
  "surdo": "bce223ee0f2f552b5f06c3a535a6025ec8e1cc060fc7e0e0bca483b840d88ac9",
  "tabla": "e379878903923c17a6775ef71ac7ba3d368691ee8ede2607eec075cb73dba66e",
  "taiko": "bcd887d117d86e1dc863fd6b7cee91f02e7ef866b2ef00de35861f98f138d1ba",
  "tambourine": "8550be13d1776f84e7c7349d394a4f1e1e36b208ebb8629071d34766b14735a1",
  "timbales": "c7fbb034ca2613dd7789b1e0ed0886777e512d785864cd1d95a142f9417fc2d9",
  "twelve-string": "f1013dadabc1ae7e25ee9fd61db76b79d0b550417b057b5620d27417035027cf",
  "ukulele": "b78a3846d8b43178bf637f6203bf740679eb1c196ddb321696d6f2bfa30c9a1a"
};
test('the new plucked instruments and drums retain every stock voice and patch',()=>{
  for (const [id,hash] of Object.entries(compiled)) {
    const s=assembleRoom(readParts(id));
    const data=[header('Study',s,{id,dials:[{id:'LOUD'},{id:'HARD'}]}),
      s.voices?.map(v=>performance(s,v.note).patch)];
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),hash,id);
  }
});
