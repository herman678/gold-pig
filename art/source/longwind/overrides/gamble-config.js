export const GAMBLE_PAGE1 = {
  "costKills": 20,
  "oneShotBonusKills": 150,
  "noPity": true,
  "unlockNextPageOnAllCompleted": true,
  "buttons": [
    {
      "id": "btn_p1_1",
      "name": "锋锐神兵",
      "winRate": 0.14,
      "grandPrize": {
        "type": "STAT",
        "key": "attack",
        "value": 80,
        "desc": "攻击力 +80"
      },
      "consolationPrize": {
        "type": "STAT",
        "key": "attack",
        "value": 5,
        "desc": "攻击力 +5"
      }
    },
    {
      "id": "btn_p1_2",
      "name": "聚宝盆",
      "winRate": 0.14,
      "grandPrize": {
        "type": "STAT",
        "key": "killGoldBonus",
        "value": 20,
        "desc": "杀敌额外金币 +20"
      },
      "consolationPrize": {
        "type": "RESOURCE",
        "key": "gold",
        "value": 150,
        "desc": "金币 +150"
      }
    },
    {
      "id": "btn_p1_3",
      "name": "悟道丹",
      "winRate": 0.14,
      "grandPrize": {
        "type": "STAT",
        "key": "expRateBonus",
        "value": 0.15,
        "desc": "杀怪经验获取 +15%"
      },
      "consolationPrize": {
        "type": "RESOURCE",
        "key": "exp",
        "value": 100,
        "desc": "经验值 +100"
      }
    },
    {
      "id": "btn_p1_4",
      "name": "金钟罩",
      "winRate": 0.14,
      "grandPrize": {
        "type": "MULTI_STAT",
        "stats": {
          "maxHp": 800,
          "armor": 15
        },
        "desc": "生命上限 +800，护甲 +15"
      },
      "consolationPrize": {
        "type": "STAT",
        "key": "maxHp",
        "value": 50,
        "desc": "生命上限 +50"
      }
    },
    {
      "id": "btn_p1_5",
      "name": "疾风步",
      "winRate": 0.14,
      "grandPrize": {
        "type": "MULTI_STAT",
        "stats": {
          "attackSpeed": 0.2,
          "critRate": 0.05
        },
        "desc": "攻速 +20%，暴击率 +5%"
      },
      "consolationPrize": {
        "type": "STAT",
        "key": "attackSpeed",
        "value": 0.02,
        "desc": "攻速 +2%"
      }
    },
    {
      "id": "btn_p1_6",
      "name": "灵泉眼",
      "winRate": 0.14,
      "grandPrize": {
        "type": "MULTI_STAT",
        "stats": {
          "cooldownReduction": 0.1,
          "mpRegen": 8
        },
        "desc": "技能冷却 -10%，每秒回蓝 +8"
      },
      "consolationPrize": {
        "type": "STAT",
        "key": "maxMp",
        "value": 50,
        "desc": "法力上限 +50"
      }
    },
    {
      "id": "btn_p1_7",
      "name": "锻造锤",
      "winRate": 0.14,
      "grandPrize": {
        "type": "UPGRADE_WEAPON",
        "value": 1,
        "desc": "当前武器免费强化 +1"
      },
      "consolationPrize": {
        "type": "ITEM",
        "key": "stone_enhance",
        "value": 1,
        "desc": "强化石 × 1"
      }
    },
    {
      "id": "btn_p1_8",
      "name": "气运盲盒",
      "winRate": 0.14,
      "grandPrize": {
        "type": "STAT",
        "key": "allStats",
        "value": 50,
        "desc": "全属性 +50"
      },
      "consolationPrize": {
        "type": "RESOURCE",
        "key": "gold",
        "value": 200,
        "desc": "金币 +200"
      }
    }
  ]
};

