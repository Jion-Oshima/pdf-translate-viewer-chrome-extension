// 確認のダイアログ。実行のボタンが押されたらtrue、キャンセル・Esc・外側のクリックはfalseを返す。
// dialog: <form method="dialog"> の中に .confirm-message、.confirm-detail、
// value="cancel" と value="ok" のボタンを持つ <dialog>
import { dismissOnOutsideClick } from "./dialog.js";

export function confirmDialog(dialog, { message, detail = "", action }) {
  const $ = (selector) => dialog.querySelector(selector);
  $(".confirm-message").textContent = message;
  $(".confirm-detail").textContent = detail;
  $('button[value="ok"]').textContent = action;
  dismissOnOutsideClick(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    let decided = false;
    const decide = (value) => {
      if (decided) return;
      decided = true;
      resolve(value);
    };
    dialog.oncancel = () => decide(false); // Esc
    dialog.onclose = () => decide(false); // 外側のクリックもキャンセル扱い
    // closeイベントは描画のタイミングまで遅れることがあるので、ボタンのsubmitで判定する
    $("form").onsubmit = (event) => decide(event.submitter?.value === "ok");
  });
}
