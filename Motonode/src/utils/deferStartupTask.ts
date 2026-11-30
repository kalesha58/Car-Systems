import { InteractionManager } from 'react-native';

/**
 * Run work that isn't needed for the first screen (presence, push token, blocked users,
 * booking history) after the app has finished its first render, so it doesn't compete with
 * the screen the user is waiting for. Returns a cancel function for effect cleanup.
 */
export function deferStartupTask(task: () => void, delayMs = 1500): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;
  const interaction = InteractionManager.runAfterInteractions(() => {
    if (cancelled) return;
    timer = setTimeout(() => {
      if (!cancelled) task();
    }, delayMs);
  });
  return () => {
    cancelled = true;
    interaction.cancel();
    if (timer) clearTimeout(timer);
  };
}
