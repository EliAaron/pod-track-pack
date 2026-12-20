/**
 * The address of the page this computer's network filter (Netspark) sends a blocked request to. A blocked
 * request is answered with a tiny page that leads there.
 */
const BLOCK_PAGE_ADDRESS_PATTERN = /safepage\.neto\.net\.il\/\?a=block/;

/**
 * The longest answer that can be the filter's block page. A real page the filter lets through may carry
 * the block address too (in the filter's own script inside it), but is far longer.
 */
const LONGEST_BLOCK_PAGE_CHARACTERS = 4000;

/** What the user is told when the filter blocked a request. */
export const NETWORK_FILTER_BLOCK_REASON = "The network filter blocked it.";

/** Returns true when an answer's text is the network filter's block page. */
export function isNetworkFilterBlockPage(answerText: string): boolean {
  return (
    answerText.length <= LONGEST_BLOCK_PAGE_CHARACTERS &&
    BLOCK_PAGE_ADDRESS_PATTERN.test(answerText)
  );
}
