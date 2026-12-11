import test from "node:test";
import assert from "node:assert/strict";
import { confirmDialog } from "../src/viewer/confirm-dialog.js";

function dialog() {
  const parts = new Map();
  const part = (selector) => {
    if (!parts.has(selector)) parts.set(selector, {});
    return parts.get(selector);
  };
  return {
    shown: 0,
    querySelector: part,
    part,
    addEventListener() {},
    showModal() {
      this.shown++;
    },
  };
}

test("the confirmation shows the question and answers true only for the action button", async () => {
  const d = dialog();
  const asked = confirmDialog(d, {
    message: "4段落が翻訳できていません。このまま保存しますか？",
    detail: "補足",
    action: "このまま保存",
  });
  assert.equal(d.shown, 1);
  assert.equal(
    d.part(".confirm-message").textContent,
    "4段落が翻訳できていません。このまま保存しますか？"
  );
  assert.equal(d.part(".confirm-detail").textContent, "補足");
  assert.equal(d.part('button[value="ok"]').textContent, "このまま保存");
  d.part("form").onsubmit({ submitter: { value: "ok" } });
  d.onclose(); // The close that follows the submit does not change the answer.
  assert.equal(await asked, true);
});

test("cancel, Esc and closing the confirmation all answer false", async () => {
  for (const act of [
    (d) => d.part("form").onsubmit({ submitter: { value: "cancel" } }),
    (d) => d.oncancel(),
    (d) => d.onclose(),
  ]) {
    const d = dialog();
    const asked = confirmDialog(d, { message: "?", action: "OK" });
    act(d);
    assert.equal(await asked, false);
  }
});
