// Turn a raw fetch failure ("Failed to fetch", "Network request failed") into something a person can act on.
export const friendlyError = (message: string) =>
  /failed to fetch|network request failed|load failed|fetch failed/i.test(message)
    ? "Can't reach the server. Check your connection and try again in a minute."
    : message;
