# 协作方式（无本地权限的 AI）

## 结论

GitHub 能解决“代码同步”，但不能自动给另一个 AI 本地执行权限。

如果对方只是聊天模型，最稳的方式是：

**私有 GitHub 仓库 + 模块边界 + 对方输出补丁/完整文件 + 我们本地应用和测试。**

不要把自己的 GitHub token 贴进聊天。

## 方案 A：对方能访问 GitHub（推荐）

1. 本机登录 GitHub：

```powershell
cd C:\Users\Administrator\Documents\deepseek-harness\default-workspace\gold-pig
gh auth login
```

2. 创建私有仓库并推送：

```powershell
gh repo create gold-pig --private --source . --push
```

3. 给对方仓库地址和明确任务。

4. 对方只改自己负责的模块，提交分支/PR，或者输出 unified diff。

5. 我们本地：

```powershell
git fetch
git diff
node --check server.js
node --check public/game.js
node tests\killshop.test.js
```

6. 合并后重启服务测试。

注意：

- 私有仓库对方需要账号/权限
- 不要把个人 token 发给对方
- 最好用专用 bot 账号 + fine-grained token
- 对方如果没有 GitHub 工具，仍然只能“看”不能“改”

## 方案 B：对方不能访问 GitHub（更常见）

让对方只输出代码，不假设自己能改文件：

- 新增模块：输出完整文件，例如 `systems/books.js`
- 修改现有文件：输出 unified diff 或完整替换文件
- 测试：输出 `tests/books.test.js`
- 说明：改了哪些文件、加哪些消息、怎么测

我们本地应用、跑测试、提交。

这种方式最适合当前项目，因为已经拆出了独立模块：

```text
systems/books.js      另一个 AI 负责
systems/killshop.js   lead 负责
server.js             最后集成
public/*              最后集成
```

## 方案 C：对方有云 IDE / 浏览器工具

可以用 GitHub Codespaces / Replit / StackBlitz：

- 建一个云端工作区
- 给对方只读或可写链接
- 对方在云端跑 `node --check` / 测试
- 我们拉回代码

但这要求对方真的能操作浏览器/终端，不然还是回到方案 B。

## 当前建议

先用 **方案 B**，不要让对方碰本地文件。

给对方的指令模板：

```text
你没有本地文件权限，不要声称已经修改文件。

请基于我提供的代码快照，输出：
1. 新增文件的完整内容
2. 修改现有文件的 unified diff
3. 新增测试文件
4. 改了哪些文件、加了哪些 WebSocket 消息
5. 本地如何验证

不要输出伪代码，不要省略关键实现。
```

## 本项目的最小接口

另一个 AI 负责读书模块，建议只产出：

```text
systems/books.js
tests/books.test.js
```

接口建议：

```js
createBooksState()
getBookPage(state, page)
buyBook(state, page, index)
buyBatch(state, page)
snapshot(state)
```

现有 `server.js` 负责：

- 校验玩家在 NPC 附近
- 扣金币
- 调 books 模块
- 广播状态
- 新开一局重置

这样对方不需要碰 `server.js`，冲突最小。
