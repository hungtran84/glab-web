import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("next.config.ts enables standalone output", () => {
  const config = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
  assert.match(config, /output:\s*"standalone"/);
});

test("healthz route exports GET handler", () => {
  const route = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/healthz/route.ts"),
    "utf8"
  );
  assert.match(route, /export async function GET/);
  assert.match(route, /glab-web/);
});
