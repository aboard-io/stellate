interface Window {
  siteSource?: Record<string,string>;
}
type SiteRack = [string,string,string,true?];
type SiteGroup = [string,[SiteRack,...SiteRack[]]];
