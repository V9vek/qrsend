#!/usr/bin/env node
import { program } from "commander";
import { accessSync, constants, createReadStream, statSync } from "fs";
import path from "path";
import http from "http";
import cliProgress from "cli-progress";
import { Transform } from "stream";
import os from "os";
import qrcode from "qrcode-terminal";
import { pipeline } from "stream/promises";

program
  .name("qrsend")
  .description("send files over Wi-Fi with a QR code")
  .version("1.0.0");

program.argument("<file>", "file to send");

program.parse();

const filePath = program.args[0];

// validating file path
const resolvedPath = path.resolve(filePath);

let stats;
try {
  stats = statSync(resolvedPath);
} catch (error) {
  console.error(`❌ File not found: ${filePath}`);
  process.exit(1);
}

if (!stats.isFile()) {
  console.error(`❌ Path is not a regular file: ${filePath}`);
  process.exit(1);
}

try {
  accessSync(resolvedPath, constants.R_OK);
} catch {
  console.error(
    `❌ File exists but is not readable (permissions): ${filePath}`
  );
  process.exit(1);
}

const fileSize = stats.size;
const fileName = path.basename(resolvedPath);

console.log(`✅ Validated: ${fileName} (${fileSize} bytes)`);

// progress bar
const bar = new cliProgress.SingleBar({}, cliProgress.Presets.shades_classic);
bar.start(fileSize, 0);

// server and streaming
const server = http.createServer((req, res) => {
  const progress = new Transform({
    transform(chunk, _, callback) {
      bar.increment(chunk.length);
      callback(null, chunk);
    },
    flush(callback) {
      bar.stop();
      callback();
    },
  });

  res.setHeader("Content-Disposition", `attachment; filename=${fileName}`);
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("Content-Length", fileSize);

  const readStream = createReadStream(resolvedPath);

  pipeline(readStream, progress, res)
    .catch((error) => {
      console.error("pipeline error:", error);
      res.destroy(error);
    })
    .finally(() => server.close());

  res.on("finish", () => server.close());
  res.on("close", () => server.close());
});

server.listen(0, () => {
  const { port } = server.address();

  const ip =
    Object.values(os.networkInterfaces())
      .flat()
      .find((n) => n.family === "IPv4" && !n.internal)?.address || "localhost";

  const url = `http://${ip}:${port}`;

  qrcode.generate(url, { small: true });

  console.log(`🟢 Open http://localhost:${port} to download file ${fileName}`);
});
