# SchemaLens development prompts

These edited briefs summarize the six phases of the prototype. They describe the intended work and are separate from the chronological AI interaction record required for an incubator submission.

## 1. Validate JSON responses locally

Build a browser-based editor that checks a JSON response against a JSON Schema. Link each validation error to the relevant value. When a required field is missing, select its parent object so the developer can insert the field.

## 2. Explain validation errors with Ollama

Let developers request a local explanation for an individual error. Preview the diagnostic before generation. Keep request data, field paths and schema fragments out of the model input. Validation must remain available when Ollama is offline.

## 3. Select a response from an OpenAPI document

Import a local JSON or YAML specification. Let the developer choose an operation, status code and media type. Apply the resulting response schema while retaining the response already in the editor.

## 4. Generate regression tests

Convert validation failures into runnable Vitest or Jest checks. Support a separate response fixture so developers can reuse the tests as their API evolves. Keep exports local and make the commands for running them easy to find.

## 5. Review changes between API versions

Place earlier and proposed schemas side by side. Highlight changes that may break existing clients and distinguish them from differences between individual response samples. Keep editor focus, model selection and validation controls consistent across light and dark themes.

## 6. Prepare the mentor walkthrough

Build a static PWA for GitHub Pages. Document installation and local development. Demonstrate how to correct a response, generate regression tests, review a contract change and validate a sample offline. Clearly identify automated installation checks in the recording.
