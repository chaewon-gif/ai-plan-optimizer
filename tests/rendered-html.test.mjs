import assert from "node:assert/strict";
import test from "node:test";

async function render(environment = {}) {
  const previousEnvironment = Object.fromEntries(
    Object.keys(environment).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, environment);

  try {
    const workerUrl = new URL("../dist/server/index.js", import.meta.url);
    workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
    const { default: worker } = await import(workerUrl.href);

    const response = await worker.fetch(
      new Request("http://localhost/", {
        headers: { accept: "text/html" },
      }),
      {
        ASSETS: {
          fetch: async () => new Response("Not found", { status: 404 }),
        },
        ...environment,
      },
      {
        waitUntil() {},
        passThroughOnException() {},
      },
    );
    const html = await response.text();
    return { response, html };
  } finally {
    for (const [key, value] of Object.entries(previousEnvironment)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test("server-renders the optimizer product shell", async () => {
  const { response, html } = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  assert.match(html, /<html[^>]+lang="ko"/i);
  assert.match(html, /AI Plan Optimizer/);
  assert.match(html, /플랜 비교/);
  assert.match(html, /개인 플랜과 팀 플랜/);
  assert.match(html, /정액제와 API 사용/);
  assert.match(html, /플랜 비교 결과를 읽는 방법/);
  assert.match(html, /다음 비용도 이어서 확인하세요/);
  assert.match(html, /마지막 가격 검증/);
  assert.match(html, /aria-label="시나리오"/);
  assert.match(html, /aria-label="시나리오 저장"/);
  assert.doesNotMatch(html, /adsbygoogle/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/i);
});

test("passes public Supabase runtime configuration to the browser shell", async () => {
  const serviceRoleSentinel = "must-never-reach-the-browser";
  const { response, html } = await render({
    NEXT_PUBLIC_SUPABASE_URL: "https://runtime-project.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "runtime-public-anon-key",
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleSentinel,
  });
  assert.equal(response.status, 200);

  assert.match(html, /runtime-project\.supabase\.co/);
  assert.match(html, /runtime-public-anon-key/);
  assert.doesNotMatch(html, new RegExp(serviceRoleSentinel));
});

test("keeps fallback mode when the public Supabase configuration is incomplete", async () => {
  const incompleteUrl = "https://incomplete-runtime-project.supabase.co";
  const { response, html } = await render({
    NEXT_PUBLIC_SUPABASE_URL: incompleteUrl,
  });
  assert.equal(response.status, 200);
  assert.doesNotMatch(html, new RegExp(incompleteUrl.replaceAll(".", "\\.")));
  assert.match(html, /기본 데이터 모드/);
});
