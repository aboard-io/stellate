import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
/** @returns {{chromium:PluginChromium}} */
function browsers() {
  let driver;
  try { driver = require('playwright'); }
  catch { driver = require('playwright-core'); }
  if (!driver || typeof driver !== 'object' || !('chromium' in driver)) throw Error('Missing Chromium driver');
  const {chromium} = driver;
  if (!isDriver(chromium)) throw Error('Invalid Chromium driver');
  return {chromium};
}
/** @param {unknown} c @returns {c is PluginChromium} */
function isDriver(c) {
  return !!c && typeof c === 'object' && 'launch' in c && typeof c.launch === 'function'
    && 'executablePath' in c && typeof c.executablePath === 'function';
}
const {chromium} = browsers();
export const launch = () => chromium.launch({
  args: ['--disable-audio-output'],
  ...(existsSync(chromium.executablePath()) ? {executablePath:chromium.executablePath()} : {channel:'chrome'})
});
