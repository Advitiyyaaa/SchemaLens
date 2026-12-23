**SchemaLens is running at [http://127.0.0.1:4173/](http://127.0.0.1:4173/).** I left the preview running without opening a browser window.

### Try your first debugging session

1. Click **/profile/age** in Validation results. It selects `-2`. Change it to `24` and watch the issue count drop.
2. Change `"1042"` to `1042`. The quotes make the original ID a string, while the schema requires an integer.
3. Change `"maya.example.com"` to `"maya@example.com"`. You should now see **Valid**.
4. Load **Order items**. Try fixing `/1/count` yourself. Array indexes start at zero, so look at the second item.

### How it works

The Svelte page sends both documents to a background worker. Ajv checks the response against JSON Schema Draft 7. A source map turns each error path into the exact text selection you clicked. A separate service worker caches the app for offline use. Download edits before refreshing because the editors reset on reload.

### Verification and scope

Eight unit tests and one headless Edge test passed, including offline reload. The type check was clean and the static build passed with warnings. The project is local on branch `feat/schema-lens`. No PR or deployment was created.

This first version covers validation. AI explanations, OpenAPI support, version comparisons and regression test generation remain future work. Manual installation, a demo video and your decision on the unsigned contributor agreement are still pending.

[Project walkthrough](../README.md) · [Validator](../src/lib/validate.ts) · [Desktop screenshot](../screenshots/desktop.png) · [Mobile screenshot](../screenshots/mobile.png)
