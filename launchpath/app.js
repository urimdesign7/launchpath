(() => {
  const STORAGE_KEY = "launchpath_kr_v2";

  const TRACK_INFO = {
    saas: {
      label: "IT · SaaS 트랙",
      step1: "구독 단가(ARPU), PG 수수료, 클라우드·API 원가, 고객획득비용(CAC)을 먼저 계산해 공헌이익을 확인합니다.",
      step2: "반복 업무의 시간 손실을 1문장으로 정리하고, 결제 전 2주 안에 테스트할 핵심 기능 1개만 남깁니다.",
      step3: "예비창업패키지·초기창업패키지·TIPS 등 기술 기반 지원사업과 초기 유료 베타 고객 10명을 연결합니다."
    },
    commerce: {
      label: "이커머스 · 브랜드 트랙",
      step1: "제품 원가, 마켓·PG 수수료, 배송·반품비, 광고비(ROAS)를 빼고도 남는 실제 마진을 먼저 계산합니다.",
      step2: "기존 제품 대비 재구매 이유와 상세페이지 핵심 소구점 1가지를 정하고 소량 샘플로 반응을 봅니다.",
      step3: "와디즈·스마트스토어 사전 수요 검증과 소진공·중진공 운전자금·수출 바우처 경로를 설계합니다."
    },
    local: {
      label: "로컬 · 소상공인 트랙",
      step1: "보증금·임차료·인건비(4대보험)·배달앱 수수료를 반영한 일일 최소 판매량과 BEP를 계산합니다.",
      step2: "상권 내 기존 매장 대비 방문 이유와 단골 재방문 장치(픽업·정기권·예약)를 구체화합니다.",
      step3: "소상공인시장진흥공단 정책자금, 지역신용보증재단 보증, 로컬크리에이터 지원사업과 연결합니다."
    },
    rnd: {
      label: "R&D · 딥테크 트랙",
      step1: "개발 기간 중 인건비·연구장비·인증 비용을 포함한 월 소진액과 초기 자금 런웨이를 계산합니다.",
      step2: "논문·특허 스펙이 아니라, 실제 수요 기업(B2B)이 비용을 지불할 정량 성능 개선 지표를 정의합니다.",
      step3: "디딤돌 R&D·민간투자연계형 기술창업(TIPS)·기보 기술보증과 수요처 LOI(도입의향서) 확보를 연결합니다."
    }
  };

  const state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
    return {
      step: 1,
      track: "saas",
      sim: {
        price: 49000,
        varRate: 18,
        cac: 12000,
        fixed: 3500000,
        volume: 150,
        cash: 30000000
      },
      canvas: {
        name: "",
        who: "",
        problem: "",
        solution: "",
        revenue: "",
        hypothesis: ""
      },
      checks: {}
    };
  }

  let dbSaveTimer = null;
  function updateDbChip(text) {
    const el = document.getElementById("db-status-chip");
    if (el) el.innerHTML = `저장 <strong>${escapeHtml(text)}</strong>`;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }

    if (window.LaunchPathDB && window.LaunchPathDB.isConfigured) {
      clearTimeout(dbSaveTimer);
      updateDbChip("동기화 중...");
      dbSaveTimer = setTimeout(async () => {
        const res = typeof evaluateBusinessPlan === "function" ? evaluateBusinessPlan() : { total: 0 };
        const ok = await window.LaunchPathDB.savePlan({
          track: state.track,
          sim: state.sim,
          canvas: state.canvas,
          checks: state.checks,
          score: res.total
        });
        updateDbChip(ok ? "Firestore" : "로컬");
      }, 800);
    }
  }

  const fmt = (n) => Math.round(n).toLocaleString("ko-KR");

  // Step Wizard Navigation
  const stepTabs = document.querySelectorAll(".step-tab");
  const stepPanels = document.querySelectorAll(".step-panel");
  const stepIndicatorText = document.getElementById("step-indicator-text");

  function goToStep(stepNum) {
    const next = Math.max(1, Math.min(6, Number(stepNum) || 1));
    state.step = next;
    saveState();

    stepTabs.forEach((tab) => {
      const s = Number(tab.dataset.step);
      tab.classList.toggle("active", s === next);
      tab.classList.toggle("done", s < next);
    });

    stepPanels.forEach((panel) => {
      panel.classList.toggle("active", Number(panel.dataset.step) === next);
    });

    if (stepIndicatorText) {
      stepIndicatorText.textContent = `${next} / 6 단계`;
    }

    if (next === 5) {
      renderScoreCard();
      renderMarkdownPreview();
    }
    if (next === 6) {
      renderPptDeck();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  stepTabs.forEach((tab) => {
    tab.addEventListener("click", () => goToStep(tab.dataset.step));
  });

  document.querySelectorAll(".btn-next").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(btn.dataset.next));
  });

  document.querySelectorAll(".btn-prev").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(btn.dataset.prev));
  });

  document.getElementById("brand-home").addEventListener("click", (e) => {
    e.preventDefault();
    goToStep(1);
  });

  // Track buttons
  const trackBtns = document.querySelectorAll(".track-btn");
  const badgeTrack = document.getElementById("badge-track");
  const step1El = document.getElementById("track-step1");
  const step2El = document.getElementById("track-step2");
  const step3El = document.getElementById("track-step3");

  function renderTrack() {
    const info = TRACK_INFO[state.track] || TRACK_INFO.saas;
    badgeTrack.textContent = info.label;
    step1El.textContent = info.step1;
    step2El.textContent = info.step2;
    step3El.textContent = info.step3;
    trackBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.track === state.track);
    });
  }

  trackBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.track = btn.dataset.track;
      saveState();
      renderTrack();
    });
  });

  // Simulator
  const simFields = {
    price: document.getElementById("sim-price"),
    varRate: document.getElementById("sim-var-rate"),
    cac: document.getElementById("sim-cac"),
    fixed: document.getElementById("sim-fixed"),
    volume: document.getElementById("sim-volume"),
    cash: document.getElementById("sim-cash")
  };

  Object.entries(simFields).forEach(([key, el]) => {
    if (state.sim[key] !== undefined) el.value = state.sim[key];
    el.addEventListener("input", () => {
      state.sim[key] = Number(el.value) || 0;
      saveState();
      renderSimulator();
      renderScoreCard();
    });
  });

  function renderSimulator() {
    const { price, varRate, cac, fixed, volume, cash } = state.sim;
    const cm = price * (1 - varRate / 100);
    const netCm = cm - cac;
    const bepUnits = netCm > 0 ? Math.ceil(fixed / netCm) : null;
    const bepSales = bepUnits !== null ? bepUnits * price : null;
    const profit = netCm * volume - fixed;

    document.getElementById("res-cm").textContent = `${fmt(cm)} 원`;
    document.getElementById("res-net-cm").textContent = `${fmt(netCm)} 원`;
    document.getElementById("res-bep-units").textContent =
      bepUnits !== null ? `${fmt(bepUnits)} 건` : "도달 불가";
    document.getElementById("res-bep-sales").textContent =
      bepSales !== null ? `${fmt(bepSales)} 원` : "마진 부족";
    document.getElementById("res-profit").textContent = `${fmt(profit)} 원`;

    const bepText = bepUnits !== null ? `${fmt(bepUnits)} 건` : "마진 조정 필요";
    document.getElementById("hero-bep-units").textContent = bepText;
    document.getElementById("summary-bep-units").textContent = bepText;
    document.getElementById("hero-bep-sales").textContent =
      bepSales !== null ? `${fmt(bepSales)} 원` : "-";

    const runwayEl = document.getElementById("res-runway");
    const adviceEl = document.getElementById("res-advice");

    if (profit >= 0) {
      runwayEl.textContent = "흑자 구간 (소진 없음)";
      adviceEl.className = "advice-banner good";
      adviceEl.textContent = `목표 판매량(${fmt(volume)}건) 달성 시 월 ${fmt(profit)}원 흑자가 예상됩니다. 이제 고객 10명 인터뷰로 가격 수용도를 검증하세요.`;
    } else {
      const burn = Math.abs(profit);
      const months = cash > 0 ? (cash / burn).toFixed(1) : "0";
      runwayEl.textContent = `${months} 개월`;
      adviceEl.className = "advice-banner";
      if (netCm <= 0) {
        adviceEl.textContent = "건당 순기여이익이 0원 이하입니다. 객단가를 높이거나 변동비·CAC를 낮추기 전에는 판매량이 늘수록 적자가 커집니다.";
      } else {
        adviceEl.textContent = `현재 목표량 기준 월 ${fmt(burn)}원 적자(런웨이 약 ${months}개월)입니다. 월 ${fmt(bepUnits)}건 이상 판매 또는 고정비 축소가 필요합니다.`;
      }
    }
  }

  // Canvas
  const canvasFields = {
    name: document.getElementById("cv-name"),
    who: document.getElementById("cv-who"),
    problem: document.getElementById("cv-problem"),
    solution: document.getElementById("cv-solution"),
    revenue: document.getElementById("cv-revenue"),
    hypothesis: document.getElementById("cv-hypothesis")
  };

  Object.entries(canvasFields).forEach(([key, el]) => {
    el.value = state.canvas[key] || "";
    el.addEventListener("input", () => {
      state.canvas[key] = el.value;
      saveState();
      renderScoreCard();
    });
  });

  // Checklist
  const checkInputs = document.querySelectorAll('#checklist-items input[type="checkbox"]');
  function renderChecklist() {
    let done = 0;
    checkInputs.forEach((cb) => {
      cb.checked = Boolean(state.checks[cb.dataset.key]);
      if (cb.checked) done += 1;
    });
    const total = checkInputs.length;
    const pct = Math.round((done / total) * 100);
    document.getElementById("check-summary").textContent = `${done} / ${total} 완료`;
    document.getElementById("hero-check-progress").textContent = `${done}/${total}`;
    document.getElementById("check-bar").style.width = `${pct}%`;
  }

  checkInputs.forEach((cb) => {
    cb.addEventListener("change", () => {
      state.checks[cb.dataset.key] = cb.checked;
      saveState();
      renderChecklist();
      renderScoreCard();
      if (state.step === 5) renderMarkdownPreview();
    });
  });

  // 100-Point Business Plan Scoring Engine
  function evaluateBusinessPlan() {
    const c = state.canvas;
    const s = state.sim;
    const varCost = s.price * (s.varRate / 100);
    const netCm = s.price - varCost - s.cac;
    const bepUnits = netCm > 0 ? Math.ceil(s.fixed / netCm) : null;
    const profit = netCm * s.volume - s.fixed;
    const runwayMonths = profit < 0 && s.cash > 0 ? s.cash / Math.abs(profit) : 99;
    const doneCount = Array.from(checkInputs).filter((cb) => cb.checked).length;

    const tips = [];

    // 1. Problem & Customer (25)
    let pScore = 0;
    const whoLen = (c.who || "").trim().length;
    const probLen = (c.problem || "").trim().length;
    if (whoLen >= 12) pScore += 10;
    else if (whoLen >= 4) {
      pScore += 5;
      tips.push({ text: "타겟 고객을 업종·규모까지 더 구체화하면 +5점", step: 3 });
    } else {
      tips.push({ text: "핵심 타겟 고객을 입력해 주세요 (+10점)", step: 3 });
    }

    if (probLen >= 20) {
      pScore += 11;
      if (/\d/.test(c.problem)) pScore += 4;
      else tips.push({ text: "고객 문제에 시간·비용 손실 숫자를 넣으면 +4점", step: 3 });
    } else if (probLen >= 5) {
      pScore += 6;
      tips.push({ text: "고객 불편·손실을 20자 이상 구체화하면 최대 +9점", step: 3 });
    } else {
      tips.push({ text: "고객이 겪는 문제를 입력해 주세요 (+15점)", step: 3 });
    }

    // 2. Solution & MVP (25)
    let sScore = 0;
    if ((c.name || "").trim().length >= 2) sScore += 5;
    else tips.push({ text: "프로젝트 가칭을 입력하면 +5점", step: 3 });

    const solLen = (c.solution || "").trim().length;
    if (solLen >= 20) sScore += 12;
    else if (solLen >= 5) {
      sScore += 6;
      tips.push({ text: "핵심 해결책과 2주 MVP 범위를 더 구체화하면 +6점", step: 3 });
    } else {
      tips.push({ text: "핵심 해결책 및 MVP 범위를 입력해 주세요 (+12점)", step: 3 });
    }

    const hypLen = (c.hypothesis || "").trim().length;
    if (hypLen >= 15 && /\d/.test(c.hypothesis)) sScore += 8;
    else if (hypLen >= 5) {
      sScore += 4;
      tips.push({ text: "검증 가설에 목표 숫자(예: 10명 중 3명)를 넣으면 +4점", step: 3 });
    } else {
      tips.push({ text: "이번 주 검증할 핵심 가설을 입력해 주세요 (+8점)", step: 3 });
    }

    // 3. Revenue & Unit Economics (25)
    let rScore = 0;
    if ((c.revenue || "").trim().length >= 5) rScore += 5;
    else tips.push({ text: "과금 모델과 목표 가격을 입력하면 +5점", step: 3 });

    if (netCm > 0) rScore += 10;
    else tips.push({ text: "건당 순기여이익이 0원 이하입니다. 객단가·CAC를 조정하세요 (+10점)", step: 2 });

    if (bepUnits !== null && (profit >= 0 || runwayMonths >= 6)) rScore += 10;
    else if (bepUnits !== null) {
      rScore += 5;
      tips.push({ text: "목표 판매량 흑자 전환 또는 런웨이 6개월 이상 확보 시 +5점", step: 2 });
    } else {
      tips.push({ text: "손익분기점(BEP) 도달이 가능한 구조로 수치를 조정하세요 (+10점)", step: 2 });
    }

    // 4. Execution & Evidence (25)
    const eScore = Math.round((doneCount / checkInputs.length) * 25);
    if (doneCount < checkInputs.length) {
      tips.push({ text: `실행 체크리스트 ${checkInputs.length - doneCount}개 항목을 완료하면 최대 +${25 - eScore}점`, step: 5 });
    }

    const total = pScore + sScore + rScore + eScore;
    let grade = "C등급 · 초안 보강 필요";
    if (total >= 90) grade = "S등급 · 제출·발표 추천";
    else if (total >= 75) grade = "A등급 · 보완 후 제출 적합";
    else if (total >= 55) grade = "B등급 · 검증·수치 보강 필요";

    return {
      total,
      grade,
      categories: [
        { name: "문제·고객", score: pScore, max: 25 },
        { name: "해결책·MVP", score: sScore, max: 25 },
        { name: "수익·BEP", score: rScore, max: 25 },
        { name: "실행·근거", score: eScore, max: 25 }
      ],
      tips: tips.slice(0, 4)
    };
  }

  function renderScoreCard() {
    const res = evaluateBusinessPlan();
    const topScoreEl = document.getElementById("top-score");
    if (topScoreEl) topScoreEl.textContent = `${res.total}/100`;

    const totalEl = document.getElementById("score-total");
    const gradeEl = document.getElementById("score-grade");
    const barsEl = document.getElementById("score-bars");
    const tipsEl = document.getElementById("score-tips");
    if (!totalEl || !barsEl || !tipsEl) return;

    totalEl.textContent = res.total;
    gradeEl.textContent = res.grade;

    barsEl.innerHTML = res.categories
      .map((cat) => {
        const pct = Math.round((cat.score / cat.max) * 100);
        return `
        <div class="score-bar-item">
          <div class="score-bar-top">
            <span>${escapeHtml(cat.name)}</span>
            <span>${cat.score} / ${cat.max}</span>
          </div>
          <div class="score-bar-track">
            <div class="score-bar-fill" style="width:${pct}%"></div>
          </div>
        </div>`;
      })
      .join("");

    const tipsWrap = tipsEl.parentElement;
    if (res.tips.length === 0) {
      tipsWrap.classList.add("all-good");
      tipsEl.innerHTML = "<li>모든 평가 항목이 100점 만점 기준을 충족했습니다. 이제 6단계 PPT 발표자료로 넘어가세요!</li>";
    } else {
      tipsWrap.classList.remove("all-good");
      tipsEl.innerHTML = res.tips
        .map(
          (t) =>
            `<li>${escapeHtml(t.text)} <button type="button" data-jump="${t.step}">${t.step}단계로 이동</button></li>`
        )
        .join("");
      tipsEl.querySelectorAll("button[data-jump]").forEach((btn) => {
        btn.addEventListener("click", () => goToStep(btn.dataset.jump));
      });
    }
  }

  // Full Business Plan Markdown Auto-Generator
  function getPlanData() {
    const info = TRACK_INFO[state.track] || TRACK_INFO.saas;
    const c = state.canvas;
    const s = state.sim;
    const varCost = s.price * (s.varRate / 100);
    const cm = s.price - varCost;
    const netCm = cm - s.cac;
    const bepUnits = netCm > 0 ? Math.ceil(s.fixed / netCm) : null;
    const bepSales = bepUnits !== null ? bepUnits * s.price : null;
    const monthlySales = s.price * s.volume;
    const monthlyProfit = netCm * s.volume - s.fixed;
    const runway =
      monthlyProfit >= 0
        ? "흑자 구간 (자금 소진 없음)"
        : s.cash > 0 && monthlyProfit < 0
          ? `약 ${(s.cash / Math.abs(monthlyProfit)).toFixed(1)}개월`
          : "0개월 (자금 보충 필요)";

    const fundingByTrack = {
      saas: "예비창업패키지·초기창업패키지(정부출연금) → 유료 베타 고객 10명 확보 → TIPS·시드 투자",
      commerce: "소량 크라우드펀딩(사전 수요 검증) → 소진공·중진공 운전자금 → 수출바우처·브랜드 확장",
      local: "소상공인 정책자금·지역신보 보증 → 단골 정기권·픽업 정착 → 로컬크리에이터 지원사업",
      rnd: "디딤돌 R&D·TIPS(연구개발 자금) → 수요기업 도입의향서(LOI) 확보 → 기보 기술보증·시리즈A"
    };

    const checklistRows = Array.from(checkInputs).map((cb) => {
      const label = cb.parentElement.textContent.trim();
      return { done: cb.checked, label };
    });

    return {
      title: c.name.trim() || "신규 창업 프로젝트 사업계획서 (초안)",
      trackLabel: info.label,
      step1: info.step1,
      step2: info.step2,
      step3: info.step3,
      fundingPath: fundingByTrack[state.track] || fundingByTrack.saas,
      who: c.who.trim() || "(3단계 캔버스에서 핵심 타겟 고객을 입력해 주세요)",
      problem: c.problem.trim() || "(3단계 캔버스에서 고객의 구체적 불편과 시간·비용 손실을 입력해 주세요)",
      solution: c.solution.trim() || "(3단계 캔버스에서 핵심 해결책 및 2주 MVP 범위를 입력해 주세요)",
      revenue: c.revenue.trim() || `평균 객단가 ${fmt(s.price)}원 기반 과금 모델`,
      hypothesis: c.hypothesis.trim() || "(3단계 캔버스에서 이번 주 검증할 핵심 가설을 입력해 주세요)",
      s,
      varCost,
      cm,
      netCm,
      bepUnits,
      bepSales,
      monthlySales,
      monthlyProfit,
      runway,
      checklistRows
    };
  }

  function buildMarkdown() {
    const d = getPlanData();
    const y1Sales = d.monthlySales * 12;
    const y1Profit = d.monthlyProfit * 12;

    const checkLines = d.checklistRows
      .map((r) => `| ${r.label} | ${r.done ? "완료" : "진행 예정"} |`)
      .join("\n");

    return [
      `# ${d.title}`,
      "",
      `> **작성 트랙**: ${d.trackLabel} · **작성 기준**: 런치패스(LaunchPath) 시뮬레이터 및 캔버스 자동 생성본`,
      "",
      "---",
      "",
      "## 1. 사업 개요 (Executive Summary)",
      `- **프로젝트명**: ${d.title}`,
      `- **핵심 타겟 고객**: ${d.who}`,
      `- **제공 가치 및 해결책**: ${d.solution}`,
      `- **수익 모델**: ${d.revenue}`,
      "",
      "## 2. 문제 인식 (Problem)",
      `- **고객이 겪는 핵심 불편·손실**: ${d.problem}`,
      `- **트랙별 검증 주안점**: ${d.step1}`,
      "- **확인 필요 사항**: 인터뷰 10건 이상을 통해 실제 불편 빈도와 지불 의사를 수치로 증빙해야 합니다.",
      "",
      "## 3. 해결 방안 및 2주 MVP (Solution)",
      `- **핵심 솔루션**: ${d.solution}`,
      `- **MVP 실행 원칙**: ${d.step2}`,
      `- **이번 주 검증 가설**: ${d.hypothesis}`,
      "",
      "## 4. 단위경제 및 손익분기점 분석 (Unit Economics)",
      "| 항목 | 수치 | 산출 기준 |",
      "|---|---:|---|",
      `| 평균 객단가 / 월 구독료 | ${fmt(d.s.price)}원 | 입력값 |`,
      `| 건당 변동비 | ${fmt(d.varCost)}원 | 변동비율 ${d.s.varRate}% 적용 |`,
      `| 건당 공헌이익 (CAC 차감 전) | ${fmt(d.cm)}원 | 객단가 - 변동비 |`,
      `| 고객획득비용 (CAC) | ${fmt(d.s.cac)}원 | 입력값 |`,
      `| 건당 순기여이익 | ${fmt(d.netCm)}원 | 공헌이익 - CAC |`,
      `| 월 고정비 (임차료·인건비·4대보험 등) | ${fmt(d.s.fixed)}원 | 입력값 |`,
      `| **월 손익분기점 (BEP)** | **${d.bepUnits !== null ? `${fmt(d.bepUnits)}건 (${fmt(d.bepSales)}원)` : "도달 불가"}** | 고정비 ÷ 건당 순기여이익 |`,
      `| 목표 판매량(${fmt(d.s.volume)}건) 기준 월 매출 | ${fmt(d.monthlySales)}원 | 객단가 × 목표 건수 |`,
      `| 목표 판매량 기준 월 영업손익 | ${fmt(d.monthlyProfit)}원 | (순기여이익 × 목표 건수) - 고정비 |`,
      `| 가용 자금(${fmt(d.s.cash)}원) 기준 런웨이 | ${d.runway} | 적자 시 가용자금 ÷ 월 순소진액 |`,
      "",
      "### 간이 연간 추정 (시뮬레이터 목표 유지 가정)",
      `- **연간 예상 매출**: ${fmt(y1Sales)}원 (${fmt(d.s.price)}원 × ${fmt(d.s.volume)}건 × 12개월)`,
      `- **연간 예상 영업손익**: ${fmt(y1Profit)}원 *(실제 전환율·계절성 검증 전 가정치)*`,
      "",
      "## 5. 자금 조달 및 성장 전략",
      `- **추천 자금 경로**: ${d.fundingPath}`,
      `- **실행 연결**: ${d.step3}`,
      "",
      "## 6. 런칭·제출 전 실행 체크리스트",
      "| 점검 항목 | 상태 |",
      "|---|---|",
      checkLines
    ].join("\n");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function renderPlanPreview() {
    const mdEl = document.getElementById("md-preview");
    const htmlEl = document.getElementById("plan-rendered");
    if (mdEl) mdEl.textContent = buildMarkdown();
    if (!htmlEl) return;

    const d = getPlanData();
    const y1Sales = d.monthlySales * 12;
    const y1Profit = d.monthlyProfit * 12;
    const checkRowsHtml = d.checklistRows
      .map(
        (r) =>
          `<tr><td>${escapeHtml(r.label)}</td><td><strong>${r.done ? "완료" : "진행 예정"}</strong></td></tr>`
      )
      .join("");

    htmlEl.innerHTML = `
      <h1>${escapeHtml(d.title)}</h1>
      <p><strong>선택 트랙:</strong> ${escapeHtml(d.trackLabel)}</p>
      <h2>1. 사업 개요</h2>
      <ul>
        <li><strong>타겟 고객:</strong> ${escapeHtml(d.who)}</li>
        <li><strong>핵심 해결책:</strong> ${escapeHtml(d.solution)}</li>
        <li><strong>수익 모델:</strong> ${escapeHtml(d.revenue)}</li>
      </ul>
      <h2>2. 문제 인식</h2>
      <p>${escapeHtml(d.problem)}</p>
      <h2>3. 해결 방안 및 검증 가설</h2>
      <p><strong>MVP 방향:</strong> ${escapeHtml(d.step2)}</p>
      <p><strong>이번 주 검증 가설:</strong> ${escapeHtml(d.hypothesis)}</p>
      <h2>4. 단위경제 및 손익분기점(BEP) 요약</h2>
      <table>
        <thead><tr><th>항목</th><th>수치</th></tr></thead>
        <tbody>
          <tr><td>평균 객단가</td><td>${fmt(d.s.price)}원 (변동비 ${d.s.varRate}%, CAC ${fmt(d.s.cac)}원)</td></tr>
          <tr><td>건당 순기여이익</td><td>${fmt(d.netCm)}원</td></tr>
          <tr><td>월 고정비</td><td>${fmt(d.s.fixed)}원</td></tr>
          <tr><td><strong>월 손익분기점 (BEP)</strong></td><td><strong>${d.bepUnits !== null ? `${fmt(d.bepUnits)}건 (${fmt(d.bepSales)}원)` : "도달 불가"}</strong></td></tr>
          <tr><td>목표(${fmt(d.s.volume)}건) 기준 월 영업손익</td><td>${fmt(d.monthlyProfit)}원 (런웨이: ${escapeHtml(d.runway)})</td></tr>
          <tr><td>연간 환산 추정 매출 / 손익</td><td>${fmt(y1Sales)}원 / ${fmt(y1Profit)}원</td></tr>
        </tbody>
      </table>
      <h2>5. 추천 자금 경로</h2>
      <p>${escapeHtml(d.fundingPath)}</p>
      <h2>6. 실행 체크리스트 현황</h2>
      <table>
        <thead><tr><th>점검 항목</th><th>상태</th></tr></thead>
        <tbody>${checkRowsHtml}</tbody>
      </table>
    `;
  }

  function renderMarkdownPreview() {
    renderPlanPreview();
  }

  // Preview mode toggle (Document vs Markdown)
  document.querySelectorAll(".preview-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const mode = tab.dataset.mode;
      document.querySelectorAll(".preview-tab").forEach((t) => {
        t.classList.toggle("active", t.dataset.mode === mode);
      });
      document.getElementById("plan-rendered").classList.toggle("hidden", mode !== "rendered");
      document.getElementById("md-preview").classList.toggle("hidden", mode !== "markdown");
    });
  });

  document.getElementById("btn-print-pdf").addEventListener("click", () => {
    window.print();
  });

  function downloadMarkdown() {
    const md = buildMarkdown();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "launchpath-plan.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  document.getElementById("btn-copy-md").addEventListener("click", async () => {
    const md = buildMarkdown();
    const statusEl = document.getElementById("copy-status");
    try {
      await navigator.clipboard.writeText(md);
      statusEl.textContent = "마크다운을 클립보드에 복사했습니다.";
    } catch {
      statusEl.textContent = "브라우저 권한으로 인해 '.md 파일 다운로드'를 이용해 주세요.";
    }
    setTimeout(() => {
      statusEl.textContent = "";
    }, 3000);
  });

  document.getElementById("btn-export-md").addEventListener("click", downloadMarkdown);
  document.getElementById("btn-export-md-step5").addEventListener("click", downloadMarkdown);

  document.getElementById("btn-reset-canvas").addEventListener("click", () => {
    Object.keys(canvasFields).forEach((k) => {
      state.canvas[k] = "";
      canvasFields[k].value = "";
    });
    saveState();
  });

  // Step 6: PPT Pitch Deck Generator (10 slides derived from Markdown Business Plan)
  let currentSlideIdx = 0;

  function buildPptSlides() {
    const d = getPlanData();
    const y1Sales = d.monthlySales * 12;
    const y1Profit = d.monthlyProfit * 12;
    const doneCount = d.checklistRows.filter((r) => r.done).length;
    const bepSummary = d.bepUnits !== null ? `${fmt(d.bepUnits)}건 (${fmt(d.bepSales)}원)` : "마진 조정 필요";

    return [
      {
        layout: "cover",
        dark: true,
        tag: "01 · EXECUTIVE COVER",
        title: d.title,
        subtitle: d.solution,
        stats: [
          { label: "창업 트랙", value: d.trackLabel },
          { label: "타겟 고객", value: d.who },
          { label: "월 손익분기점(BEP)", value: bepSummary }
        ],
        bullets: [
          `선택 트랙: ${d.trackLabel}`,
          `핵심 타겟 고객: ${d.who}`,
          `제공 가치: ${d.solution}`,
          `수익 모델: ${d.revenue}`
        ],
        notes: "발표 시작: 우리 서비스가 누구의 어떤 문제를 해결하는지 20초 안에 핵심만 전달하세요."
      },
      {
        layout: "split",
        tag: "02 · PROBLEM",
        title: "고객이 겪는 구체적 손실과 불편",
        kicker: "CORE PAIN POINT",
        callout: d.problem,
        calloutFoot: "인터뷰 10건 이상으로 불편 빈도·비용 손실 정량화",
        bullets: [
          `트랙별 검증 포인트: ${d.step1}`,
          "기존 대안(수기·엑셀·외주) 사용 시 반복적인 시간·비용 손실 발생",
          "실제 지불 의사와 단순 호감을 구분해 문제의 시급성 입증"
        ],
        notes: "심사위원이 가장 먼저 보는 부분입니다. 고객의 시간/비용 손실을 구체적 숫자로 말하세요."
      },
      {
        layout: "split",
        tag: "03 · TARGET MARKET",
        title: "초기 진입 시장과 1차 타겟 고객",
        kicker: "BEACHHEAD MARKET",
        callout: d.who,
        calloutFoot: "거대 글로벌 수치 대신 국내 타겟 사업체·고객 수 × 객단가 산식 적용",
        bullets: [
          "초기 10명 확보 채널: 광고 집행 전 커뮤니티·콜드메일·현장 방문 우선 실행",
          "사용자와 비용 지불자가 다를 경우 지불 결정자의 구매 동기를 분리 설계",
          "KOSIS 국가통계포털 기준연도 및 원문 출처를 근거로 시장 규모 제시"
        ],
        notes: "거대한 전체 시장(TAM)보다 당장 3개월 안에 만날 수 있는 1차 고객군을 강조하세요."
      },
      {
        layout: "split",
        tag: "04 · SOLUTION & MVP",
        title: "핵심 솔루션 및 2주 실행 MVP",
        kicker: "2-WEEK MVP",
        callout: d.solution,
        calloutFoot: `트랙 전략: ${d.step2}`,
        bullets: [
          "완벽한 개발 전 랜딩페이지·노코드 프로토타입으로 지불 의사 먼저 검증",
          "구두 칭찬(“좋네요”)이 아닌 사전예약·파일럿 유료 결제로 수요 확인",
          "기존 대안 대비 절감되는 시간·비용을 단일 핵심 지표로 제시"
        ],
        notes: "기술 자랑보다 고객의 문제가 2주 안에 어떻게 해결되는지 화면/흐름 중심으로 설명하세요."
      },
      {
        layout: "kpi",
        tag: "05 · REVENUE MODEL",
        title: "과금 구조 및 건당 단위경제(Unit Economics)",
        kpis: [
          { label: "평균 객단가 / 구독료", value: `${fmt(d.s.price)}원`, sub: d.revenue, accent: false },
          { label: "변동비율 · 건당 변동비", value: `${d.s.varRate}%`, sub: `건당 ${fmt(d.varCost)}원 차감`, accent: false },
          { label: "건당 공헌이익 (CAC 전)", value: `${fmt(d.cm)}원`, sub: "객단가 - 변동비", accent: false },
          { label: "건당 순기여이익 (CAC 후)", value: `${fmt(d.netCm)}원`, sub: `CAC ${fmt(d.s.cac)}원 반영`, accent: true }
        ],
        bottomNote: d.netCm > 0
          ? `1건 판매 시 마케팅비(CAC)를 제외하고도 ${fmt(d.netCm)}원의 순기여이익이 남는 구조입니다.`
          : "건당 순기여이익이 0원 이하입니다. 객단가 상향 또는 변동비·CAC 절감이 필요합니다.",
        bullets: [
          `과금 모델: ${d.revenue}`,
          `평균 객단가: ${fmt(d.s.price)}원 / 변동비율: ${d.s.varRate}%`,
          `건당 공헌이익: ${fmt(d.cm)}원 / CAC: ${fmt(d.s.cac)}원`,
          `건당 순기여이익: ${fmt(d.netCm)}원`
        ],
        notes: "객단가에서 원가·수수료·마케팅비를 빼고도 건당 이익이 남는 구조임을 명확히 보여주세요."
      },
      {
        layout: "kpi",
        tag: "06 · BREAK-EVEN POINT",
        title: "월 고정비 및 손익분기점(BEP) 분석",
        kpis: [
          { label: "월 고정비 (4대보험·임차료 포함)", value: `${fmt(d.s.fixed)}원`, sub: "고정 지출 합계", accent: false },
          { label: "월 손익분기점 (BEP)", value: bepSummary, sub: "고정비 ÷ 건당 순기여이익", accent: true },
          { label: `목표(${fmt(d.s.volume)}건) 기준 월 매출`, value: `${fmt(d.monthlySales)}원`, sub: "객단가 × 목표 판매량", accent: false },
          { label: "목표 기준 월 영업손익", value: `${fmt(d.monthlyProfit)}원`, sub: d.monthlyProfit >= 0 ? "흑자 달성 구간" : "추가 판매·비용 조정 필요", accent: d.monthlyProfit >= 0 }
        ],
        bottomNote: `목표 판매량(${fmt(d.s.volume)}건) 달성 시 월 영업손익은 ${fmt(d.monthlyProfit)}원입니다.`,
        bullets: [
          `월 고정비: ${fmt(d.s.fixed)}원`,
          `월 손익분기점(BEP): ${bepSummary}`,
          `목표 기준 월 매출: ${fmt(d.monthlySales)}원 / 영업손익: ${fmt(d.monthlyProfit)}원`
        ],
        notes: "4대보험과 고정비를 현실적으로 반영했을 때 몇 건을 팔아야 흑자 전환되는지 제시하세요."
      },
      {
        layout: "kpi",
        tag: "07 · FINANCIAL PROJECTION",
        title: "연간 추정 손익 및 자금 런웨이",
        kpis: [
          { label: "연간 환산 추정 매출", value: `${fmt(y1Sales)}원`, sub: "목표 판매량 12개월 유지 가정", accent: true },
          { label: "연간 환산 추정 영업손익", value: `${fmt(y1Profit)}원`, sub: "전환율·계절성 검증 전 추정치", accent: false },
          { label: "현재 가용 초기 자금", value: `${fmt(d.s.cash)}원`, sub: "초기 투입 가능 현금", accent: false },
          { label: "예상 런웨이", value: d.runway, sub: "적자 시 가용자금 ÷ 월 순소진액", accent: true }
        ],
        bottomNote: "추정 수치는 실제 고객 인터뷰 및 파일럿 전환율 데이터로 매주 보정합니다.",
        bullets: [
          `연간 환산 추정 매출: ${fmt(y1Sales)}원`,
          `연간 환산 추정 영업손익: ${fmt(y1Profit)}원`,
          `가용 초기 자금: ${fmt(d.s.cash)}원 / 런웨이: ${d.runway}`
        ],
        notes: "초기 자금으로 몇 개월을 버틸 수 있는지, 적자 구간에서 무엇을 줄일지 함께 설명하세요."
      },
      {
        layout: "roadmap",
        tag: "08 · FUNDING ROADMAP",
        title: "트랙 맞춤 자금 조달 및 성장 로드맵",
        stages: [
          { badge: "STAGE 1 · 검증", title: "초기 수요·단위경제 입증", desc: "고객 10명 인터뷰 및 2주 MVP 유료/사전예약 테스트로 지불 의사 증빙" },
          { badge: "STAGE 2 · 자금 확보", title: "트랙별 적정 자금 조달", desc: d.fundingPath },
          { badge: "STAGE 3 · 스케일업", title: "실행 및 재무 고도화", desc: d.step3 }
        ],
        bottomNote: "K-Startup·기업마당 공고 원문에서 자부담 비율, 정산 규정, 중복수혜 제한을 반드시 대조합니다.",
        bullets: [
          `추천 자금 경로: ${d.fundingPath}`,
          `실행 연결 전략: ${d.step3}`,
          "K-Startup·기업마당 공고 자격 및 중복수혜 제한 확인"
        ],
        notes: "내 업종과 매출 단계에 왜 이 자금(지원사업/융자/투자)이 가장 적합한지 근거를 설명하세요."
      },
      {
        layout: "split",
        tag: "09 · VALIDATION & ACTION",
        title: "이번 주 검증 가설 및 실행 체크리스트",
        kicker: "WEEKLY HYPOTHESIS",
        callout: d.hypothesis,
        calloutFoot: `실행 체크리스트 진행률: ${doneCount} / ${d.checklistRows.length} 완료`,
        bullets: [
          "KOSIS 국가통계포털 출처·기준연도 및 국가법령정보센터 인허가 대조",
          "지원할 공고의 자격·제외 대상·자부담 비율 원문 확인",
          "멘토·제3자 3분 피드백으로 핵심 전달력 최종 점검"
        ],
        notes: "계획서 작성에서 끝나지 않고 이번 주 바로 실행할 행동과 측정 지표를 보여주세요."
      },
      {
        layout: "closing",
        dark: true,
        tag: "10 · CLOSING & Q&A",
        title: "감사합니다. 질의응답을 시작하겠습니다.",
        subtitle: `${d.title} · ${d.trackLabel}`,
        pills: [
          `월 BEP ${d.bepUnits !== null ? `${fmt(d.bepUnits)}건` : "마진 조정"}`,
          `가용 자금 ${fmt(d.s.cash)}원`,
          `실행 체크 ${doneCount}/${d.checklistRows.length} 완료`
        ],
        bullets: [
          `프로젝트: ${d.title} (${d.trackLabel})`,
          `핵심 목표: 월 BEP ${d.bepUnits !== null ? `${fmt(d.bepUnits)}건` : "마진 조정"} 돌파`,
          "감사합니다. 질문 받겠습니다."
        ],
        notes: "마지막 장에서는 핵심 숫자 1개(월 BEP 건수 또는 목표 매출)를 다시 강조하며 마무리하세요."
      }
    ];
  }

  function renderSlideBody(slide) {
    if (slide.layout === "cover") {
      const statsHtml = (slide.stats || [])
        .map(
          (st) => `
          <div class="slide-cover-stat">
            <span>${escapeHtml(st.label)}</span>
            <strong>${escapeHtml(st.value)}</strong>
          </div>`
        )
        .join("");
      return `
        <div class="slide-cover-wrap">
          <div>
            <span class="slide-cover-pill">${escapeHtml(slide.stats?.[0]?.value || "사업계획서")}</span>
            <h3 class="slide-cover-title">${escapeHtml(slide.title)}</h3>
            <p class="slide-cover-sub">${escapeHtml(slide.subtitle)}</p>
          </div>
          <div class="slide-cover-panel">${statsHtml}</div>
        </div>`;
    }

    if (slide.layout === "split") {
      const cardsHtml = (slide.bullets || [])
        .map(
          (b, idx) => `
          <div class="slide-item-card">
            <span class="slide-item-num">0${idx + 1}</span>
            <p>${escapeHtml(b)}</p>
          </div>`
        )
        .join("");
      return `
        <h3>${escapeHtml(slide.title)}</h3>
        <div class="slide-split-grid">
          <div class="slide-callout-box">
            <span class="callout-kicker">${escapeHtml(slide.kicker)}</span>
            <p class="callout-main">${escapeHtml(slide.callout)}</p>
            <span class="callout-foot">${escapeHtml(slide.calloutFoot)}</span>
          </div>
          <div class="slide-card-stack">${cardsHtml}</div>
        </div>`;
    }

    if (slide.layout === "kpi") {
      const kpiHtml = (slide.kpis || [])
        .map(
          (k) => `
          <div class="slide-kpi-card ${k.accent ? "accent" : ""}">
            <span>${escapeHtml(k.label)}</span>
            <strong>${escapeHtml(k.value)}</strong>
            <small>${escapeHtml(k.sub)}</small>
          </div>`
        )
        .join("");
      return `
        <h3>${escapeHtml(slide.title)}</h3>
        <div class="slide-kpi-grid">${kpiHtml}</div>
        <div class="slide-bottom-note">${escapeHtml(slide.bottomNote)}</div>`;
    }

    if (slide.layout === "roadmap") {
      const stagesHtml = (slide.stages || [])
        .map(
          (st) => `
          <div class="slide-stage-card">
            <span class="slide-stage-badge">${escapeHtml(st.badge)}</span>
            <h4>${escapeHtml(st.title)}</h4>
            <p>${escapeHtml(st.desc)}</p>
          </div>`
        )
        .join("");
      return `
        <h3>${escapeHtml(slide.title)}</h3>
        <div class="slide-roadmap-grid">${stagesHtml}</div>
        <div class="slide-bottom-note">${escapeHtml(slide.bottomNote)}</div>`;
    }

    if (slide.layout === "closing") {
      const pillsHtml = (slide.pills || [])
        .map((p) => `<span class="slide-closing-pill">${escapeHtml(p)}</span>`)
        .join("");
      return `
        <div class="slide-closing-wrap">
          <span class="slide-cover-pill">THANK YOU · Q&amp;A</span>
          <h3 class="slide-cover-title">${escapeHtml(slide.title)}</h3>
          <p class="slide-cover-sub">${escapeHtml(slide.subtitle)}</p>
          <div class="slide-closing-pills">${pillsHtml}</div>
        </div>`;
    }

    return `<h3>${escapeHtml(slide.title)}</h3>`;
  }

  function renderPptDeck() {
    const slides = buildPptSlides();
    if (currentSlideIdx >= slides.length) currentSlideIdx = slides.length - 1;
    if (currentSlideIdx < 0) currentSlideIdx = 0;

    const d = getPlanData();
    const slide = slides[currentSlideIdx];
    const stageEl = document.getElementById("ppt-stage");

    stageEl.classList.toggle("is-dark", Boolean(slide.dark));
    document.getElementById("slide-tag").textContent = slide.tag;
    document.getElementById("slide-counter").textContent = `${currentSlideIdx + 1} / ${slides.length}`;
    document.getElementById("slide-nav-label").textContent = `${currentSlideIdx + 1} / ${slides.length}`;
    document.getElementById("slide-body").innerHTML = renderSlideBody(slide);
    document.getElementById("slide-track-label").textContent = `${d.title} · ${d.trackLabel}`;
    document.getElementById("slide-notes").textContent = slide.notes;

    const thumbsEl = document.getElementById("ppt-thumbs");
    thumbsEl.innerHTML = slides
      .map(
        (s, i) => `
      <button type="button" class="thumb-btn ${i === currentSlideIdx ? "active" : ""}" data-slide="${i}">
        <span class="thumb-num">${i + 1}</span>
        <span>${escapeHtml(s.tag.replace(/^\d+\s*·\s*/, ""))}</span>
      </button>`
      )
      .join("");

    thumbsEl.querySelectorAll(".thumb-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentSlideIdx = Number(btn.dataset.slide);
        renderPptDeck();
      });
    });
  }

  document.getElementById("btn-slide-prev").addEventListener("click", () => {
    if (currentSlideIdx > 0) {
      currentSlideIdx -= 1;
      renderPptDeck();
    }
  });

  document.getElementById("btn-slide-next").addEventListener("click", () => {
    const total = buildPptSlides().length;
    if (currentSlideIdx < total - 1) {
      currentSlideIdx += 1;
      renderPptDeck();
    }
  });

  document.getElementById("btn-download-pptx").addEventListener("click", () => {
    const slides = buildPptSlides();
    if (typeof window.exportBusinessPlanPptx === "function") {
      window.exportBusinessPlanPptx(slides, "launchpath-business-plan.pptx");
    }
  });

  document.getElementById("btn-ppt-fullscreen").addEventListener("click", () => {
    const stage = document.getElementById("ppt-stage");
    if (stage && stage.requestFullscreen) {
      stage.requestFullscreen().catch(() => {});
    }
  });

  // Step 4: Recent K-Startup Recruiting Notices (Observed 2026-12-02)
  const RECENT_NOTICES = [
    { cat: "biz", catLabel: "사업화·오픈이노베이션", title: "2026년 초기창업패키지 헥토파이낸셜 오픈이노베이션 밋업 참가기업 모집공고", org: "씨엔티테크(주)", reg: "2026-11-30", end: "2026-12-14", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179911" },
    { cat: "biz", catLabel: "사업화·오픈이노베이션", title: "[부산대학교병원] 2026년 의료·헬스케어 스타트업 인큐베이터 기술닥터 프로그램 모집", org: "부산대학교병원", reg: "2026-11-30", end: "2026-12-11", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179918" },
    { cat: "biz", catLabel: "사업화·오픈이노베이션", title: "2027. 마을·청년 공유 플랫폼 어썸332st 카페 창업팀 모집", org: "중원유스센터", reg: "2026-11-30", end: "2026-12-11", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179923" },
    { cat: "biz", catLabel: "사업화·오픈이노베이션", title: "여주(인천)휴게소 청년창업매장 입점자 모집공고", org: "한국도로공사", reg: "2026-11-27", end: "2026-12-07", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179909" },
    { cat: "space", catLabel: "입주·공간", title: "2027년 창업혁신공간 남서부권(안양) 신규 입주기업 모집", org: "경기도경제과학진흥원", reg: "2026-11-30", end: "2027-01-03", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179920" },
    { cat: "space", catLabel: "입주·공간", title: "2027년 DDM 청년창업센터 유니콘 신규 입주기업 모집", org: "광운대학교산학협력단", reg: "2026-11-30", end: "2026-12-11", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179916" },
    { cat: "space", catLabel: "입주·공간", title: "2026년 「스마트제조창업 팩토리관」 입주기업 추가 모집 공고", org: "충북테크노파크", reg: "2026-11-30", end: "2026-12-31", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179921" },
    { cat: "space", catLabel: "입주·공간", title: "2026년 한국외대 창업보육센터 입주기업 모집 공고", org: "한국외대연구산학협력단", reg: "2026-11-30", end: "2026-12-06", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179919" },
    { cat: "space", catLabel: "입주·공간", title: "대구콘텐츠기업지원센터 2026년 4차 입주기업 모집", org: "대구디지털혁신진흥원", reg: "2026-11-30", end: "2026-12-09", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179915" },
    { cat: "space", catLabel: "입주·공간", title: "춘천시 1인 창조기업 지원센터 입주기업 모집 공고 (11월)", org: "춘천시1인창조기업지원센터", reg: "2026-11-27", end: "2026-12-07", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179897" },
    { cat: "space", catLabel: "입주·공간", title: "2026 SVC Seoul 멤버십(확장형) 모집공고", org: "창업진흥원", reg: "-", end: "2026-12-11", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=178802" },
    { cat: "event", catLabel: "네트워킹·상담·행사", title: "[행사] 취·창업 통합 네트워킹 행사 「2026 나루 Chat」", org: "마포청년창업취업지원센터", reg: "2026-12-01", end: "2026-12-08", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179924" },
    { cat: "event", catLabel: "네트워킹·상담·행사", title: "스타트업 찾아가는 법률상담회 in ComeUp 2026 참여기업 모집", org: "창업진흥원", reg: "2026-11-27", end: "2026-12-07", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179914" },
    { cat: "event", catLabel: "네트워킹·상담·행사", title: "[알파브라더스] 2026 충청 스타트업 벤처포럼 3회차 파트너링 참가기업 모집", org: "알파브라더스", reg: "2026-11-27", end: "2026-12-10", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179889" },
    { cat: "event", catLabel: "네트워킹·상담·행사", title: "스담스담 13회차 참석자 모집", org: "경기도경제과학진흥원", reg: "2026-11-27", end: "2026-12-03", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179880" },
    { cat: "org", catLabel: "주관기관·기타", title: "2027년 창업중심대학 신규 주관기관 모집공고", org: "창업진흥원", reg: "2026-12-02", end: "2026-12-23", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179941" },
    { cat: "org", catLabel: "주관기관·기타", title: "2027년 글로벌 액셀러레이팅(GMEP) 지원사업 주관기관 모집 공고", org: "창업진흥원", reg: "-", end: "2026-12-11", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179887" },
    { cat: "org", catLabel: "주관기관·기타", title: "민간기업 분야 우수인재 특별귀화 추천 신청 모집 공고", org: "창업진흥원", reg: "-", end: "2026-12-31", url: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=176286" }
  ];

  let activeNotices = RECENT_NOTICES;
  let noticeCat = "all";
  let noticeQuery = "";

  function filterExpired(list) {
    const today = new Date().toISOString().slice(0, 10);
    return (list || []).filter((n) => !n.end || n.end === "상시/확인필요" || n.end >= today);
  }

  async function fetchLiveNotices() {
    const metaEl = document.getElementById("notice-meta-text");
    if (metaEl) metaEl.textContent = "K-Startup 실시간 공고를 불러오는 중...";

    try {
      const res = await fetch("/api/notices");
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.items) && data.items.length > 0) {
          activeNotices = filterExpired(data.items);
          const ts = data.fetchedAt ? new Date(data.fetchedAt).toLocaleString("ko-KR") : "방금 전";
          if (metaEl) {
            metaEl.textContent = `실시간 K-Startup 공고 ${activeNotices.length}건 (${ts} 기준${data.cached ? " · Firestore 캐시" : ""})`;
          }
          renderNotices();
          return;
        }
      }
    } catch {
      // fallback below
    }

    if (window.LaunchPathDB && window.LaunchPathDB.isConfigured) {
      const cached = await window.LaunchPathDB.loadCachedNotices();
      if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
        activeNotices = filterExpired(cached.items);
        if (metaEl) metaEl.textContent = `Firestore 캐시 공고 ${activeNotices.length}건 (접수 가능 항목)`;
        renderNotices();
        return;
      }
    }

    activeNotices = filterExpired(RECENT_NOTICES);
    if (metaEl) {
      metaEl.textContent = `기본 내장 스냅샷 중 마감 전 공고 ${activeNotices.length}건 (배포 환경에서 /api/notices 실시간 연동)`;
    }
    renderNotices();
  }

  function renderNotices() {
    const tbody = document.getElementById("notice-tbody");
    if (!tbody) return;
    const q = noticeQuery.trim().toLowerCase();
    const filtered = activeNotices.filter((n) => {
      const catOk = noticeCat === "all" || n.cat === noticeCat;
      const qOk = !q || n.title.toLowerCase().includes(q) || n.org.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5">조건에 맞는 모집 공고가 없습니다.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (n) => `
      <tr>
        <td><span class="pill">${escapeHtml(n.catLabel)}</span></td>
        <td>${escapeHtml(n.title)}</td>
        <td>${escapeHtml(n.org)}</td>
        <td>${escapeHtml(n.end)}</td>
        <td><a class="notice-link" href="${n.url}" target="_blank" rel="noopener noreferrer">보기 ↗</a></td>
      </tr>`
      )
      .join("");
  }

  const refreshNoticesBtn = document.getElementById("btn-refresh-notices");
  if (refreshNoticesBtn) {
    refreshNoticesBtn.addEventListener("click", fetchLiveNotices);
  }

  document.querySelectorAll(".notice-filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      noticeCat = btn.dataset.cat;
      document.querySelectorAll(".notice-filter-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.cat === noticeCat);
      });
      renderNotices();
    });
  });

  const noticeSearchEl = document.getElementById("notice-search");
  if (noticeSearchEl) {
    noticeSearchEl.addEventListener("input", (e) => {
      noticeQuery = e.target.value || "";
      renderNotices();
    });
  }

  async function initCloudSync() {
    if (!window.LaunchPathDB || !window.LaunchPathDB.isConfigured) {
      updateDbChip("로컬");
      return;
    }
    const status = await window.LaunchPathDB.init();
    if (!status.enabled) {
      updateDbChip("로컬");
      return;
    }
    updateDbChip("Firestore");
    const remote = await window.LaunchPathDB.loadPlan();
    if (remote) {
      if (remote.track) state.track = remote.track;
      if (remote.sim) state.sim = { ...state.sim, ...remote.sim };
      if (remote.canvas) state.canvas = { ...state.canvas, ...remote.canvas };
      if (remote.checks) state.checks = remote.checks;
      Object.entries(simFields).forEach(([k, el]) => {
        if (state.sim[k] !== undefined) el.value = state.sim[k];
      });
      Object.entries(canvasFields).forEach(([k, el]) => {
        el.value = state.canvas[k] || "";
      });
      renderTrack();
      renderSimulator();
      renderChecklist();
      renderScoreCard();
    }
  }

  renderTrack();
  renderSimulator();
  renderChecklist();
  renderScoreCard();
  fetchLiveNotices();
  initCloudSync();
  goToStep(state.step || 1);
})();
