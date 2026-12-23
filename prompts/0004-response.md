**Phase 2 is running locally.** [Open SchemaLens](http://127.0.0.1:4173/) and click **Explain** beside `/id`. Review the diagnostic, select `qwen2.5:0.5b`, then click **Generate**.

The live model explained that quoted digits are strings and suggested using a whole number without quotes. Try changing `"1042"` to `1042` yourself. Ajv will recheck your edit.

**How it works**  
Ajv identifies the error. SchemaLens sends a short diagnostic to local Ollama only when you click Generate. Field names, actual values and both documents stay out of the request. The model can suggest changes. It cannot edit your JSON or decide whether it passes.

I limited AI explanations to supported rules after the model gave incorrect advice for a bare schema keyword. Validation still works without Ollama. I disabled CUDA for this service after a timeout, and Ollama used Vulkan successfully.

**Verification**  
All 11 unit tests and 4 browser tests passed, including live generation and offline validation. The production build passed with warnings, and the type check was clean. I also checked live answers for email, age, a missing field and string length.

Your private notes and restart helper are outside the repository on F. Nothing was pushed.
