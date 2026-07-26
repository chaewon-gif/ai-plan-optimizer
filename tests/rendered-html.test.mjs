import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the optimizer product shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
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
