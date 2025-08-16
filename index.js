#!/usr/bin/env node
import { program } from "commander";
import { accessSync, constants, createReadStream, statSync } from "fs";
import path from "path";
import http from "http";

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

// server and streaming
const server = http.createServer((req, res) => {
  res.setHeader("Content-Disposition", `attachment; filename=${fileName}`);
  res.setHeader("Content-Type", "application/octet-stream");

  const readStream = createReadStream(resolvedPath);
  readStream.pipe(res);

  readStream.on("error", (err) => {
    console.error("Stream error:", err);
    res.destroy(err);
    server.close();
    process.exit(1);
  });

  res.on("finish", () => server.close());
  res.on("close", () => server.close());
});

server.listen(0, () => {
  const { port } = server.address();
  console.log(`🟢 Open http://localhost:${port} to download file ${fileName}`);
});
