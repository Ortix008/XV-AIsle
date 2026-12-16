/* eslint-disable @typescript-eslint/no-require-imports */
const Module = require("module");
const path = require("path");

const empty = path.join(__dirname, "..", "node_modules", "server-only", "empty.js");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === "server-only") return empty;
  return resolve.call(this, request, ...rest);
};
