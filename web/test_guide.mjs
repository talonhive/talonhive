// First-swap guide: tests the real show/dismiss rule from app.js (the block between the guide markers), with a
// fake per-viewer store.   node web/test_guide.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const src = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const block = src.slice(src.indexOf("// ---------- first-swap guide"), src.indexOf("// ---------- end first-swap guide rule"));
assert.ok(block.includes("function guideShouldShow"), "guide rule block not found in app.js");

function load(storage) {
  const store = {   // same shape as app.js's store, over a fake or throwing localStorage
    get(k) { try { return storage.getItem("ns:" + k) || ""; } catch { return ""; } },
    set(k, v) { try { storage.setItem("ns:" + k, v); } catch { /* private mode */ } },
  };
  return new Function("store", `${block}; return { guideShouldShow, guideDismiss, GUIDE_KEY };`)(store);
}
const mem = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
let n = 0; const ok = (name, fn) => { fn(); n++; console.log(`PASS  ${name}`); };

ok("shows on a first visit", () => { assert.equal(load(mem()).guideShouldShow(), true); });
ok("hidden after dismiss, and after a reload", () => {
  const s = mem(); load(s).guideDismiss();
  assert.equal(load(s).guideShouldShow(), false);           // a fresh load = a reload with the same storage
  assert.equal(s.m.get("ns:guideDismissed"), "1");
});
ok("shows again once storage is cleared", () => { const s = mem(); load(s).guideDismiss(); s.m.clear(); assert.equal(load(s).guideShouldShow(), true); });
ok("private mode: shows, and dismiss doesn't throw", () => {
  const bad = { getItem() { throw new Error("private"); }, setItem() { throw new Error("private"); } };
  const g = load(bad); assert.equal(g.guideShouldShow(), true); assert.doesNotThrow(() => g.guideDismiss());
});
ok("Offer filled screen has a 'See where the coins went' button wired to viewProof", () => {
  assert.ok(src.includes('<button type="button" class="btn ghost block" style="margin-top:8px" id="done-proof">See where the coins went</button>'), "button markup not found in app.js");
  assert.ok(src.includes('$("#done-proof", box).addEventListener("click", () => push(viewProof(lotHex)));'), "push(viewProof(lotHex)) wiring not found in app.js");
});
ok("Sheet Back arrow hides on the first screen via CSS", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.ok(html.includes(".icon-btn[hidden] { display: none; }"), "hidden-state CSS rule not found in index.html");
});
ok("test network: no screen tells people to pay from the Acki Nacki Wallet app", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.ok(!/from your Acki Nacki Wallet/.test(html), "index.html must keep the safe test-network wording");
  assert.ok(html.includes('id="guide-pay"') && html.includes("Never from the Acki Nacki Wallet app"), "guide warning not found");
  for (const line of src.split("\n").filter((l) => /from your Acki Nacki Wallet/.test(l))) assert.ok(/TEST/.test(line), "wallet-app wording must depend on TEST: " + line.trim().slice(0, 80));
});
ok("offer screen: payment tracker, and its countdown updates", () => {
  assert.ok(src.includes('class="track"') && src.includes(' id="track-wait"'), "tracker markup not found");
  assert.ok(src.includes('$("#track-wait", box).textContent = timeLeft(l.deadline);'), "the countdown must update #track-wait");
});
ok("offer screen: 'Offer filled' only appears when the blockchain says filled, never for a cancelled offer", () => {
  assert.ok(src.includes('if (l.outcome === "filled" && watchedOpen) {'));
  assert.ok(!src.includes('(l.status === "settled" || l.status === "closed") && watchedOpen'));
});
ok("offer screen: pay and get cards, with one amount that a falling price can update", () => {
  assert.ok(src.includes('class="swapcards"')); assert.equal(src.split('id="take-pay"').length - 1, 1);
});
console.log(`\nall ${n} passed`);
