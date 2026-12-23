# SchemaLens

Check a JSON API response against a JSON Schema or OpenAPI response schema in your browser. Click an issue to select the value that failed. This is an independent prototype for the AOSSIE PWA incubator.

## Features

- Edit, import, format, copy and download each JSON document independently.
- Inspect type, required field, range and format errors. Missing fields point to their parent object.
- Work offline after the production site finishes caching. Only the color preference persists. Download edits before reloading.

## Tech stack

SvelteKit and TypeScript with a static build. CodeMirror handles editing. Ajv and ajv-formats validate in a Web Worker. The validator has no backend or API keys. Optional explanations use a local Ollama service.

## Mentor walkthrough

Release preview for [GitHub Pages](https://advitiyyaaa.github.io/SchemaLens/) · [Narrated walkthrough](https://advitiyyaaa.github.io/SchemaLens/SchemaLens.mp4) · [Development briefs](PROMPTS.md)

The links target the planned deployment. For local review, follow the [setup instructions](#getting-started).

1. Click `/profile/age` in the results and type `24`. The issue count drops from three to two.
2. Open **Generate tests** and switch from Vitest to Jest. The remaining mismatches become reproducible checks. Review fixtures for sensitive data before saving.
3. Choose **Compare** and filter by **Breaking**. The bundled example changes an ID's type and removes a required name. These are review signals, not a formal compatibility proof.
4. Return to **Validator**. Once the service worker is active, disconnect, reload and load **Valid user**. The result should read **Valid**. Reconnect when finished.

The 86-second walkthrough uses synthetic data and synthesized narration. At 0:55, an automated Edge test installs the PWA in a temporary profile and verifies registration. The test then blocks network access and reloads the app. Native confirmation and a separate standalone launch are outside this recording.

## Install and deploy

In a regular Edge or Chrome window, visit the live HTTPS site and use the install icon in the address bar. Confirm **Install** and launch SchemaLens from your apps. In Safari on iOS, choose **Share** then **Add to Home Screen**. Installation availability depends on browser and device. For offline use, let the first online load finish. Clearing site data removes cached files. The network indicator reflects the browser's connectivity signal.

For a GitHub Pages project site, build with the exact case-sensitive repository path. From the project directory in PowerShell run

```powershell
npm ci
$env:BASE_PATH = '/SchemaLens'
npm run build
Remove-Item Env:BASE_PATH
```

Publish the contents of `build/` with a `.nojekyll` file at the root of a separate Pages branch. This keeps SvelteKit's `_app` assets available. The demo MP4 is hosted alongside the site separately from the app cache. Keep generated builds and recordings out of the incubator source tree. For a root-domain build, leave BASE_PATH unset.

The hosted app has no inference backend. Browser permissions and Ollama's origin checks can block access to the local service. Use the localhost preview for AI testing. Do not expose Ollama publicly or enable wildcard origins.

## Project status

Independent prototype for mentor feedback. Before an incubator submission, verify standalone launch on a regular device, reconcile the chronological prompt record and personally review the contributor agreement.

## Repository links

[AOSSIE incubator](https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps) · [Contribution guide](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md) · [Credits](CREDITS.md)

## Architecture diagram

```text
Response + schema -> Svelte page -> Web Worker -> Ajv errors
                          ^                       |
                          |                       v
                     Editor selection <- JSON pointers and offsets
```

The service worker caches application files for offline use. The separate validation worker gets a fresh copy of both texts after a 350 ms pause. It has a five-second timeout. Validation uses ordinary JavaScript numbers. Avoid formatting data with integers beyond the safe range or duplicate keys.

## User flow

1. Start with **User profile**. Select `/profile/age` and replace `-2` with `24`.
2. Change `"1042"` to `1042` and `"maya.example.com"` to `"maya@example.com"`. Check for **Valid**.
3. Load **Order items**. The pointer `/1/count` means the second item lacks a count. Add `"count": 1` to it.
4. Try your own schema and response. Use Ctrl+Enter or Cmd+Enter to validate immediately.

Use trusted local schemas. Remote references are not fetched. Unknown keywords may be ignored. Async schemas are unsupported.

## Compare versions

Open **Compare**. Put the older version in **Previous** and the proposed one in **Current**. Paste JSON, upload it, or use **Use validator** to copy the corresponding document from the validator. The two modes retain separate buffers until reload.

- **Schemas** checks for changes affecting API response consumers. For OpenAPI files, use the OpenAPI button on each side to select the same operation, status and representation. It compares the selected bodies only.
- **Responses** compares observed samples, including values and arrays by index. Sample differences cannot establish a contract change.
- **Breaking** flags likely incompatibilities such as losing a required property or allowing a new type. **Review** includes newly required response properties and changes to other constraints. **Info** includes additions to open objects. Choose **Swap** to reverse the direction.

The checks are heuristics. Descriptions and examples are ignored. Complex composition, custom vocabularies and indirect references can require manual review. Results are capped at 1,000 differences. The comparison runs in the browser without AI or endpoint calls.

![Comparing response contracts](screenshots/compare.png)

## Import an OpenAPI response

Choose **Import OpenAPI** and load a local OpenAPI 3.0.x or 3.1.x file (JSON or YAML, up to 5 MiB). **Try sample** opens [the bundled example](static/sample-api.yaml). Select the HTTP method and path, status code and JSON media type. **Apply schema** replaces the schema editor and preserves the response. **Change** reopens the selectors.

Try `GET /users/{id}` with 200, then 404. The second contract requires a `message` property. The app never calls the endpoint. Menus support arrows, typing, Home, End, Enter and Escape.

This is a response body extractor. Only JSON and +json entries with a schema are listed. Local JSON Pointer references are bundled with the selected schema. External references, YAML aliases, dynamic references, scoped IDs and custom dialects are unsupported. OpenAPI 3.0 uses the Draft 7 validator with nullable support and converted exclusive bounds. OpenAPI 3.1 uses Ajv 2020-12. OpenAPI-specific annotations and request/response visibility rules are not enforced.

![Choosing an endpoint](screenshots/openapi.png)

## Export regression tests

After validation, click **Generate tests** in the results header. Choose Vitest or Jest and copy or download the JavaScript file. Run the install and test commands in its header in a separate Node project. The app generates source locally without calling Ollama or executing the tests.

The suite checks the complete schema and each distinct failing JSON Pointer and rule. The initial profile produces four failing tests. Correct the fixture and rerun the same tests. Valid responses produce a single contract check. Resolve JSON syntax and schema compilation errors before exporting.

The default file embeds both documents. For automation, check **Separate response.json** and save both files together. Replace the fixture with fresh API output on each run. No live requests are made. Use trusted schemas and review the schema, paths and fixture for sensitive data before sharing.

![Vitest and Jest export dialog](screenshots/regression.png)

## Optional AI explanations

Start [Ollama](https://docs.ollama.com/) on the same computer with a local instruction model. Set `OLLAMA_NO_CLOUD=1` before starting the service for local-only use. Pull a model such as `ollama pull qwen2.5:0.5b` once while online. Model downloads require disk space and are managed separately from the app.

1. Click **Explain** on a validation issue. SchemaLens lists models using `GET http://127.0.0.1:11434/api/tags`.
2. Check the diagnostic and model. A single local model appears beside the Ollama heading. With multiple models, choose one from the menu. **Generate** sends that diagnostic, fixed teaching instructions and generation settings to the same server's `/api/generate` endpoint. The app omits document text, field paths and literal values. Basic type and format information can be included.
3. Check the answer against the schema. The model may be wrong. Only your edits change the documents. **Cancel** stops waiting. Editing or closing the panel discards the answer.

Use a trusted local Ollama installation. Validation still works without Ollama. If no models appear, check that the service is running and the browser allows loopback access. Avoid allowing arbitrary origins. AI hints cover single types, selected formats, required fields, inclusive numeric bounds and string lengths. Other rules and parse errors still appear in validation results without an AI action.

![Local explanation using Ollama](screenshots/ollama.png)

## Getting started

Use Node.js 22 LTS and npm. From this project's folder in a checkout containing SchemaLens, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. No environment file is required. For a production preview, run

```sh
npm run build
npm run preview
```

To try offline mode, open the preview, wait for the service worker to activate, set the browser network to offline and reload. Try a different example. Return to online mode afterwards.

### Tests

Run `npm test` for unit tests and `npm run check` for Svelte and TypeScript diagnostics. For the browser test, build first and start the preview with `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort`. In a second PowerShell terminal in this folder with Edge installed, run

```powershell
$env:BROWSER_CHANNEL = 'msedge'
npx playwright test tests/demo.spec.ts tests/ollama.spec.ts tests/openapi.spec.ts tests/regression.spec.ts tests/compare.spec.ts
```

Set `LIVE_OLLAMA=1` to include the optional live generation test with a running local model. Set `CAPTURE=1` to regenerate screenshots. Without BROWSER_CHANNEL the test expects a Playwright Chromium installation.

## App screenshots

![Desktop validation with three issues](screenshots/desktop.png)

![Dark theme](screenshots/dark.png)

<img src="screenshots/mobile.png" width="320" alt="Stacked mobile editors and validation results">

## Contributing

Use synthetic examples and keep project changes in this directory. OpenAI Codex assisted with implementation, tests, documentation and the walkthrough. The [development briefs](PROMPTS.md) summarize the requests. The separate incubator submission requires the complete chronological interaction record.

## Maintainers

Prototype author and contact: [Advitiyyaaa](https://github.com/Advitiyyaaa).

## License

Copyright AOSSIE. GPL v3. Third-party notices are in [Credits](CREDITS.md).

## Thanks to all contributors

Thanks to the maintainers of the libraries and fonts listed in the credits.
