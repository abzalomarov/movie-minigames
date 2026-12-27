import { useEffect, useRef } from 'react';

import type { GameFrameProps } from './game-frame';

// Web version, for testing in a browser. The game runs in a sandboxed iframe without same-origin access,
// so it can't reach the app's page or session; it may only post a score to the parent.
const bridge = `<script>
  window.MovieMinigames = Object.freeze({
    reportScore: function (value) {
      if (typeof value === 'number' && isFinite(value)) parent.postMessage({ type: 'mm-score', value: value }, '*');
    }
  });
</script>`;

export function GameFrame({ html, baseUrl, onScore, onLoad, onError }: GameFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'mm-score' && typeof e.data.value === 'number') onScore(e.data.value);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onScore]);

  // A <base> tag makes the game's relative scripts, styles and assets load from its bundle folder.
  const head = `<base href="${baseUrl}">${bridge}`;
  const srcDoc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + head) : head + html;

  return (
    <iframe
      ref={frame}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-pointer-lock"
      allow="autoplay; fullscreen"
      onLoad={onLoad}
      onError={onError}
      style={{ flex: 1, width: '100%', height: '100%', border: 0, backgroundColor: '#000' }}
    />
  );
}
