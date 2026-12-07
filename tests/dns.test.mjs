import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

function run(value) {
  const env = { ...process.env };
  if (value === undefined) delete env.MONGODB_DNS_SERVERS;
  else env.MONGODB_DNS_SERVERS = value;
  return spawnSync(process.execPath, ["--input-type=module", "-e", `
    import dns from "node:dns";
    import { configureDns } from "./lib/dns.mjs";
    const before = dns.getServers();
    configureDns();
    configureDns();
    console.log(JSON.stringify({ before, after: dns.getServers(), promises: dns.promises.getServers() }));
  `], { encoding: "utf8", env });
}

test("sets the requested default resolvers", () => {
  const result = run(undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).after, ["1.1.1.1", "8.8.8.8"]);
  assert.deepEqual(JSON.parse(result.stdout).promises, ["1.1.1.1", "8.8.8.8"]);
});

test("supports an explicit override and system DNS opt-out", () => {
  const override = run(" 9.9.9.9, 149.112.112.112 ");
  assert.equal(override.status, 0, override.stderr);
  assert.deepEqual(JSON.parse(override.stdout).after, ["9.9.9.9", "149.112.112.112"]);
  const disabled = run("");
  assert.equal(disabled.status, 0, disabled.stderr);
  const servers = JSON.parse(disabled.stdout);
  assert.deepEqual(servers.after, servers.before);
});

test("rejects malformed server lists", () => {
  const result = run("1.1.1.1,");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /MONGODB_DNS_SERVERS/);
});

test("preloads resolver configuration in a spawned Next worker", () => {
  const preload = pathToFileURL(path.resolve("scripts", "dns-preload.mjs")).href;
  const env = { ...process.env, MONGODB_DNS_SERVERS: "9.9.9.9", NODE_OPTIONS: `--import "${preload}"` };
  const result = spawnSync(process.execPath, ["-e", "console.log(require('node:dns').promises.getServers().join(','))"], { encoding: "utf8", env });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "9.9.9.9");
});
