// Decompiled / deobfuscated source of:
// https://github.com/FrogiesArcade/FrogiesArcade-v3-Portable/blob/main/index.js
//
// Original obfuscation used:
// - A self-integrity-checked XOR string decoder (`FG9k`) holding 31 strings (indices 0..30)
// - Control-flow flattening in the middleware (`IcZK` -> 0, `gFWK` -> 65535, `kK1K` -> 1, `E7TK` -> 2)

const express = require("express");
const cookieParser = require("cookie-parser");
const { createProxyMiddleware } = require("http-proxy-middleware");
const path = require("path");

const app = express();
const targetUrl = "https://frogiesarcade.win";
const cookies = [];

app.use(cookieParser());

app.get("/redirect2", (req, res) => {
  res.redirect(302, "/class?domain=roblox");
});

app.get("/redirect10", (req, res) => {
  res.redirect(
    302,
    "/uv/education/hvtrs8%2F-nmw%2Cge%2Frlcy-ulcwbg%2F5054-nmw",
  );
});

const proxy = createProxyMiddleware({
  target: targetUrl,
  changeOrigin: true,
  onProxyReq: (proxyReq) => {
    cookies.forEach((cookie) => {
      proxyReq.setHeader("cookie", `${cookie.name}=${cookie.value}`);
    });
  },
});

app.use((req, res, next) => {
  if (
    req.url !== "/index.html" &&
    req.url !== "/redirect2" &&
    req.url !== "/redirect10"
  ) {
    proxy(req, res, next);
  } else {
    next();
  }
});

const port = 80;
app.listen(port, () => {
  console.log(`Proxy server listening on port ${port}`);
});
