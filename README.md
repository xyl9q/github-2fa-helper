# GitHub 2FA Helper

一个无第三方依赖的 Chrome / Edge Manifest V3 扩展。在浏览器本地生成 GitHub TOTP 验证码，可以复制，也可以填入当前 GitHub 页面；扩展不会自动提交登录表单。

## 安装

1. Chrome 打开 `chrome://extensions`；Edge 打开 `edge://extensions`。
2. 开启“开发者模式”。
3. 选择“加载已解压的扩展程序”，选中本目录 `github-2fa-helper`。
4. 建议把扩展固定到浏览器工具栏。

## 首次设置

1. 在 GitHub 打开 **Settings → Password and authentication → Two-factor authentication**。
2. 添加或重新配置 **Authenticator app**。GitHub 显示二维码时，选择手动输入/设置密钥（setup key）。
3. 点击本扩展图标，再点“开始设置”。粘贴设置密钥（Base32）或完整的 `otpauth://` 链接。
4. 设置至少 8 位的主密码并保存。
5. 用扩展生成的验证码完成 GitHub 的验证流程。

如果 GitHub 已经配置了验证器，但原始设置密钥不可见，需要重新配置验证器；不要把当前 6 位验证码当作设置密钥。

## 使用

浏览器每次启动后，第一次点击扩展需要输入主密码。解锁后，验证码会随标准 30 秒周期自动更新：

- 点击验证码可复制；
- 在 GitHub 验证码页面点击“填入当前 GitHub 页面”可填入，但仍需你检查并提交；
- 点击“锁定”会立即清除本次浏览器会话中的解锁数据。

## 安全设计与边界

- TOTP 配置使用 PBKDF2-SHA-256（310,000 次）派生密钥，并使用 AES-256-GCM 加密后写入 `chrome.storage.local`。
- 解锁后的配置只放在 `chrome.storage.session`，浏览器重启后清除。
- 仅声明 `storage`、`activeTab`、`scripting` 和 `clipboardWrite` 权限；不持续读取网页。
- 填入功能只允许 `https://github.com/`，且不会点击提交按钮。
- 主密码不能找回。本扩展也不能替代 GitHub 恢复码，请把恢复码安全地保存在另一个位置。
- 恶意扩展、已被控制的浏览器或操作系统仍可能窃取验证码；高价值账户优先考虑硬件安全密钥（passkey / WebAuthn）。

## 测试

需要 Node.js 20 或更高版本：

```powershell
cd github-2fa-helper
npm test
```

测试包含 RFC 6238 的 SHA-1 官方向量。
