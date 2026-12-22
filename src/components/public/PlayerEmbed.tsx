/** Player do VTurb gerado a partir dos IDs validados (nunca do embed colado). */
export function PlayerEmbed({ account, player }: { account: string; player: string }) {
  const scriptUrl = `https://scripts.converteai.net/${account}/players/${player}/v4/player.js`;
  return (
    <>
      <link rel="preload" href={scriptUrl} as="script" />
      <link rel="preload" href="https://scripts.converteai.net/lib/js/smartplayer-wc/v4/smartplayer.js" as="script" />
      <link rel="dns-prefetch" href="https://cdn.converteai.net" />
      <link rel="dns-prefetch" href="https://images.converteai.net" />
      <link rel="dns-prefetch" href="https://api.vturb.com.br" />
      {/* O script do VTurb mexe no elemento antes do React hidratar; a diferença é esperada. */}
      <div
        className="player"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `<vturb-smartplayer id="vid-${player}" style="display:block;margin:0 auto;width:100%"></vturb-smartplayer>`,
        }}
      />
      <script src={scriptUrl} async />
    </>
  );
}
