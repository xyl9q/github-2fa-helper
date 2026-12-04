import { generateTotp, secondsRemaining } from "./lib/totp.js";
import {
  clearSessionConfig,
  decryptConfig,
  getSessionConfig,
  getVault,
  setSessionConfig
} from "./lib/vault.js";

const elements = {
  setup: document.querySelector("#setup-view"),
  locked: document.querySelector("#locked-view"),
  codeView: document.querySelector("#code-view"),
  password: document.querySelector("#password"),
  code: document.querySelector("#code"),
  label: document.querySelector("#account-label"),
  seconds: document.querySelector("#seconds"),
  timerBar: document.querySelector("#timer-bar"),
  status: document.querySelector("#copy-status"),
  error: document.querySelector("#error")
};

let config = null;
let timer = null;
let currentCode = "";

function show(view) {
  for (const section of [elements.setup, elements.locked, elements.codeView]) {
    section.hidden = section !== view;
  }
  elements.error.textContent = "";
}

function showError(error) {
  elements.error.textContent = error instanceof Error ? error.message : String(error);
}

async function updateCode() {
  if (!config) return;
  const remaining = secondsRemaining(config.period);
  currentCode = await generateTotp(config);
  const splitAt = currentCode.length / 2;
  elements.code.textContent = `${currentCode.slice(0, splitAt)} ${currentCode.slice(splitAt)}`;
  elements.seconds.textContent = `${remaining} 秒`;
  elements.timerBar.style.width = `${(remaining / config.period) * 100}%`;
}

async function showCode(nextConfig) {
  config = nextConfig;
  show(elements.codeView);
  elements.label.textContent = config.label || "GitHub";
  await updateCode();
  clearInterval(timer);
  timer = setInterval(() => updateCode().catch(showError), 250);
}

async function unlock() {
  const password = elements.password.value;
  if (!password) return showError("请输入主密码");
  const button = document.querySelector("#unlock");
  button.disabled = true;
  try {
    const unlocked = await decryptConfig(await getVault(), password);
    await setSessionConfig(unlocked);
    elements.password.value = "";
    await showCode(unlocked);
  } catch (error) {
    showError(error);
  } finally {
    button.disabled = false;
  }
}

async function copyCode() {
  await navigator.clipboard.writeText(currentCode);
  elements.status.textContent = "已复制";
  setTimeout(() => (elements.status.textContent = ""), 1200);
}

function fillOtpInPage(code) {
  if (location.hostname !== "github.com") {
    return { ok: false, message: "当前页面不是 github.com" };
  }
  const selectors = [
    'input[autocomplete="one-time-code"]',
    'input[name="app_otp"]',
    'input[name="otp"]',
    'input[inputmode="numeric"][maxlength="6"]'
  ];
  const input = selectors.map((selector) => document.querySelector(selector)).find(Boolean);
  if (!input) return { ok: false, message: "没有找到验证码输入框" };
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  setter.call(input, code);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  input.focus();
  return { ok: true };
}

async function fillCode() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url?.startsWith("https://github.com/")) {
      throw new Error("请先打开 GitHub 的验证码页面");
    }
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillOtpInPage,
      args: [currentCode]
    });
    if (!result?.ok) throw new Error(result?.message || "填入失败");
    elements.status.textContent = "已填入，请确认后提交";
  } catch (error) {
    showError(error);
  }
}

document.querySelector("#open-setup").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.querySelector("#settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.querySelector("#unlock").addEventListener("click", unlock);
elements.password.addEventListener("keydown", (event) => {
  if (event.key === "Enter") unlock();
});
document.querySelector("#copy-code").addEventListener("click", () => copyCode().catch(showError));
document.querySelector("#fill-code").addEventListener("click", fillCode);
document.querySelector("#lock").addEventListener("click", async () => {
  clearInterval(timer);
  config = null;
  await clearSessionConfig();
  show(elements.locked);
  elements.password.focus();
});

async function initialize() {
  const vault = await getVault();
  if (!vault) return show(elements.setup);
  const sessionConfig = await getSessionConfig();
  if (sessionConfig) return showCode(sessionConfig);
  show(elements.locked);
  elements.password.focus();
}

initialize().catch(showError);
