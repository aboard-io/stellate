import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
function browsers() {
  try { return require('playwright'); }
  catch { return require('playwright-core'); }
}
const {chromium} = browsers();
export const launch = () => chromium.launch({
  args: ['--disable-audio-output'],
  ...(existsSync(chromium.executablePath()) ? {executablePath:chromium.executablePath()} : {channel:'chrome'})
});
