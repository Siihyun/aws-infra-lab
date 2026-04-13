const express = require("express");
const app = express();

// Envoy ext_authz sends the original request's method/path/headers as-is.
// This handler checks the Authorization header and either allows or denies.
app.use((req, res) => {
  const authHeader = req.headers["authorization"];

  // 1. Check if authorization header exists
  if (!authHeader) {
    console.log(`[DENIED] ${req.method} ${req.path} - No authorization header`);
    return res.status(403).json({ error: "Forbidden: missing authorization header" });
  }

  // 2. Extract Bearer token
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    console.log(`[DENIED] ${req.method} ${req.path} - Invalid authorization format`);
    return res.status(403).json({ error: "Forbidden: invalid authorization format" });
  }

  const token = parts[1];

  // 3. Map token to userId (token value is used directly as userId)
  const userId = token;

  // 4. Allow: set x-user-id header and respond 200
  console.log(`[ALLOWED] ${req.method} ${req.path} - userId: ${userId}`);
  res.set("x-user-id", userId);
  return res.status(200).json({ status: "ok" });
});

app.listen(3001, () => {
  console.log("envoy-auth listening on :3001");
});
