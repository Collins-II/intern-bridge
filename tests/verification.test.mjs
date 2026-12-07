import test from "node:test";
import assert from "node:assert/strict";
import { tpinNumber } from "../lib/verification.ts";

function form(tpin) {
  const f = new FormData();
  if (tpin !== undefined) f.set("tpin", tpin);
  return f;
}

test("accepts a 10-digit TPIN, ignoring spaces and hyphens", () => {
  assert.equal(tpinNumber(form("1002345678")), "1002345678");
  assert.equal(tpinNumber(form(" 1002-3456 78 ")), "1002345678");
});

test("rejects missing, malformed and non-text TPINs", () => {
  for (const v of [undefined, "", "12345", "10023456789", "10023456AB", new File(["x"], "p.txt")]) {
    assert.equal(tpinNumber(form(v)), null);
  }
});
