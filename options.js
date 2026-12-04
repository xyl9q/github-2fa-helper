import { parseTotpInput } from "./lib/totp.js";
import { clearSessionConfig, encryptConfig, getVault, saveVault } from "./lib/vault.js";

const form = document.querySelector("#setup-form");
const errorElement = document.querySelector("#options-error");
const resultElement = document.querySelector("#result");
let hasExistingVault = false;

function showError(error) {
  errorElement.textContent = error instanceof Error ? error.message : String(error);
  resultElement.textContent = "";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorElement.textContent = "";
  resultElement.textContent = "";

  const password = document.querySelector("#new-password").value;
  const confirmation = document.querySelector("#confirm-password").value;
  if (password.length < 8) return showError("主密码至少需要 8 位");
  if (password !== confirmation) return showError("两次输入的主密码不一致");
  if (hasExistingVault && !confirm("这会替换已保存的 TOTP 密钥。确定继续吗？")) return;

  const saveButton = document.querySelector("#save");
  saveButton.disabled = true;
  saveButton.textContent = "正在加密…";
  try {
    const config = parseTotpInput(document.querySelector("#secret").value);
    const customLabel = document.querySelector("#label").value.trim();
    if (customLabel) config.label = customLabel;
    const vault = await encryptConfig(config, password);
    await saveVault(vault);
    await clearSessionConfig();
    form.reset();
    hasExistingVault = true;
    document.querySelector("#existing").hidden = false;
    resultElement.textContent = "保存成功。现在可以点击工具栏中的扩展图标。";
  } catch (error) {
    showError(error);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "加密并保存";
  }
});

getVault()
  .then((vault) => {
    hasExistingVault = Boolean(vault);
    document.querySelector("#existing").hidden = !hasExistingVault;
  })
  .catch(showError);
