const IMAGE_URL = /^(data:image\/|https?:\/\/)/i;

const IMAGE_IN_TEXT = [
  /!\[[^\]]*\]\(\s*<?((?:data:image\/|https?:\/\/)[^\s)>]+)/i,
  /(data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+)/i,
  /^\s*(https?:\/\/\S+)\s*$/i,
];

export type ModelConfig = { baseUrl: string; apiKey: string; model: string };

export function completionsUrl(baseUrl: string) {
  const url = baseUrl.trim().replace(/\/$/, "");
  return /\/chat\/completions$/i.test(url) ? url : `${url}/chat/completions`;
}

export function modelReady(config: ModelConfig) {
  return (
    /^https?:\/\//i.test(config.baseUrl.trim()) &&
    config.apiKey.trim() !== "" &&
    config.model.trim() !== ""
  );
}

function imageInText(text: string) {
  for (const pattern of IMAGE_IN_TEXT) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function imageUrlOf(part: object) {
  if (!("image_url" in part)) return null;
  const imageUrl = part.image_url;
  if (typeof imageUrl === "string") return imageUrl;
  if (typeof imageUrl === "object" && imageUrl !== null && "url" in imageUrl && typeof imageUrl.url === "string") {
    return imageUrl.url;
  }
  return null;
}

function imageInPart(part: unknown) {
  if (typeof part === "string") return imageInText(part);
  if (typeof part !== "object" || part === null) return null;
  const url = imageUrlOf(part);
  if (url && IMAGE_URL.test(url)) return url;
  return "text" in part && typeof part.text === "string" ? imageInText(part.text) : null;
}

function messageOf(body: unknown) {
  if (typeof body !== "object" || body === null || !("choices" in body) || !Array.isArray(body.choices)) return null;
  const choice = body.choices[0];
  if (typeof choice !== "object" || choice === null || !("message" in choice)) return null;
  const message = choice.message;
  if (typeof message !== "object" || message === null) return null;
  return message;
}

export function extractImage(body: unknown) {
  const message = messageOf(body);
  if (!message) return null;
  const content = "content" in message ? message.content : undefined;
  const parts = typeof content === "string" ? [content] : Array.isArray(content) ? content : [];
  const images = "images" in message && Array.isArray(message.images) ? message.images : [];
  for (const part of [...parts, ...images]) {
    const url = imageInPart(part);
    if (url) return url;
  }
  return null;
}

export function assistantText(body: unknown) {
  const message = messageOf(body);
  const content = message && "content" in message ? message.content : undefined;
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => (typeof part === "string" ? part : typeof part === "object" && part !== null && "text" in part && typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
}
