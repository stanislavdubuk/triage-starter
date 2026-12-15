import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { server } from "./app.mjs";

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
});

after(() => server.close());

async function post(body, expectedStatus) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  assert.equal(response.status, expectedStatus, body);
  return response.json();
}

test("Некорректный ввод возвращает 400", async () => {
  const bodies = ["", "{", "null", "{}", ...["", " \n ", null, 3, false, [], {}].map(text => JSON.stringify({ text }))];
  for (const body of bodies) {
    assert.deepEqual(await post(body, 400), { status: "invalid_input" }, body);
  }
});

for (const [text, topic] of [["Доставка", "delivery"], ["Цена", "pricing"], ["Вопрос", "other"]]) {
  test(`Готовый черновик для темы ${topic}`, async () => {
    assert.deepEqual(await post(JSON.stringify({ text }), 200), {
      status: "ready",
      topic,
      draft: "Спасибо за обращение. Уточним детали заявки.",
    });
  });
}

for (const text of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
  test(`Ручной разбор без темы и черновика при ${text}`, async () => {
    const start = performance.now();
    const result = await post(JSON.stringify({ text }), 200);
    const elapsed = performance.now() - start;
    assert.deepEqual(result, { status: "manual_review", topic: null, draft: null });
    if (text === "[timeout]") {
      // Учитываем задержки HTTP и планировщика. Имитатор без отмены ждёт 1200 мс.
      assert.ok(elapsed >= 250 && elapsed < 1000, `Ожидание заняло ${elapsed} мс`);
    }
  });
}
