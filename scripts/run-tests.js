import { createServer } from "vite";

const files = ["/src/pattern.test.ts", "/src/model.test.ts"];
const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true },
});

try {
  for (const file of files) await server.ssrLoadModule(file);
} finally {
  await server.close();
}
