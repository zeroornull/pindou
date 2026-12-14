import assert from "node:assert/strict";
import { assistantText, completionsUrl, extractImage, modelReady } from "./model.js";

function reply(content: unknown, extra: Record<string, unknown> = {}) {
  return { choices: [{ message: { role: "assistant", content, ...extra } }] };
}

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

assert.equal(completionsUrl("https://api.openai.com/v1"), "https://api.openai.com/v1/chat/completions");
assert.equal(completionsUrl("  https://api.openai.com/v1/  "), "https://api.openai.com/v1/chat/completions");
assert.equal(completionsUrl("https://example.com/v1/chat/completions"), "https://example.com/v1/chat/completions");
assert.equal(completionsUrl("https://example.com/v1/Chat/Completions/"), "https://example.com/v1/Chat/Completions");

const ready = { baseUrl: "https://api.openai.com/v1", apiKey: "sk-test", model: "gpt-image" };
assert.equal(modelReady(ready), true);
assert.equal(modelReady({ ...ready, apiKey: "" }), false);
assert.equal(modelReady({ ...ready, apiKey: "   " }), false);
assert.equal(modelReady({ ...ready, model: "" }), false);
assert.equal(modelReady({ ...ready, baseUrl: "" }), false);
assert.equal(modelReady({ ...ready, baseUrl: "api.openai.com/v1" }), false);
assert.equal(modelReady({ ...ready, baseUrl: "http://localhost:8080/v1" }), true);

assert.equal(extractImage(reply(PNG)), PNG);
assert.equal(extractImage(reply(`Here is the result:\n${PNG}`)), PNG);
assert.equal(extractImage(reply("https://cdn.example.com/out/1.png?sig=abc")), "https://cdn.example.com/out/1.png?sig=abc");
assert.equal(extractImage(reply("Done.\n\n![result](https://cdn.example.com/out.png)")), "https://cdn.example.com/out.png");
assert.equal(extractImage(reply(`![result](${PNG})`)), PNG);
assert.equal(
  extractImage(reply([{ type: "text", text: "ok" }, { type: "image_url", image_url: { url: PNG } }])),
  PNG,
);
assert.equal(
  extractImage(reply([{ type: "image_url", image_url: "https://cdn.example.com/a.webp" }])),
  "https://cdn.example.com/a.webp",
);
assert.equal(extractImage(reply([{ type: "text", text: PNG }])), PNG);
assert.equal(
  extractImage(reply("", { images: [{ type: "image_url", image_url: { url: PNG } }] })),
  PNG,
);

const textOnly = reply("I can't edit images, but here is a description: a white cat.");
assert.equal(extractImage(textOnly), null);
assert.equal(assistantText(textOnly), "I can't edit images, but here is a description: a white cat.");
assert.equal(extractImage(reply("See https://example.com/docs for details.")), null);
assert.equal(extractImage(reply([{ type: "text", text: "no picture here" }])), null);
assert.equal(assistantText(reply([{ type: "text", text: "no picture " }, { type: "text", text: "here" }])), "no picture here");
assert.equal(extractImage({ error: { message: "bad key" } }), null);
assert.equal(assistantText({ error: { message: "bad key" } }), "");

console.log("model tests passed");
