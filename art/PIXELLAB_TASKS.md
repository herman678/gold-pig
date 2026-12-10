# PixelLab 美术生产清单（P0）

项目：《赌狗赌狗越赌越有》  
风格：明末清初、水墨旧纸、暗金朱砂、16-bit 像素风，不要魔兽/三国无双/二次元大头。  
用途：手机横屏 Canvas 游戏，基准 1280×720。

## 使用方式

1. 登录 https://www.pixellab.ai/
2. 先跑 P0，只做能替换当前圆形占位图的最小素材
3. 输出统一放 `art/generated/p0/`
4. 文件名用小写英文，例如 `player_general_red_idle.png`
5. 透明背景 PNG；角色脚底对齐；不要带文字
6. 每张图同时保留原始生成记录/提示词

## 统一提示词前缀

```text
16-bit pixel art, Ming dynasty late Ming / early Qing war theme, muted ink-wash palette,
dark gold, cinnabar red, aged paper texture, top-down 3/4 view, clean silhouette,
transparent background, game sprite, no text, no UI, no watermark
```

## P0-1 玩家将领（4 色）

尺寸：64×64 或 64×96  
动作：idle 待机、walk 移动、attack 横扫、hurt 受击、death 死亡  
颜色：赭红、靛蓝、墨绿、暗金披风各一版  
要求：明代武将甲胄、腰刀/长柄刀、红缨盔；四个玩家只换披风/盔缨颜色，轮廓一致。

提示词：

```text
Ming dynasty general, lamellar armor, red tassel helmet, dark gold trim,
holding a long dao saber, top-down 3/4 view, readable silhouette,
16-bit pixel art, transparent background, game character sprite,
idle / walk / attack / hurt / death animation frames
```

## P0-2 NPC

- 书童：48×48，文士/书吏，抱书卷，蓝灰长衫
- 赌狗：48×48，军中占卜师/赌坊掌柜，签筒、铜钱、坏笑
- 军需官：48×48，账本/算盘（可选）

## P0-3 练功场饷银目标

- 1 级营卒靶：32×32，木人桩/草靶
- 2 级甲兵靶：48×48，披甲木人
- 3 级重骑靶：64×64，铁浮屠/重甲靶
- 需要受击闪烁、破碎/倒下帧

## P0-4 清兵敌人

- 建州斥候：48×48，轻甲、短刀
- 辽东轻骑：64×64，马+骑手
- 红衣炮手：48×48，红衣、火铳/炮
- 八旗披甲：48×48，灰蓝甲、长枪
- 关隘大将：96×96，重甲、大刀
- 摄政亲王：128×128，华丽甲胄、披风

每类至少 idle / walk / attack / hurt / death。

## P0-5 镇国神坛

尺寸：96×96 或 128×128  
明式石台/石碑/香炉，朱砂纹样，暗金边；需要完好、受击、裂痕、濒碎四态。

## P0-6 UI

- 旧纸面板九宫格：512×512 可切
- 暗金按钮：普通/按下/禁用
- 图标 32×32：军饷、斩首、攻击、攻速、暴击、兵书、赌局、传送、商店、锁、勾
- 品质框：白/绿/蓝/紫/橙
- 血条/神坛条：可拉伸
- 赌局签筒、签文、铜钱、骰子

## P0-7 特效

- 刀光/横扫：64×64，4–6 帧
- 暴击：64×64，4 帧
- 金币跳字/拾取：32×32
- 神坛受击/碎裂：96×96
- 抽奖品质光柱：64×128

## 验收

- 1280×720 下角色不小于 48px，能看清
- 透明背景边缘无白边
- 同屏 30 个怪不糊
- 角色/怪物轮廓和颜色能一眼区分
- 不用商业游戏原始素材
