interface Window {
  siteSource?: Record<string,string>;
}
type SiteRack = [string,string,string,true?];
type SiteGroup = [string,[SiteRack,...SiteRack[]]];
/** the page of tests/browser/atlas-peers.mjs, which puts what it joins on the window */
interface PeerItem { text: string; deleted?: boolean; kept?: boolean }
interface Window {
  link: { status(): { open: string[]; owed: number }; write(change: object): void; items(): PeerItem[] };
}
