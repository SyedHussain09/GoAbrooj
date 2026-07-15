import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const appDirectory = fileURLToPath(new URL("../", import.meta.url));
const buildIdentifier = fileURLToPath(
  new URL("../.next/BUILD_ID", import.meta.url),
);
const nextCli = fileURLToPath(
  new URL("../node_modules/next/dist/bin/next", import.meta.url),
);
const playwrightCli = fileURLToPath(
  new URL("../../../node_modules/@playwright/test/cli.js", import.meta.url),
);
const forwardedArguments = process.argv.slice(2);

let testProcess;
let serverProcess;
let shuttingDown = false;

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function waitForExit(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }

  return new Promise((resolve) => child.once("exit", resolve));
}

async function reservePort() {
  const probe = createServer();

  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });

  const address = probe.address();
  if (!address || typeof address === "string") {
    probe.close();
    throw new Error("Unable to reserve a loopback port for Playwright.");
  }

  await new Promise((resolve, reject) =>
    probe.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}

async function waitForServer(baseURL, child, timeoutMilliseconds = 60_000) {
  const deadline = Date.now() + timeoutMilliseconds;

  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `Next.js exited before becoming ready (code ${child.exitCode ?? "none"}, signal ${child.signalCode ?? "none"}).`,
      );
    }

    try {
      const response = await fetch(baseURL, {
        cache: "no-store",
        signal: AbortSignal.timeout(2_000),
      });
      if (response.ok) {
        return;
      }
    } catch {
      // The server is still starting.
    }

    await wait(100);
  }

  throw new Error(
    `Next.js did not become ready at ${baseURL} within 60 seconds.`,
  );
}

function runPlaywright(baseURL) {
  testProcess = spawn(
    process.execPath,
    [playwrightCli, "test", ...forwardedArguments],
    {
      cwd: appDirectory,
      env: {
        ...process.env,
        PLAYWRIGHT_BASE_URL: baseURL,
      },
      shell: false,
      stdio: "inherit",
      windowsHide: true,
    },
  );

  return new Promise((resolve, reject) => {
    testProcess.once("error", reject);
    testProcess.once("exit", (code, signal) => {
      resolve(code ?? (signal ? 1 : 0));
    });
  });
}

async function stopServer() {
  if (!serverProcess || serverProcess.exitCode !== null) {
    return;
  }

  serverProcess.kill(process.platform === "win32" ? "SIGKILL" : "SIGTERM");
  await Promise.race([waitForExit(serverProcess), wait(5_000)]);

  if (serverProcess.exitCode === null && serverProcess.signalCode === null) {
    serverProcess.kill("SIGKILL");
    await waitForExit(serverProcess);
  }
}

async function shutdown(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  testProcess?.kill(signal);
  await stopServer();
  process.exit(signal === "SIGINT" ? 130 : 143);
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

async function main() {
  if (!existsSync(playwrightCli)) {
    throw new Error("Playwright is not installed. Run pnpm install first.");
  }

  const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;
  if (externalBaseURL) {
    return runPlaywright(externalBaseURL);
  }

  if (!existsSync(buildIdentifier)) {
    throw new Error(
      "The Next.js production build is missing. Run pnpm build first.",
    );
  }

  const port = await reservePort();
  const baseURL = `http://127.0.0.1:${port}`;

  serverProcess = spawn(
    process.execPath,
    [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: appDirectory,
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: "1",
        NEXT_PUBLIC_APP_URL: baseURL,
      },
      shell: false,
      stdio: ["ignore", "inherit", "inherit"],
      windowsHide: true,
    },
  );

  try {
    await waitForServer(baseURL, serverProcess);
    return await runPlaywright(baseURL);
  } finally {
    await stopServer();
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
  await stopServer();
}
