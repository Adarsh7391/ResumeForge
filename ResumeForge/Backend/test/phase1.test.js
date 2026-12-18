const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { rateLimit } = require("../src/middlewares/rateLimit.middleware");
const { validateBody } = require("../src/middlewares/validate.middleware");
const { validateMongoId } = require("../src/middlewares/mongoId.middleware");
const { z } = require("zod");

process.env.JWT_SECRET = "phase-one-test-secret-with-at-least-32-characters";
process.env.PUPPETEER_NO_SANDBOX = "true";

const User = require("../src/models/user.model");
const Blacklist = require("../src/models/blacklist.model");
const Reports = require("../src/models/interviewReport.model");
const Resumes = require("../src/models/Resume.model");
const aiService = require("../src/services/ai.service");

const originals = {
  userFindOne: User.findOne, userFindById: User.findById, userCreate: User.create,
  blacklistExists: Blacklist.exists, blacklistCreate: Blacklist.create,
  reportCreate: Reports.create, reportFind: Reports.find, reportFindOne: Reports.findOne,
  resumeFindOne: Resumes.findOne, resumeCreate: Resumes.create, generateInterviewReport: aiService.generateInterviewReport,
  generateResumePdf: aiService.generateResumePdf,
};

const users = new Map();
const blacklistedTokens = new Set();
const reports = new Map();
const userId = "65a000000000000000000001";
const secondUserId = "65a000000000000000000002";
const reportId = "65b000000000000000000001";
let app;
let server;
let baseUrl;
let sentResetUrl;
let lastGeneratedInput;

const passwordHashHook = User.schema.s.hooks._pres.get("save").map((hook) => hook.fn).find((fn) => fn.toString().includes("bcrypt.hash"));

function modelQuery(result) {
  return {
    select(selection) { return selection === "_id" ? this : Promise.resolve(result); },
    lean() { return Promise.resolve(result ? { _id: result._id } : null); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
}

function makeUser(input, id) {
  const user = new User({ _id: id, ...input });
  user.save = async function () { await passwordHashHook.call(this); return this; };
  return user;
}

function createReport(input) {
  const report = { _id: reportId, createdAt: new Date(), ...input };
  reports.set(reportId, report);
  return Promise.resolve(report);
}

function http(url, options = {}) {
  return fetch(`${baseUrl}${url}`, options);
}

function createTextPdf(text) {
  const content = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, "\\$&")}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "binary"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, "binary");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "binary");
}

function cookieFrom(response) {
  const raw = response.headers.get("set-cookie");
  assert.ok(raw, "auth response should set the HTTP-only cookie");
  return raw.split(";")[0];
}

before(async () => {
  User.findOne = (filter) => {
    const found = filter.email
      ? [...users.values()].find((user) => user.email === filter.email)
      : [...users.values()].find((user) => user.resetPasswordToken === filter.resetPasswordToken && user.resetPasswordExpires > new Date());
    return modelQuery(found || null);
  };
  User.findById = async (id) => users.get(String(id)) || null;
  User.create = async (input) => {
    if ([...users.values()].some((user) => user.email === input.email)) {
      const error = new Error("duplicate email"); error.code = 11000; throw error;
    }
    const id = users.size === 0 ? userId : secondUserId;
    const user = makeUser(input, id);
    await passwordHashHook.call(user);
    users.set(id, user);
    return user;
  };
  Blacklist.exists = async ({ token }) => blacklistedTokens.has(token);
  Blacklist.create = async ({ token }) => { blacklistedTokens.add(token); };
  Reports.create = createReport;
  Reports.find = (filter) => ({
    sort() { return this; },
    select() { return Promise.resolve([...reports.values()].filter((report) => String(report.user) === String(filter.user))); },
  });
  Reports.findOne = async (filter) => {
    const report = reports.get(String(filter._id));
    return report && String(report.user) === String(filter.user) ? report : null;
  };
  Resumes.findOne = async (filter) => filter.userId === userId ? { _id: filter._id } : null;
  Resumes.create = async (input) => ({ _id: "65c000000000000000000001", ...input });
  aiService.generateInterviewReport = async (input) => { lastGeneratedInput = input; return ({
    matchScore: 75, technicalQuestions: [], behavioralQuestions: [], skillGaps: [],
    preparationPlan: [], title: "Test Engineer",
  }); };
  aiService.generateResumePdf = async () => Uint8Array.from(Buffer.from("%PDF-test"));

  app = require("../src/app");
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  Object.assign(User, { findOne: originals.userFindOne, findById: originals.userFindById, create: originals.userCreate });
  Object.assign(Blacklist, { exists: originals.blacklistExists, create: originals.blacklistCreate });
  Object.assign(Reports, { create: originals.reportCreate, find: originals.reportFind, findOne: originals.reportFindOne });
  Object.assign(Resumes, { findOne: originals.resumeFindOne, create: originals.resumeCreate });
  Object.assign(aiService, { generateInterviewReport: originals.generateInterviewReport, generateResumePdf: originals.generateResumePdf });
});

