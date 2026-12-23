import { join } from "node:path";
import { isStoppedOnRequest } from "../failures/plain-failure";
import { runProgram } from "../processes/run-program";

/** Separates the time from the count in the helper's lines. */
const LINE_VALUE_SEPARATOR = "|";

/**
 * Writes, four times a second, "milliseconds since 1970|bytes": what the computer's network connections
 * have received so far. Counted are the connections that lead out (those with a gateway), without the
 * tunnels that run over them, whose bytes would count twice. Which there are is looked up every few
 * seconds only. Ends when it can no longer write, so it never outlives the app.
 */
const COUNTING_SCRIPT = `
$ErrorActionPreference = 'Stop'
$uncounted = 'Loopback', 'Tunnel', 'Ppp'
for ($round = 0; ; $round++) {
  if ($round % 20 -eq 0) {
    $connections = @([System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
      Where-Object {
        $_.OperationalStatus -eq 'Up' -and
        $uncounted -notcontains $_.NetworkInterfaceType -and
        $_.GetIPProperties().GatewayAddresses.Count -gt 0
      })
  }
  $received = [long]0
  foreach ($connection in $connections) { $received += $connection.GetIPStatistics().BytesReceived }
  $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  [Console]::Out.WriteLine("$now${LINE_VALUE_SEPARATOR}$received")
  Start-Sleep -Milliseconds 250
}
`;

/** Called with what the computer has received so far, and when that was read. */
type ComputerTrafficListener = (receivedBytes: number, atMilliseconds: number) => void;

/**
 * Reads how much the whole computer receives from the network, through a small helper that asks Windows'
 * own counters, until the signal stops it. Where that can't be read, the reading just ends.
 */
export async function readComputerTraffic(
  onRead: ComputerTrafficListener,
  signal: AbortSignal,
): Promise<void> {
  try {
    const { errorOutput } = await runProgram(
      getPowerShellPath(),
      ["-NoProfile", "-NonInteractive", "-EncodedCommand", encodeScript(COUNTING_SCRIPT)],
      {
        signal,
        isStandardOutputKept: false,
        onOutputLine: (line, output) => {
          if (output === "standard") {
            tellCount(line, onRead);
          }
        },
      },
    );
    console.warn("The computer's network traffic can't be read.", errorOutput);
  } catch (error) {
    if (!isStoppedOnRequest(error)) {
      console.warn("The computer's network traffic can't be read.", error);
    }
  }
}

function tellCount(line: string, onRead: ComputerTrafficListener): void {
  const [atMilliseconds, receivedBytes] = line.split(LINE_VALUE_SEPARATOR).map(Number);
  if (Number.isFinite(atMilliseconds) && Number.isFinite(receivedBytes)) {
    onRead(receivedBytes ?? 0, atMilliseconds ?? 0);
  }
}

/** Encodes a script as PowerShell takes it on its command line, whatever characters it holds. */
function encodeScript(script: string): string {
  return Buffer.from(script, "utf16le").toString("base64");
}

/** The PowerShell that is part of Windows. */
function getPowerShellPath(): string {
  const windowsFolderPath = process.env.SystemRoot ?? String.raw`C:\Windows`;
  return join(windowsFolderPath, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}
