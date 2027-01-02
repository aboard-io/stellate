// What tests/menu-rows.test.mjs reads of the app's menus. The page's own shapes are in ui/types/commands.d.ts.
interface MenuTestRow { k: string; name: string; run?: string; args?: object; rows?: () => MenuTestLine[] | Promise<MenuTestLine[]>; part?: string; choice: boolean; pair?: number }
type MenuTestLine = MenuTestRow | '-';
interface MenuTestTold { name: string; command?: string; off?: string | boolean; rows?: MenuTestTold[] }
interface MenuTestPage {
  S88C: { exec(id: string, args?: object): unknown; get(id: string): { args: object; value?: object; prompt?: object } | undefined };
  S88: { song: { tracks: object[]; sections: { bars?: number }[] } };
  S88App: { worldReady?(): Promise<object> };
  S88Menus: { names(): string[]; of(name: string, at: object): MenuTestLine[]; run(row: MenuTestRow): unknown };
}
