# Long Wind 练功房视觉底座（已保存）

## 运行位置

- Long Wind 仓库：`D:\GameDev\long-wind`
- 分支：`training-room`
- 提交：`f74c19d feat: training courtyard level with fixed camera`
- 视觉底座：https://github.com/jbang2004/long-wind（MIT，代码）

## 改动

- `src/levels/training.js`：新增「练功房」关卡，用古镇模块裁成封闭校场
- `src/levels/index.js`：注册 `?level=training`
- `src/game/camera.js`：新增 `?fixed=1` 固定镜头
- `src/world/training-props.js`：兵器架、木人桩、5 个饷银堆、香炉、沙袋、镇武馆牌匾
- `src/world/town.js`：训练房关闭中央灯笼串
- 备份：`art/source/longwind/overrides/`
- Patch：`art/source/longwind/training-room-v2.patch`
- 截图：`docs/screenshots/longwind-training-v2.png`

## 启动

```powershell
cd D:\GameDev\long-wind
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173
```

打开：

```text
http://127.0.0.1:4173/?level=training&state=explore&fixed=1&fy=8&fz=12&tz=-3&fov=55
```

点一下标题页进入，然后 `WASD` 移动。

## 当前状态

- 真实 Long Wind 场景渲染，非盒子
- 固定俯瞰镜头，主角居中可见
- 石板校场、青瓦房、灯笼、武馆正堂
- 正堂牌匾「镇武馆」
- 兵器架 ×2、木人桩 ×3、饷银堆 ×5、香炉、沙袋架
- 已关闭穿过镜头的中央灯笼串

## 下一步（睡醒继续）

1. 5 只真正会动的饷银怪
2. 官职考官与血条
3. 训练场 UI：1/2/3 级档位、挑战考官按钮
4. 接回主服务端等级/官职/广播
