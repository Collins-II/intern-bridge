import test from "node:test";
import assert from "node:assert/strict";
import { matchesOpportunityFilters } from "../lib/opportunity-filters.ts";

test("location and structured categories filter together without guessing missing values", () => {
  const item = { location: "Lusaka, Zambia", compensation: "paid", experience: "entry" };
  assert.equal(matchesOpportunityFilters(item, { location: "LUSAKA", compensation: "paid", experience: "entry" }), true);
  assert.equal(matchesOpportunityFilters(item, { location: "Lusaka", compensation: "unpaid" }), false);
  assert.equal(matchesOpportunityFilters({ location: null }, { location: "Lusaka" }), false);
  assert.equal(matchesOpportunityFilters({ location: null }, { compensation: "paid" }), false);
  assert.equal(matchesOpportunityFilters({ location: null }, {}), true);
});
