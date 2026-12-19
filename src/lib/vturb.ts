/**
 * O embed do VTurb é tratado como dado: extraímos a conta e o ID do player
 * e o HTML é gerado pelo sistema. Nada do que é colado vai direto para a página.
 *
 * Formato esperado (embed JavaScript do VTurb):
 *   <vturb-smartplayer id="vid-PLAYER_ID" ...></vturb-smartplayer>
 *   ... https://scripts.converteai.net/ACCOUNT_ID/players/PLAYER_ID/v4/player.js ...
 */
export type VturbIds = { account: string; player: string };

const SCRIPT_RE =
  /https:\/\/scripts\.converteai\.net\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/players\/([0-9a-f]{24})\/v4\/player\.js/i;
const ELEMENT_RE = /<vturb-smartplayer[^>]*id=["']vid-([0-9a-f]{24})["']/i;

export function parseVturbEmbed(embed: string): VturbIds | null {
  const m = embed.match(SCRIPT_RE);
  if (!m) return null;
  const account = m[1].toLowerCase();
  const player = m[2].toLowerCase();
  const el = embed.match(ELEMENT_RE);
  if (el && el[1].toLowerCase() !== player) return null; // embed incoerente
  return { account, player };
}

export function playerScriptUrl({ account, player }: VturbIds): string {
  return `https://scripts.converteai.net/${account}/players/${player}/v4/player.js`;
}
