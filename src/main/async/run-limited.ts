/**
 * Runs a task for every item, a few at a time, and waits for all of them. A task is expected to handle
 * its own failures; one that still throws is logged and doesn't stop the others.
 *
 * @param concurrentCount How many tasks run at the same time.
 */
export async function runLimited<TItem>(
  items: readonly TItem[],
  concurrentCount: number,
  runTask: (item: TItem) => Promise<void>,
): Promise<void> {
  const waitingItems = [...items];
  const runNextItems = async (): Promise<void> => {
    for (let item = waitingItems.shift(); item !== undefined; item = waitingItems.shift()) {
      try {
        await runTask(item);
      } catch (error) {
        console.error("A task failed.", error);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrentCount) }, runNextItems));
}
