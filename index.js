#!/usr/bin/env node
import { program } from "commander";
import { accessSync, constants, statSync } from "fs";
import path from "path";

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
