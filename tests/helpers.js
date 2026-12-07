// Utilitaires partagés par les tests d'intégration (serveur lancé sur une base temporaire).
const { spawn } = require("node:child_process");
const { createServer } = require("node:net");
const { mkdtemp, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const Database = require("better-sqlite3");

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) =>
    server.listen(0, "127.0.0.1", resolve).once("error", reject),
  );
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function startServer() {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "campusflow-feat-"));
  const dbPath = path.join(tempDir, "test.db");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: path.resolve(__dirname, ".."),
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      JWT_SECRET: "test-secret-campusflow-32-characters-minimum",
      DEMO_MODE: "1",
      SUPERADMIN_PASSWORD: "Super@2026-test",
      OPENAI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (c) => (output += c));
  child.stderr.on("data", (c) => (output += c));
  const deadline = Date.now() + 8000;
  for (;;) {
    if (child.exitCode !== null)
      throw new Error("Serveur arrêté : " + output);
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) break;
    } catch {}
    if (Date.now() > deadline) throw new Error("Démarrage trop long");
    await new Promise((r) => setTimeout(r, 100));
  }
  const api = async (token, route, method = "GET", body) => {
    const response = await fetch(baseUrl + route, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json().catch(() => ({})) };
  };
  const login = async (email, password = "Demo@2026") => {
    const r = await api(null, "/api/login", "POST", { email, password });
    if (r.status !== 200)
      throw new Error(`Connexion ${email} : ${r.status} ${JSON.stringify(r.body)}`);
    return r.body.token;
  };
  // Premier accès avec un mot de passe temporaire : il faut le remplacer avant toute action.
  const firstLogin = async (cred, newPassword = "NouveauPass2026") => {
    const tmp = await login(cred.email, cred.temp_password);
    const r = await api(tmp, "/api/change-password", "POST", {
      current_password: cred.temp_password,
      new_password: newPassword,
    });
    if (r.status !== 200) throw new Error("Changement refusé " + JSON.stringify(r.body));
    return login(cred.email, newPassword);
  };
  const stop = async () => {
    child.kill("SIGTERM");
    await Promise.race([
      new Promise((r) => child.once("exit", r)),
      new Promise((r) => setTimeout(r, 5000)),
    ]);
    if (child.exitCode === null) child.kill("SIGKILL");
    await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  const readDb = () => new Database(dbPath, { readonly: true });
  return { baseUrl, api, login, firstLogin, stop, readDb, getOutput: () => output };
}

module.exports = { startServer };
