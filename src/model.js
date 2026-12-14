const IMAGE_URL = /^(data:image\/|https?:\/\/)/i;

const IMAGE_IN_TEXT = [
  /!\[[^\]]*\]\(\s*<?((?:data:image\/|https?:\/\/)[^\s)>]+)/i,
  /(data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+)/i,
  /^\s*(https?:\/\/\S+)\s*$/i,
];

export function completionsUrl(baseUrl) {
  const url = baseUrl.trim().replace(/\/$/, "");
  return /\/chat\/completions$/i.test(url) ? url : `${url}/chat/completions`;
}

export function modelReady(config) {
  return (
    /^https?:\/\//i.test(config.baseUrl.trim()) &&
    config.apiKey.trim() !== "" &&
    config.model.trim() !== ""
  );
}

function imageInText(text) {
  for (const pattern of IMAGE_IN_TEXT) {
    const match = text.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function imageInPart(part) {
  if (typeof part === "string") return imageInText(part);
  const url = typeof part?.image_url === "string" ? part.image_url : part?.image_url?.url;
  if (typeof url === "string" && IMAGE_URL.test(url)) return url;
  return typeof part?.text === "string" ? imageInText(part.text) : null;
}

export function extractImage(body) {
  const message = body?.choices?.[0]?.message;
  if (!message) return null;
  const parts = typeof message.content === "string" ? [message.content] : Array.isArray(message.content) ? message.content : [];
  const images = Array.isArray(message.images) ? message.images : [];
  for (const part of [...parts, ...images]) {
    const url = imageInPart(part);
    if (url) return url;
  }
  return null;
}

export function assistantText(body) {
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => (typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
}
