import test from "node:test";
import assert from "node:assert/strict";
import { isDevLoginEnabled, isLocalhostUrl } from "../src/lib/dev-login.ts";

test("isLocalhostUrl accepts localhost and 127.0.0.1 only", () => {
  assert.equal(isLocalhostUrl("http://localhost:8080"), true);
  assert.equal(isLocalhostUrl("http://127.0.0.1:8080"), true);
  assert.equal(isLocalhostUrl("https://localhost"), true);
  assert.equal(isLocalhostUrl("https://lab1.hungtran.dev"), false);
  assert.equal(isLocalhostUrl("http://localhost.evil.com"), false);
  assert.equal(isLocalhostUrl("http://notlocalhost:8080"), false);
  assert.equal(isLocalhostUrl("not-a-url"), false);
  assert.equal(isLocalhostUrl(undefined), false);
});

test("dev login is disabled when flag is off or unset", () => {
  const warnings = [];
  assert.equal(isDevLoginEnabled({ AUTH_URL: "http://localhost:8080" }, (m) => warnings.push(m)), false);
  assert.equal(
    isDevLoginEnabled({ AUTH_DEV_LOGIN: "false", AUTH_URL: "http://localhost:8080" }, (m) => warnings.push(m)),
    false,
  );
  assert.equal(warnings.length, 0);
});

test("dev login is enabled when flag is true and AUTH_URL is localhost or 127.0.0.1", () => {
  const warnings = [];
  assert.equal(
    isDevLoginEnabled({ AUTH_DEV_LOGIN: "true", AUTH_URL: "http://localhost:8080" }, (m) => warnings.push(m)),
    true,
  );
  assert.equal(
    isDevLoginEnabled({ AUTH_DEV_LOGIN: "true", AUTH_URL: "http://127.0.0.1:3000" }, (m) => warnings.push(m)),
    true,
  );
  assert.equal(warnings.length, 0);
});

test("dev login is disabled with warning when flag is true on non-localhost or unset AUTH_URL", () => {
  const warnings = [];
  assert.equal(
    isDevLoginEnabled({ AUTH_DEV_LOGIN: "true", AUTH_URL: "https://lab1.hungtran.dev" }, (m) => warnings.push(m)),
    false,
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /AUTH_DEV_LOGIN=true/);
  assert.match(warnings[0], /lab1.hungtran.dev/);

  const warnings2 = [];
  assert.equal(isDevLoginEnabled({ AUTH_DEV_LOGIN: "true" }, (m) => warnings2.push(m)), false);
  assert.equal(warnings2.length, 1);
  assert.match(warnings2[0], /unset/);
});
