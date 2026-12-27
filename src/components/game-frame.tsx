import { WebView, type WebViewMessageEvent } from 'react-native-webview';

// The only bridge a game gets: it may report a score, nothing else. No native APIs and no user data are
// exposed to game code (App Store guidelines 4.7.2 and 4.7.3).
const BRIDGE = `
  window.MovieMinigames = Object.freeze({
    reportScore: function (value) {
      if (typeof value === 'number' && isFinite(value)) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'score', value: value }));
      }
    }
  });
  true;
`;

export type GameFrameProps = {
  html: string;
  baseUrl: string;
  onScore: (value: number) => void;
  onLoad: () => void;
  onError: () => void;
};

export function GameFrame({ html, baseUrl, onScore, onLoad, onError }: GameFrameProps) {
  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg?.type === 'score' && typeof msg.value === 'number') onScore(msg.value);
    } catch {
      // Ignore anything that isn't a bridge message.
    }
  };

  return (
    <WebView
      source={{ html, baseUrl }}
      originWhitelist={['*']}
      injectedJavaScriptBeforeContentLoaded={BRIDGE}
      onMessage={onMessage}
      onLoadEnd={onLoad}
      onError={onError}
      // Keep the game inside its own bundle: no navigating away or opening pop-ups.
      onShouldStartLoadWithRequest={(req) => req.url === 'about:blank' || req.url.startsWith(baseUrl) || !req.isTopFrame}
      setSupportMultipleWindows={false}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsBackForwardNavigationGestures={false}
      bounces={false}
      scrollEnabled={false}
      overScrollMode="never"
      contentInsetAdjustmentBehavior="never"
      style={{ backgroundColor: '#000' }}
    />
  );
}
