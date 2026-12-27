import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { APP_NAME } from "@shared/app-info/app-name";
import { APP_DARK_COLOR } from "@shared/styles/app-colors";

/** The computer's own address, which nothing outside the computer reaches. */
const OWN_HOST = "127.0.0.1";

/** A page of the app that a web site sends the user's browser to with its answer. */
interface AnswerPage {
  /** The page's address, to give to the web site. */
  address: string;
  /** The answer's parameters, once it came. */
  answer: Promise<URLSearchParams>;
  close: () => void;
}

/** What an answer page takes for the answer, and says to the user then. */
interface AnswerPageOptions {
  /** Returns true for the parameters of the answer that is waited for; anything else is turned away. */
  isAnswer: (parameters: URLSearchParams) => boolean;
  /** Returns the line that the page shows for an answer. */
  writeMessage: (parameters: URLSearchParams) => string;
}

/** Opens a page on this computer that waits for one answer. Close it once the answer came, or isn't wanted. */
export async function openAnswerPage(options: AnswerPageOptions): Promise<AnswerPage> {
  const { isAnswer, writeMessage } = options;
  let takeAnswer: (parameters: URLSearchParams) => void;
  const answer = new Promise<URLSearchParams>((resolve) => {
    takeAnswer = resolve;
  });
  const server = createServer((request, response) => {
    const { pathname, searchParams } = new URL(request.url ?? "/", `http://${OWN_HOST}`);
    if (pathname !== "/" || !isAnswer(searchParams)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", Connection: "close" });
    response.end(writePage(writeMessage(searchParams)), () => takeAnswer(searchParams));
  });
  server.listen(0, OWN_HOST);
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return {
    address: `http://${OWN_HOST}:${port}`,
    answer,
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

/** Writes the page as the browser shows it, in the app's own look. */
function writePage(message: string): string {
  const style = [
    "display: grid",
    "place-content: center",
    "min-height: 90vh",
    "text-align: center",
    `background: ${APP_DARK_COLOR}`,
    "color: white",
    "font-family: 'Segoe UI', sans-serif",
  ].join("; ");
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${APP_NAME}</title></head>` +
    `<body style="${style}"><h1>${APP_NAME}</h1><p>${message}</p></body></html>`
  );
}
