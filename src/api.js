// Request shapes recovered from the logged-in site. These functions describe
// the calls. They do not send them.

const API = {
  session: "/api/auth/session",
  requestCode: "/api/auth/code",
  verify: "/api/auth/verify",
  logout: "/api/auth/logout",
  aiOptimize: "/api/ai-optimize/",
  alipay: "/api/payments/alipay/",
  feedback: "/api/feedback",
};

function sessionRequest() {
  return { url: API.session, method: "GET", credentials: "same-origin" };
}

function requestCode(email) {
  return {
    url: API.requestCode,
    method: "POST",
    credentials: "same-origin",
    body: { email },
  };
}

function verifyCode(email, code) {
  return {
    url: API.verify,
    method: "POST",
    credentials: "same-origin",
    body: { email, code },
  };
}

function logoutRequest() {
  return { url: API.logout, method: "POST", credentials: "same-origin", body: {} };
}

function aiQuotaRequest() {
  return { url: API.aiOptimize, method: "GET", cache: "no-store" };
}

function aiOptimizeRequest(imageBase64, prompt) {
  return {
    url: API.aiOptimize,
    method: "POST",
    body: {
      imageBase64,
      prompt:
        prompt ||
        "图片修改为：chibi画风，背景白底。pixel art style, 16-bit, retro game aesthetic, sharp focus, high contrast, clean lines, detailed pixel art, masterpiece, best quality",
    },
  };
}

function feedbackRequest(message, image) {
  return {
    url: API.feedback,
    method: "POST",
    credentials: "same-origin",
    fields: image ? { message, image } : { message },
  };
}

module.exports = {
  API,
  sessionRequest,
  requestCode,
  verifyCode,
  logoutRequest,
  aiQuotaRequest,
  aiOptimizeRequest,
  feedbackRequest,
};