test("auth workflow: validation, registration, duplicate email, login, protected access, logout", async () => {
  const invalid = await http("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "bad", password: "x" }) });
  assert.equal(invalid.status, 400);

  const register = await http("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "Candidate", email: "Candidate@example.com", password: "secure-pass-123", confirmPassword: "secure-pass-123" }) });
  assert.equal(register.status, 201);
  const cookie = cookieFrom(register);
  assert.equal(jwt.verify(cookie.slice("token=".length), process.env.JWT_SECRET).id, userId);
  assert.equal((await register.clone().json()).user.password, undefined);
  const created = users.get(userId);
  assert.notEqual(created.password, "secure-pass-123");
  assert.equal(await bcrypt.compare("secure-pass-123", created.password), true);
  assert.equal((await register.json()).user.email, "candidate@example.com");

  const duplicate = await http("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Candidate", email: "candidate@example.com", password: "secure-pass-123" }) });
  assert.equal(duplicate.status, 400);

  const wrongLogin = await http("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "candidate@example.com", password: "wrong-pass" }) });
  assert.equal(wrongLogin.status, 400);
  const login = await http("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "candidate@example.com", password: "secure-pass-123" }) });
  assert.equal(login.status, 200);
  const loginCookie = cookieFrom(login);
  const token = loginCookie.slice("token=".length);
  assert.notEqual(token, cookie.slice("token=".length), "a fresh login must receive a new JWT ID");
  assert.equal(jwt.verify(token, process.env.JWT_SECRET).id, userId);
  assert.equal((await http("/api/auth/get-me", { headers: { Cookie: loginCookie } })).status, 200);
  assert.equal((await http("/api/auth/get-me")).status, 401);

  const logout = await http("/api/auth/logout", { method: "POST", headers: { Cookie: loginCookie } });
  assert.equal(logout.status, 200);
  assert.equal(blacklistedTokens.has(token), true);
  assert.equal((await http("/api/auth/get-me", { headers: { Cookie: loginCookie } })).status, 401);
});

test("password reset stores only a hash, uses expiry, and does not return the raw token", async () => {
  const originalFetch = global.fetch;
  delete process.env.PASSWORD_RESET_WEBHOOK_URL;
  const disabled = await http("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "candidate@example.com" }) });
  assert.equal(disabled.status, 200);
  assert.equal(users.get(userId).resetPasswordToken, undefined);
  process.env.PASSWORD_RESET_WEBHOOK_URL = "https://mail.example.test/send";
  global.fetch = async (url, options) => {
    if (String(url).startsWith("https://mail.example.test/")) {
      sentResetUrl = JSON.parse(options.body).resetUrl;
      return { ok: true };
    }
    return originalFetch(url, options);
  };
  try {
    const response = await http("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "candidate@example.com" }) });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal("resetToken" in payload, false);
    const rawToken = sentResetUrl.split("/").at(-1);
    const user = users.get(userId);
    assert.equal(user.resetPasswordToken, crypto.createHash("sha256").update(rawToken).digest("hex"));
    assert.ok(user.resetPasswordExpires > new Date());

    const reset = await http("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: rawToken, password: "new-secure-pass-123" }) });
    assert.equal(reset.status, 200);
    assert.equal(await bcrypt.compare("new-secure-pass-123", user.password), true);
    assert.equal(user.resetPasswordToken, undefined);
    const expiredToken = "a".repeat(64);
    user.resetPasswordToken = crypto.createHash("sha256").update(expiredToken).digest("hex");
    user.resetPasswordExpires = new Date(Date.now() - 1000);
    const expired = await http("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: expiredToken, password: "another-secure-pass-123" }) });
    assert.equal(expired.status, 400);
  } finally {
    global.fetch = originalFetch;
    delete process.env.PASSWORD_RESET_WEBHOOK_URL;
  }
});

test("interview generation/history/PDF and private report/resume authorization", async () => {
  const firstLogin = await http("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "candidate@example.com", password: "new-secure-pass-123" }) });
  const firstCookie = cookieFrom(firstLogin);
  const form = new FormData(); form.set("jobDescription", "Engineer role"); form.set("selfDescription", "Experienced candidate");
  const generated = await http("/api/interview/", { method: "POST", headers: { Cookie: firstCookie }, body: form });
  assert.equal(generated.status, 201);
  const generatedBody = await generated.json();
  assert.equal(generatedBody.interviewReport.matchScore, 75);

  const pdfBytes = createTextPdf("Candidate PDF text");
  const pdfForm = new FormData(); pdfForm.set("jobDescription", "Engineer role");
  pdfForm.set("resume", new Blob([pdfBytes], { type: "application/pdf" }), "candidate.pdf");
  const pdfUpload = await http("/api/interview/", { method: "POST", headers: { Cookie: firstCookie }, body: pdfForm });
  assert.equal(pdfUpload.status, 201);
  assert.match(lastGeneratedInput.resume, /Candidate PDF text/);

  const docxPath = path.join(path.dirname(require.resolve("mammoth")), "../test/test-data/single-paragraph.docx");
  const docxBytes = fs.readFileSync(docxPath);
  const docxForm = new FormData(); docxForm.set("jobDescription", "Engineer role");
  docxForm.set("resume", new Blob([docxBytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "candidate.docx");
  const docxUpload = await http("/api/interview/", { method: "POST", headers: { Cookie: firstCookie }, body: docxForm });
  assert.equal(docxUpload.status, 201);
  assert.match(lastGeneratedInput.resume, /Walking on imported air/);

  const brokenDocxForm = new FormData(); brokenDocxForm.set("jobDescription", "Engineer role");
  brokenDocxForm.set("resume", new Blob([Buffer.from("PK\x03\x04broken")], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "broken.docx");
  assert.equal((await http("/api/interview/", { method: "POST", headers: { Cookie: firstCookie }, body: brokenDocxForm })).status, 400);

  const resumeForm = new FormData();
  resumeForm.set("resume", new Blob([pdfBytes], { type: "application/pdf" }), "saved-resume.pdf");
  const savedResume = await http("/api/resumes/upload", { method: "POST", headers: { Cookie: firstCookie }, body: resumeForm });
  assert.equal(savedResume.status, 201);
  assert.match((await savedResume.json()).resume.extractedText, /Candidate PDF text/);

  const malformedMetadata = new FormData();
  malformedMetadata.set("resume", new Blob([pdfBytes], { type: "application/pdf" }), "saved-resume.pdf");
  malformedMetadata.set("personalInfo", "not-json");
  assert.equal((await http("/api/resumes/upload", { method: "POST", headers: { Cookie: firstCookie }, body: malformedMetadata })).status, 400);

  const invalidType = new FormData();
  invalidType.set("resume", new Blob(["not a supported file"], { type: "text/plain" }), "resume.txt");
  assert.equal((await http("/api/resumes/upload", { method: "POST", headers: { Cookie: firstCookie }, body: invalidType })).status, 400);

  const oversized = new FormData();
  oversized.set("resume", new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "application/pdf" }), "large.pdf");
  assert.equal((await http("/api/resumes/upload", { method: "POST", headers: { Cookie: firstCookie }, body: oversized })).status, 400);

  const badPdfForm = new FormData(); badPdfForm.set("jobDescription", "Engineer role");
  badPdfForm.set("resume", new Blob(["not a pdf"], { type: "application/pdf" }), "broken.pdf");
  assert.equal((await http("/api/interview/", { method: "POST", headers: { Cookie: firstCookie }, body: badPdfForm })).status, 400);

  const history = await http("/api/interview/", { headers: { Cookie: firstCookie } });
  assert.equal(history.status, 200);
  assert.equal((await history.json()).interviewReports.length, 1);
  const pdf = await http(`/api/interview/resume/pdf/${reportId}`, { method: "POST", headers: { Cookie: firstCookie } });
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers.get("content-type"), /application\/pdf/);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString(), "%PDF");

  const secondRegister = await http("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Second User", email: "second@example.com", password: "secure-pass-456", confirmPassword: "secure-pass-456" }) });
  assert.equal(secondRegister.status, 201);
  const secondCookie = cookieFrom(secondRegister);
  assert.equal((await http(`/api/interview/report/${reportId}`, { headers: { Cookie: secondCookie } })).status, 404);
  assert.equal((await http(`/api/interview/resume/pdf/${reportId}`, { method: "POST", headers: { Cookie: secondCookie } })).status, 404);
  assert.equal((await http("/api/resumes/65c000000000000000000001", { headers: { Cookie: secondCookie } })).status, 404);
});

test("request validation, rate limiting, and Mongo ObjectId validation", async () => {
  const schema = z.object({ name: z.string().min(2) });
  let responseStatus; let responseBody; let nextCalled = false;
  const response = { status(code) { responseStatus = code; return this; }, json(body) { responseBody = body; return this; }, set() { return this; } };
  validateBody(schema)({ body: { name: "" } }, response, () => { nextCalled = true; });
  assert.equal(responseStatus, 400);
  assert.equal(Array.isArray(responseBody.errors), true);
  assert.equal(nextCalled, false);

  const limiter = rateLimit({ windowMs: 60_000, max: 1, message: "limited" });
  const request = { ip: "test-rate-limit", baseUrl: "/test", path: "/limit" };
  let passed = 0;
  limiter(request, response, () => { passed += 1; });
  limiter(request, response, () => { passed += 1; });
  assert.equal(passed, 1);
  assert.equal(responseStatus, 429);
  assert.equal(responseBody.message, "limited");

  let idNext = false;
  validateMongoId("id")({ params: { id: "invalid-id" } }, response, () => { idNext = true; });
  assert.equal(responseStatus, 404);
  assert.equal(idNext, false);
  assert.equal(mongoose.isObjectIdOrHexString("65c000000000000000000001"), true);
});

test("controlled PDF HTML escapes model-provided text", async () => {
  const maliciousText = `<img src="https://example.invalid/x" onerror="alert(1)"><script>alert(1)</script>`;
  const html = aiService.createResumeHtml({
    name: maliciousText, contact: [maliciousText], summary: maliciousText,
    skills: [maliciousText], experience: [], projects: [], education: [], certifications: [],
  });
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.equal(html.includes("<img src=\"https://example.invalid/x\""), false);
  assert.match(html, /script-src 'none'/);
  const pdf = await aiService.generatePdfFromHtml(html);
  assert.equal(Buffer.from(pdf).subarray(0, 4).toString(), "%PDF");
});
