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
- `src/world/training-props.js`：兵器架、木人桩、香炉、沙袋、镇武馆牌匾（已删除地面金币堆）
- `src/game/training-mobs.js`：5 只金色人形饷银怪，集中站桩、头顶血条、死亡掉金币、近身低伤害、靠近自动攻击；被击退后钉回原位
- `src/game/player.js`：经济怪伤害不打断动作、不后退
- `src/game/training-exam.js`：训练场 UI、卡级 Lv.15、挑战百户考官、考官血条、金币显示；隐藏错位的 Long Wind 自带敌人标记
- `src/game/input.js`：固定镜头场景禁用 pointer lock，HUD 鼠标可点
- `src/game/game.js`：单位碰撞恢复（单位之间会互相挤开），边界/静态碰撞正常
- `src/world/town.js`：训练房关闭中央灯笼串
- 备份：`art/source/longwind/overrides/`
- Patch：`art/source/longwind/training-room-v23.patch`
- 截图：`docs/screenshots/longwind-training-v23.png`

## 启动

```powershell
cd D:\GameDev\long-wind
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173
```

打开：

```text
http://127.0.0.1:4173/?level=training&fixed=1
```

训练房自动跳过标题与开场镜头，直接进入。

## 饷银怪说明\n\n金币怪挤成一坨；一次自动出刀对当前所有存活金币怪造成 20 点 AOE，5 只或 8 只都同时命中。\n\n金币怪死亡后 0.5 秒原地复活。\n\n经济怪命中/死亡不触发震屏、顿帧、击杀运镜，避免打击感变成卡顿。\n\n金币怪死亡时头顶飘「金币 +N」，N 是单只收益并按经济加成计算（`window.__trainingGoldBonus`）。\n\n固定镜头朝向 -z，W 现在直线向正堂移动。\n\n原版 1 级金币怪 80 HP / 初始 20 攻击 = 4 刀，不是一刀秒；服务端注释里的“1刀清”是错的。

保留 Long Wind 人形 bandit 模型染金，不换金币模型。  
经济怪行为：5 只集中站桩、不走位、不追人；死亡直接加金币；靠近会受到持续伤害。

| 档位 | 血量 | 金币 | 近身伤害 |
|---|---:|---:|---:|
| 1 级 | 80 | 20 | 1 |
| 2 级 | 650 | 50 | 2 |
| 3 级 | 4200 | 120 | 3 |

## 当前状态

- 真实 Long Wind 场景渲染，非盒子
- 固定俯瞰镜头，主角居中可见
- 石板校场、青瓦房、灯笼、武馆正堂
- 正堂牌匾「镇武馆」
- 兵器架 ×2、木人桩 ×3、香炉、沙袋架
- 地面金币堆已删除
- 5 只金色人形饷银怪集中在场中站桩，不走位
- 靠近自动出刀，不需要手动点击
- 玩家受经济怪攻击只掉血，不打断动作、不后退
- 每只金币怪头顶固定血条（Long Wind 错位标记已隐藏）\n- 被击退后会钉回原位，不走位
- 击杀饷银怪直接加金币：1/2/3 档 = 20/50/120
- **单位碰撞恢复：单位之间会互相挤开；边界和静态碰撞正常**
- 训练场 UI：1/2/3 级档位、Lv.15 卡级、挑战百户考官、考官血条、放弃挑战
- 固定镜头关闭 pointer lock，鼠标可以直接点 UI
- 百户考官已能刷新、被击败后提示晋升
- 训练房自动跳过标题/开场镜头
- 已关闭穿过镜头的中央灯笼串

## 经济闭环（NPC）\n\nNPC 一排靠墙：书童、赌狗、考官、饷银；NPC 不参与 AI，不会追砍玩家。\n\n- 书童：打开读书/学习页\n- 赌狗：打开抽奖第一页\n- 考官：选择官职考核\n- 饷银：选择 1/2/3 级\n\n- 书童站在左侧书案，点头顶「书童 / 读书」按钮\n- 赌狗站在右侧赌桌，点头顶「赌狗 / 押注」按钮\n- 原面板按钮已隐藏，操作全部由场景 NPC 承担\n\n- 读书：100/200/400/800/1600 金，每级攻击 +5，最高 5 级\n- 赌狗：50 金一次，随机 +80 金 / 经济加成 +15% / 攻击 +5 / +200 金\n- 攻击加成作用于金币怪 AOE 伤害；经济加成作用于金币飘字和入账\n\n## 出生/复活\n\n出生点和复活点在经济兵旁边，进入场景即自动开打。\n\n左下角「气」与右下角操作指南已隐藏。\n\n## 玩家血条\n\n玩家血条固定在头顶；左下角 Long Wind 原生血条已隐藏。\n\n## 下一步

1. 接回主服务端的等级/经验/官职数据
2. 考官数值改由服务端下发
3. 晋升后真正解锁 30 级上限
4. 全服播报


















