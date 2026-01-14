/* 流浪漢模擬器 - 純前端版 (GitHub Pages OK)
   - 行動點：每天 3 次
   - localStorage 自動存檔
*/

(() => {
  "use strict";

  const SAVE_KEY = "hobo_sim_save_v1";
  const MAX = 100;

  const el = (id) => document.getElementById(id);

  const ui = {
    money: el("money"),
    hungerBar: el("hunger-bar"),
    healthBar: el("health-bar"),
    moodBar: el("mood-bar"),
    hungerValue: el("hunger-value"),
    healthValue: el("health-value"),
    moodValue: el("mood-value"),
    day: el("day"),
    actionsLeft: el("actions-left"),
    eventText: el("event-text"),
    choices: el("choices"),
    log: el("log"),

    begBtn: el("beg-btn"),
    workBtn: el("work-btn"),
    eatBtn: el("eat-btn"),
    sleepBtn: el("sleep-btn"),
    scavengeBtn: el("scavenge-btn"),
    nextDayBtn: el("next-day-btn"),
    resetBtn: el("reset-btn"),
  };

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const chance = (p) => Math.random() < p;

  function fmtMoney(n) {
    const sign = n < 0 ? "-" : "";
    return `${sign}$${Math.abs(n)}`;
  }

  function nowTimeTag() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function addLog(text) {
    const div = document.createElement("div");
    div.className = "log-entry";
    div.innerHTML = `${text}<br><small>${nowTimeTag()}</small>`;
    ui.log.appendChild(div);
    ui.log.scrollTop = ui.log.scrollHeight;
  }

  function setEvent(text) {
    ui.eventText.textContent = text;
  }

  function clearChoices() {
    ui.choices.innerHTML = "";
  }

  function showChoices(choices) {
    clearChoices();
    for (const c of choices) {
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.textContent = c.label;
      btn.addEventListener("click", () => c.onPick());
      ui.choices.appendChild(btn);
    }
  }

  // 狀態
  const defaultState = () => ({
    day: 1,
    money: 0,
    hunger: 100,
    health: 100,
    mood: 50,
    actionsPerDay: 3,
    actionsLeft: 3,
    alive: true,
    lastEventDay: 0,
  });

  let state = defaultState();

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      // 基本容錯
      state = { ...defaultState(), ...parsed };
      state.hunger = clamp(state.hunger, 0, MAX);
      state.health = clamp(state.health, 0, MAX);
      state.mood = clamp(state.mood, 0, MAX);
      state.actionsLeft = clamp(state.actionsLeft, 0, state.actionsPerDay);
      state.alive = !!state.alive;
      return true;
    } catch (_) {
      return false;
    }
  }

  function resetGame() {
    state = defaultState();
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    ui.log.innerHTML = `<div class="log-entry">遊戲開始！<br><small>${nowTimeTag()}</small></div>`;
    setEvent("你醒來在一個陰冷的早晨。街頭的每一天都不簡單。");
    clearChoices();
    updateUI();
    addLog("重新開始。祝你好運。");
    // 第一天也給一個事件
    triggerDailyEvent(true);
  }

  function applyEffects(eff, reason = "") {
    if (!state.alive) return;

    if (typeof eff.money === "number") state.money += eff.money;
    if (typeof eff.hunger === "number") state.hunger += eff.hunger;
    if (typeof eff.health === "number") state.health += eff.health;
    if (typeof eff.mood === "number") state.mood += eff.mood;

    state.hunger = clamp(state.hunger, 0, MAX);
    state.health = clamp(state.health, 0, MAX);
    state.mood = clamp(state.mood, 0, MAX);

    if (reason) addLog(reason);
    checkStatus();
    updateUI();
    save();
  }

  function spendAction(cost = 1) {
    state.actionsLeft = clamp(state.actionsLeft - cost, 0, state.actionsPerDay);
  }

  function passiveDecay() {
    // 飢餓太低 -> 掉血；心情太低 -> 更容易出事
    if (state.hunger <= 20) {
      const dmg = state.hunger <= 10 ? 10 : 5;
      state.health = clamp(state.health - dmg, 0, MAX);
      addLog(`飢餓讓你身體撐不住（健康 -${dmg}）。`);
    }
    if (state.hunger >= 80 && state.health < 100) {
      // 吃飽一點會慢慢恢復
      const heal = 2;
      state.health = clamp(state.health + heal, 0, MAX);
    }
  }

  function checkStatus() {
    passiveDecay();

    if (state.health <= 0 || state.hunger <= 0) {
      state.alive = false;
      setEvent("你倒下了。街頭不會等任何人。");
      addLog("❌ 遊戲結束。你沒能撐過去。");
      showChoices([
        {
          label: "🔁 重新開始",
          onPick: () => resetGame(),
        },
      ]);
    }
  }

  function updateUI() {
    ui.money.textContent = fmtMoney(state.money);
    ui.day.textContent = `第 ${state.day} 天`;
    ui.actionsLeft.textContent = `${state.actionsLeft}/${state.actionsPerDay}`;

    ui.hungerBar.style.width = `${state.hunger}%`;
    ui.healthBar.style.width = `${state.health}%`;
    ui.moodBar.style.width = `${state.mood}%`;

    ui.hungerValue.textContent = `${state.hunger}%`;
    ui.healthValue.textContent = `${state.health}%`;
    ui.moodValue.textContent = `${state.mood}%`;

    // 按鈕禁用規則
    const noAction = state.actionsLeft <= 0 || !state.alive;

    ui.begBtn.disabled = noAction;
    ui.workBtn.disabled = noAction;
    ui.eatBtn.disabled = !state.alive; // 買食物不一定算行動（用選項處理）
    ui.sleepBtn.disabled = noAction;
    ui.scavengeBtn.disabled = noAction;
    ui.nextDayBtn.disabled = !state.alive;

    // 行動不足時仍可按「下一天」
    if (state.alive && state.actionsLeft <= 0) {
      ui.nextDayBtn.disabled = false;
    }
  }

  // ===== 每日事件池 =====
  function moodBadLuckBoost() {
    // 心情越低，越容易遇到壞事 (最低 +0.12)
    const missing = (50 - state.mood);
    return clamp(missing / 300, 0, 0.18);
  }

  const dailyEvents = [
    () => ({
      title: "便利商店門口",
      text: "你在便利商店外徘徊，聞到便當香味。店員看起來有點不耐煩。",
      choices: [
        {
          label: "🙏 小聲拜託看能不能給點即期品",
          pick: () => {
            const ok = chance(0.55);
            if (ok) {
              applyEffects({ hunger: +18, mood: +6 }, "店員丟給你一份即期飯糰（飢餓 +18，心情 +6）。");
            } else {
              applyEffects({ mood: -6 }, "店員要你離開（心情 -6）。");
            }
          },
        },
        {
          label: "🚶 離開，別惹事",
          pick: () => applyEffects({ mood: +1 }, "你決定不自找麻煩（心情 +1）。"),
        },
      ],
    }),

    () => ({
      title: "路邊善心人士",
      text: "一位路人注意到你，似乎在猶豫要不要幫忙。",
      choices: [
        {
          label: "🙂 誠實說明今天狀況",
          pick: () => {
            const gain = randInt(10, 60);
            applyEffects({ money: +gain, mood: +8 }, `對方給了你 ${fmtMoney(gain)}（金錢 +${gain}，心情 +8）。`);
          },
        },
        {
          label: "😶 裝沒事",
          pick: () => applyEffects({ mood: -2 }, "你什麼也沒說，對方也離開了（心情 -2）。"),
        },
      ],
    }),

    () => ({
      title: "天氣轉冷",
      text: "寒風變強。你沒有厚外套，今晚會很難熬。",
      choices: [
        {
          label: "🧥 去找能避風的地方",
          pick: () => applyEffects({ health: +2, mood: -2, hunger: -4 }, "你找到一個角落（健康 +2，心情 -2，飢餓 -4）。"),
        },
        {
          label: "🔥 想辦法生火取暖（有風險）",
          pick: () => {
            if (chance(0.35 + moodBadLuckBoost())) {
              applyEffects({ health: -12, mood: -8 }, "火沒生起來還被燙到（健康 -12，心情 -8）。");
            } else {
              applyEffects({ health: +6, mood: +3, hunger: -4 }, "你撐過最冷的時段（健康 +6，心情 +3，飢餓 -4）。");
            }
          },
        },
      ],
    }),

    () => ({
      title: "警衛驅趕",
      text: "你在一個看似安全的地方休息，突然被警衛叫醒要你離開。",
      choices: [
        {
          label: "🙇 道歉，馬上走",
          pick: () => applyEffects({ mood: -3, hunger: -3 }, "你收拾東西離開（心情 -3，飢餓 -3）。"),
        },
        {
          label: "😠 嘴硬一下（更危險）",
          pick: () => {
            if (chance(0.55 + moodBadLuckBoost())) {
              applyEffects({ health: -10, mood: -10 }, "衝突升級，你吃了悶虧（健康 -10，心情 -10）。");
            } else {
              applyEffects({ mood: -6 }, "你最後還是走了（心情 -6）。");
            }
          },
        },
      ],
    }),

    () => ({
      title: "臨時打掃機會",
      text: "有人需要幫忙打掃半天：不多，但能換到現金。",
      choices: [
        {
          label: "💪 接！",
          pick: () => {
            const base = randInt(40, 120);
            const tired = state.hunger < 25 ? 12 : 6;
            applyEffects(
              { money: +base, hunger: -tired, health: -3, mood: +2 },
              `你做完拿到 ${fmtMoney(base)}（金錢 +${base}，飢餓 -${tired}，健康 -3，心情 +2）。`
            );
          },
        },
        {
          label: "❌ 太累了不接",
          pick: () => applyEffects({ mood: -2 }, "你錯過機會（心情 -2）。"),
        },
      ],
    }),
  ];

  function triggerDailyEvent(force = false) {
    if (!state.alive) return;
    if (!force && state.lastEventDay === state.day) return;

    state.lastEventDay = state.day;

    const ev = dailyEvents[randInt(0, dailyEvents.length - 1)]();
    setEvent(`【${ev.title}】${ev.text}`);
    showChoices(
      ev.choices.map((c) => ({
        label: c.label,
        onPick: () => {
          clearChoices();
          c.pick();
        },
      }))
    );

    addLog(`📌 今日事件：${ev.title}`);
    save();
  }

  // ===== 行動 =====
  function actionBeg() {
    if (!state.alive || state.actionsLeft <= 0) return;
    spendAction(1);

    let gain = randInt(0, 35);
    let moodDelta = randInt(-3, 4);
    let healthDelta = 0;

    // 心情低更容易遇到不友善
    if (chance(0.12 + moodBadLuckBoost())) {
      gain = 0;
      moodDelta -= 6;
      healthDelta -= 2;
      applyEffects(
        { money: +gain, mood: moodDelta, health: healthDelta, hunger: -5 },
        `乞討時遇到不友善的人（心情 ${moodDelta}，健康 ${healthDelta}，飢餓 -5）。`
      );
      setEvent("有人冷嘲熱諷，你只能吞下去。");
    } else {
      applyEffects(
        { money: +gain, mood: moodDelta, hunger: -5 },
        `你乞討到 ${fmtMoney(gain)}（金錢 +${gain}，心情 ${moodDelta >= 0 ? "+" : ""}${moodDelta}，飢餓 -5）。`
      );
      setEvent("你在人群邊緣等待下一份好意。");
    }

    clearChoices();
  }

  function actionWork() {
    if (!state.alive || state.actionsLeft <= 0) return;
    spendAction(1);

    const tooWeak = state.hunger < 20 || state.health < 25;
    const pay = tooWeak ? randInt(20, 60) : randInt(80, 180);

    const hungerCost = tooWeak ? 10 : 8;
    const healthCost = tooWeak ? 8 : 4;
    const moodDelta = tooWeak ? -4 : +2;

    applyEffects(
      { money: +pay, hunger: -hungerCost, health: -healthCost, mood: moodDelta },
      `臨時工作收入 ${fmtMoney(pay)}（金錢 +${pay}，飢餓 -${hungerCost}，健康 -${healthCost}，心情 ${moodDelta >= 0 ? "+" : ""}${moodDelta}）。`
    );
    setEvent(tooWeak ? "你撐著做完，但感覺快散架。" : "你完成了工作，至少今天有點著落。");
    clearChoices();
  }

  function actionEat() {
    if (!state.alive) return;

    setEvent("你要買什麼？（選擇會扣錢）");
    showChoices([
      {
        label: "🥖 麵包 $25（飢餓 +12，心情 +1）",
        onPick: () => {
          if (state.money < 25) return notEnoughMoney();
          applyEffects({ money: -25, hunger: +12, mood: +1 }, "你買了麵包（-25，飢餓 +12，心情 +1）。");
          clearChoices();
        },
      },
      {
        label: "🍱 便當 $80（飢餓 +28，心情 +3）",
        onPick: () => {
          if (state.money < 80) return notEnoughMoney();
          applyEffects({ money: -80, hunger: +28, mood: +3 }, "你買了便當（-80，飢餓 +28，心情 +3）。");
          clearChoices();
        },
      },
      {
        label: "🍲 熱湯 $140（飢餓 +38，健康 +4，心情 +4）",
        onPick: () => {
          if (state.money < 140) return notEnoughMoney();
          applyEffects({ money: -140, hunger: +38, health: +4, mood: +4 }, "你喝了熱湯（-140，飢餓 +38，健康 +4，心情 +4）。");
          clearChoices();
        },
      },
      {
        label: "↩️ 取消",
        onPick: () => {
          setEvent("你暫時沒買，繼續盤算下一步。");
          clearChoices();
        },
      },
    ]);
  }

  function notEnoughMoney() {
    addLog("錢不夠，買不起。");
    setEvent("你翻遍口袋：錢不夠。");
  }

  function actionSleep() {
    if (!state.alive || state.actionsLeft <= 0) return;
    spendAction(1);

    // 睡覺會回健康，但也會更餓
    const heal = randInt(10, 18);
    const hungerCost = randInt(8, 14);

    // 有風險：睡太熟被偷
    if (chance(0.10 + moodBadLuckBoost())) {
      const stolen = Math.min(state.money, randInt(10, 60));
      applyEffects(
        { health: +heal, hunger: -hungerCost, mood: -6, money: -stolen },
        `你睡了一覺（健康 +${heal}，飢餓 -${hungerCost}），但錢被偷了 ${fmtMoney(stolen)}（心情 -6）。`
      );
      setEvent("你醒來發現口袋變輕了。");
    } else {
      applyEffects(
        { health: +heal, hunger: -hungerCost, mood: +2 },
        `你睡了一覺（健康 +${heal}，飢餓 -${hungerCost}，心情 +2）。`
      );
      setEvent("你醒來精神好了一些。");
    }
    clearChoices();
  }

  function actionScavenge() {
    if (!state.alive || state.actionsLeft <= 0) return;
    spendAction(1);

    // 撿垃圾：賺少、風險中等
    if (chance(0.30 + moodBadLuckBoost())) {
      const dmg = randInt(6, 14);
      applyEffects({ health: -dmg, hunger: -6, mood: -4 }, `你翻找時受傷（健康 -${dmg}，飢餓 -6，心情 -4）。`);
      setEvent("你被尖銳物劃到，只能忍著。");
    } else {
      const gain = randInt(10, 90);
      const moodDelta = gain >= 60 ? +3 : +1;
      applyEffects({ money: +gain, hunger: -6, mood: moodDelta }, `你找到可回收物（+${fmtMoney(gain)}，飢餓 -6，心情 +${moodDelta}）。`);
      setEvent("你把找到的東西整理好，準備換點錢。");
    }
    clearChoices();
  }

  function nextDay() {
    if (!state.alive) return;

    // 下一天：重置行動點；飢餓下降；可能心情波動
    state.day += 1;
    state.actionsLeft = state.actionsPerDay;

    const dayHungerCost = randInt(12, 18);
    const moodShift = chance(0.55) ? randInt(-4, +2) : randInt(-2, +4);

    applyEffects(
      { hunger: -dayHungerCost, mood: moodShift },
      `⏭️ 進入第 ${state.day} 天（飢餓 -${dayHungerCost}，心情 ${moodShift >= 0 ? "+" : ""}${moodShift}）。`
    );

    // 每天開始觸發事件
    triggerDailyEvent(true);
  }

  // 綁定事件
  ui.begBtn.addEventListener("click", actionBeg);
  ui.workBtn.addEventListener("click", actionWork);
  ui.eatBtn.addEventListener("click", actionEat);
  ui.sleepBtn.addEventListener("click", actionSleep);
  ui.scavengeBtn.addEventListener("click", actionScavenge);
  ui.nextDayBtn.addEventListener("click", nextDay);

  ui.resetBtn.addEventListener("click", () => {
    if (confirm("確定要重開？目前進度會清除。")) resetGame();
  });

  // 初始
  const loaded = load();
  updateUI();

  if (loaded) {
    addLog("✅ 已從瀏覽器自動讀取存檔。");
    setEvent("你回到街頭的某一天。先看看狀態，再決定下一步。");
    // 如果同一天還沒事件，補一個
    if (state.lastEventDay !== state.day && state.alive) triggerDailyEvent(true);
  } else {
    setEvent("你醒來在一個陰冷的早晨。街頭的每一天都不簡單。");
    triggerDailyEvent(true);
  }

  save();
})();
