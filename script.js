/* global window, document, navigator */
(function (root) {
  "use strict";

  const PACK = (typeof window !== "undefined" && window.ASPIRIN_SCIENCE_PACK) || null;
  const IS_BROWSER = typeof document !== "undefined" && typeof window !== "undefined";

  const MOLAR_MASS = {
    salicylicAcid: 138.122,
    aceticAnhydride: 102.089,
    aspirin: 180.159,
    aceticAcid: 60.052,
  };

  const BASE = {
    gasConstant: 8.314,
    arrheniusA: 4.5e6,
    activationEnergy: 45500,
    reactorHeatCapacity: 420,
    reactionEnthalpy: -62,
    coolantTemp: 298.15,
    ambientTemp: 298.15,
    uaBase: 16,
    atomEconomyPct: 75.0,
  };

  const EVENT_SCHEDULE = {
    12: { type: "heat", label: "반응기 발열 증가", tip: "냉각수 유량을 올리고 원료 유입 속도를 낮추십시오." },
    28: { type: "filter", label: "여과기 막힘", tip: "여과 압력을 조정하고 공급량을 줄여 케이크 저항을 낮추십시오." },
    43: { type: "crystal", label: "결정화 지연", tip: "결정화기 냉각 속도를 55~65% 범위로 맞추십시오." },
  };

  const UNIT_NAMES = {
    reactor: "반응기",
    crystallizer: "결정화기",
    filter: "여과기",
    dryer: "건조기",
    none: "없음",
  };

  const OPERATING_TARGETS = [
    { label: "반응기 부하", key: "reactorLoad", range: "40~70%", check: (m) => inRange(m.loads.reactor, 40, 70), value: (m) => percent(m.loads.reactor) },
    { label: "결정화기 부하", key: "crystalLoad", range: "40~70%", check: (m) => inRange(m.loads.crystallizer, 40, 70), value: (m) => percent(m.loads.crystallizer) },
    { label: "여과기 부하", key: "filterLoad", range: "40~70%", check: (m) => inRange(m.loads.filter, 40, 70), value: (m) => percent(m.loads.filter) },
    { label: "건조기 부하", key: "dryerLoad", range: "40~70%", check: (m) => inRange(m.loads.dryer, 40, 70), value: (m) => percent(m.loads.dryer) },
    { label: "반응기 온도", key: "reactorTemp", range: "60~85℃", check: (m) => inRange(m.reactorTempC, 60, 85), value: (m) => `${fmt(m.reactorTempC)}℃` },
    { label: "건조감량(LOD)", key: "moisture", range: "≤ 0.50%", check: (m) => m.moisture <= 0.5, value: (m) => `${fmt(m.moisture, 2)}%` },
    { label: "유리 살리실산", key: "freeSA", range: "≤ 0.10%", check: (m) => m.freeSalicylicPct <= 0.1, value: (m) => `${fmt(m.freeSalicylicPct, 3)}%` },
  ];

  const PFD_STAGES = [
    { id: "raw", step: "01", name: "원료 입고", cat: "step", x: 30, y: 40, formula: "순도·수분 QC", risk: "아세트산무수물 흡습 분해", principle: "살리실산(고체)과 수분 민감 액체 아세트산무수물의 순도 및 수분 함량을 입고 단계에서 검증합니다." },
    { id: "dissolve", step: "02", name: "원료 용해", cat: "step", x: 245, y: 40, formula: "균일 용액 제조", risk: "미용해 결정 배관 막힘", principle: "용매 및 반응액 혼합조에서 살리실산을 균일하게 용해시켜 반응기 내 국부 과열을 방지합니다." },
    { id: "feed", step: "03", name: "정량 공급", cat: "step", x: 460, y: 40, formula: "n = m/M, τ = V/F", risk: "당량비(eq) 불균형", principle: "제한 반응물과 당량비(eq)를 제어하고 체류시간(τ)을 결정합니다." },
    { id: "catalyst", step: "04", name: "촉매 투입", cat: "utility", x: 675, y: 40, formula: "k = A·exp(-Ea/RT)", risk: "과촉매 시 이량체 부반응", principle: "산 촉매가 카보닐 탄소 친전자성을 높여 활성화에너지를 낮추지만 과잉 투입은 Salsalate 부반응을 유발합니다." },
    { id: "reactor", step: "05", name: "반응기", cat: "core", x: 890, y: 40, formula: "X = 1 - exp(-kτ)", risk: "열폭주(≥150℃ 인터록)", principle: "발열 에스테르화 반응의 열수지(Q_rxn - Q_cool)와 스케일업 열전달 계수(UA)를 제어하는 핵심 장치입니다." },
    { id: "quench", step: "06", name: "반응 종료·냉각", cat: "utility", x: 890, y: 210, formula: "잔류 무수물 분해", risk: "급격한 발열·가수분해", principle: "반응 완료 후 잔류 아세트산무수물을 제어 분해하고 결정화 전 온도 조건을 맞춥니다." },
    { id: "crystallizer", step: "07", name: "결정화기", cat: "core", x: 675, y: 210, formula: "S = C / Csat(T)", risk: "MSZW 이탈 → 미세결정", principle: "Van 't Hoff 용해도 곡선 아래 준안정 영역(MSZW)을 유지해 여과·타정에 적합한 균일 결정을 석출시킵니다." },
    { id: "filter", step: "08", name: "여과·세척", cat: "core", x: 460, y: 210, formula: "J = ΔP / μ(Rm+Rc)", risk: "케이크 비저항·막힘", principle: "Darcy 법칙으로 결정과 모액(아세트산·미반응물)을 분리하고 냉수 세척으로 유리 살리실산을 제거합니다." },
    { id: "dryer", step: "09", name: "건조기", cat: "core", x: 245, y: 210, formula: "USP LOD ≤ 0.50%", risk: "습열 가수분해(Free SA↑)", principle: "잔류 수분을 0.50% 이하로 낮추되, 수분이 남은 상태에서 고온에 노출되지 않도록 제어해 가수분해를 막습니다." },
    { id: "qc", step: "10", name: "약전 QC 시험", cat: "qc", x: 30, y: 210, formula: "LC-MS/MS · FeCl3", risk: "OOS 불합격 → 출하 반려", principle: "함량(99.5~100.5%), 유리 살리실산(≤0.10%), 건조감량(≤0.50%)을 MoNA MS/MS 기준으로 검증합니다." },
    { id: "milling", step: "11", name: "분쇄·입도 조절", cat: "step", x: 30, y: 390, formula: "입도 균일화", risk: "미세분말 과다 → 유동성↓", principle: "건조된 API 결정을 목표 입도로 분쇄해 정제 용출성과 후단 혼합 균일성을 확보합니다." },
    { id: "blending", step: "12", name: "부형제 혼합", cat: "step", x: 245, y: 390, formula: "API + 전분/MCC", risk: "함량 편차(Content Uniformity)", principle: "붕해제·결합제·활택제를 균일 혼합해 타정기 호퍼로 이송할 수 있는 분체 유동성을 만듭니다." },
    { id: "tableting", step: "13", name: "타정·코팅", cat: "step", x: 460, y: 390, formula: "100 mg / 500 mg 정", risk: "정제 파손(FDA D-1282-2022)", principle: "고속 회전 타정기로 압축 성형하여 경도와 붕해도를 맞추고 필요 시 장용 코팅을 수행합니다." },
    { id: "packaging", step: "14", name: "방습 포장·출하", cat: "product", x: 675, y: 390, formula: "Alu-PTP · 15~30℃", risk: "포일 박리·보관 열화", principle: "수분 투과를 막는 PTP 블리스터 포장 후 완제의약품 출하 승인(100 mg·500 mg 정제 수량 확정)을 내립니다." },
  ];

  const DEFAULT_CONTROLS = {
    targetAmountKg: 1000,
    reactorVolumeL: 5000,
    simSpeed: 1,
    feedRate: 55,
    coolingFlow: 62,
    catalystLoading: 45,
    reactantRatio: 1.08,
    coolingRate: 58,
    filterPressure: 54,
    dryerAirTemp: 68,
    tabletForce: 14,
    packagingType: "alu_alu",
    storageTemp: 25,
    pidEnabled: false,
    pidSetpoint: 75,
    pidKp: 4.0,
    pidKi: 0.8,
    pidKd: 1.0,
  };

  const PRESETS = {
    optimal: {
      label: "표준 최적 운전",
      reactorVolumeL: 5000, feedRate: 55, coolingFlow: 62, catalystLoading: 45, reactantRatio: 1.08,
      coolingRate: 58, filterPressure: 54, dryerAirTemp: 68, tabletForce: 14, packagingType: "alu_alu", storageTemp: 25, pidEnabled: true,
    },
    runaway: {
      label: "스케일업 열폭주",
      reactorVolumeL: 30000, feedRate: 92, coolingFlow: 18, catalystLoading: 88, reactantRatio: 1.15,
      coolingRate: 58, filterPressure: 54, dryerAirTemp: 68, tabletForce: 14, packagingType: "alu_alu", storageTemp: 25, pidEnabled: false,
    },
    mszw: {
      label: "급냉 MSZW 이탈",
      reactorVolumeL: 5000, feedRate: 55, coolingFlow: 62, catalystLoading: 45, reactantRatio: 1.08,
      coolingRate: 95, filterPressure: 54, dryerAirTemp: 68, tabletForce: 22, packagingType: "alu_alu", storageTemp: 25, pidEnabled: true,
    },
    hydrolysis: {
      label: "습열 가수분해 OOS",
      reactorVolumeL: 5000, feedRate: 55, coolingFlow: 62, catalystLoading: 45, reactantRatio: 1.08,
      coolingRate: 58, filterPressure: 25, dryerAirTemp: 94, tabletForce: 14, packagingType: "pvc", storageTemp: 40, pidEnabled: true,
    },
    overdose: {
      label: "비경제 과잉투입",
      reactorVolumeL: 5000, feedRate: 62, coolingFlow: 62, catalystLoading: 85, reactantRatio: 1.36,
      coolingRate: 58, filterPressure: 54, dryerAirTemp: 68, tabletForce: 14, packagingType: "pvdc", storageTemp: 30, pidEnabled: true,
    },
  };

  const PACKAGING_META = {
    alu_alu: { label: "Alu-Alu PTP", wvtr: 1.0, costPerTablet: 4.2 },
    pvdc: { label: "PVDC PTP", wvtr: 1.8, costPerTablet: 2.8 },
    pvc: { label: "일반 PVC", wvtr: 3.6, costPerTablet: 1.7 },
  };

  function createInitialState() {
    return {
      running: false,
      pausedByInterlock: false,
      coolantFlushing: false,
      elapsed: 0,
      totalProduct: 0,
      totalTheoretical: 0,
      totalFeedKg: 0,
      safeTicks: 0,
      yieldSum: 0,
      tickCount: 0,
      reactorTempK: 343.15,
      crystalTempC: 32.0,
      dryerTempC: 67.5,
      moisture: 0.38,
      freeSalicylicPct: 0.042,
      sideImpurityPct: 0.048,
      cakeResistance: 1.0,
      fouling: 0.0,
      finesFraction: 0.08,
      pidState: { integral: 0, prevError: 0, maxOvershoot: 0, lastOutput: 62 },
      event: null,
      eventRecords: [],
      interlockCount: 0,
      controlSamples: 0,
      controlSums: createControlSums(),
      logs: [],
      history: [],
      savedRuns: [],
      activePreset: null,
      lastMetrics: null,
      timer: null,
      selectedPfdId: "reactor",
      selectedMsMode: "batch",
      selectedMsPeakMz: 137.0234,
      selectedMechType: "acetylation",
      selectedMechStep: 0,
      selectedInquirySubject: "all",
      viewer3dMode: "cox2",
      viewer3dMechStep: 3,
      viewer3dFocus: "all",
      viewer3dShowRibbon: true,
      viewer3dShowLabels: true,
      viewer3dShowDist: true,
    };
  }

  function createControlSums() {
    return {
      feedRate: 0,
      coolingFlow: 0,
      catalystLoading: 0,
      reactantRatio: 0,
      coolingRate: 0,
      filterPressure: 0,
      dryerAirTemp: 0,
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function fmt(value, digits = 1) {
    return Number.isFinite(value) ? value.toFixed(digits) : (0).toFixed(digits);
  }

  function inRange(value, min, max) {
    return value >= min && value <= max;
  }

  function percent(value, digits = 0) {
    return `${digits > 0 ? fmt(value, digits) : Math.round(value)} %`;
  }

  function kgPerHour(value) {
    return `${fmt(value)} kg/h`;
  }

  function vanTHoffCsat(tempC) {
    return 0.042 * Math.exp(0.0365 * clamp(tempC, 0, 75));
  }

  function calculateStep(snapshot, controlsInput, currentEvent = null, coolantFlushing = false) {
    const c = { ...DEFAULT_CONTROLS, ...(controlsInput || {}) };
    const scaleFactor = clamp((c.reactorVolumeL || 5000) / 5000, 0.2, 8);
    const eventFactor = getEventFactor(currentEvent);

    const scaleHeatPenalty = Math.pow(scaleFactor, 0.22);
    const heatTransferDeficit = clamp(0.78 + Math.pow(scaleFactor, 0.28) * 0.22, 0.82, 1.42);
    const effectiveVolume = (c.reactorVolumeL / 1000) * Math.pow(scaleFactor, -0.12);
    const feedKgPerH = c.feedRate * Math.pow(scaleFactor, 0.35);

    const catalystFactor = clamp(0.62 + c.catalystLoading / 95, 0.62, 1.67);
    const catalystHeatFactor = clamp(0.82 + c.catalystLoading / 120, 0.82, 1.65);
    const catalystPenalty = c.catalystLoading > 78 ? clamp((c.catalystLoading - 78) / 95, 0, 0.18) : 0;
    const ratioImbalance = clamp(Math.abs(c.reactantRatio - 1.08) / 0.42, 0, 1);
    const excessAnhydridePenalty = c.reactantRatio > 1.16 ? clamp((c.reactantRatio - 1.16) / 0.35, 0, 0.14) : 0;

    const salicylicMol = (feedKgPerH * 1000) / (MOLAR_MASS.salicylicAcid + c.reactantRatio * MOLAR_MASS.aceticAnhydride);
    const anhydrideMol = salicylicMol * c.reactantRatio;
    const limitingMol = Math.min(salicylicMol, anhydrideMol);

    const volumetricFeedM3PerH = Math.max(feedKgPerH / 1040, 0.03);
    const residenceTime = clamp(effectiveVolume / volumetricFeedM3PerH, 0.25, 5.5);
    const k = BASE.arrheniusA * catalystFactor * Math.exp(-BASE.activationEnergy / (BASE.gasConstant * snapshot.reactorTempK));
    const conversion = clamp(1 - Math.exp(-k * residenceTime), 0, 0.985);
    const reactedMol = limitingMol * conversion;
    const theoreticalAspirinKg = (limitingMol * MOLAR_MASS.aspirin) / 1000;
    const reactorOutputKg = (reactedMol * MOLAR_MASS.aspirin) / 1000;
    const reactionLiquorKg = Math.max(feedKgPerH * (0.96 - ratioImbalance * 0.025), reactorOutputKg * 1.18);

    const coolantBoost = coolantFlushing ? 2.8 : 1;
    const heatGenerated = reactedMol * Math.abs(BASE.reactionEnthalpy) * eventFactor.heat * catalystHeatFactor * 0.086 * scaleHeatPenalty;
    const coolingCoefficient = (BASE.uaBase * (0.18 + c.coolingFlow / 72) * coolantBoost) / heatTransferDeficit;
    const heatRemoved = coolingCoefficient * Math.max(snapshot.reactorTempK - BASE.coolantTemp, 0);
    const heatLoss = (2.6 * Math.max(snapshot.reactorTempK - BASE.ambientTemp, 0)) / heatTransferDeficit;
    const normalizedHeatBalance = heatGenerated - heatRemoved - heatLoss;
    const tempDelta = normalizedHeatBalance / (BASE.reactorHeatCapacity * Math.pow(scaleFactor, 0.18));
    const nextReactorTempK = clamp(snapshot.reactorTempK + tempDelta, 298.15, 430.15);
    const reactorTempC = nextReactorTempK - 273.15;

    const sideReactionPenalty = (reactorTempC > 92 ? clamp((reactorTempC - 92) / 52, 0, 0.24) : 0) + catalystPenalty + excessAnhydridePenalty;
    const thermalStress = clamp((reactorTempC - 65) / 58, 0, 1);
    const scaleLoad = clamp((scaleFactor - 1) * 4, 0, 24);
    const reactorLoad = clamp(
      feedKgPerH * 0.56 + thermalStress * 38 + eventFactor.backPressure * 14 + c.catalystLoading * 0.06 + ratioImbalance * 10 - c.coolingFlow * 0.08 + 5 + scaleLoad,
      0,
      125
    );

    // Crystallizer: Van 't Hoff + MSZW
    const targetCrystalTemp = clamp(64 - c.coolingRate * 0.62 + eventFactor.crystalDelay * 12 + scaleLoad * 0.15, 4, 66);
    const nextCrystalTempC = snapshot.crystalTempC + (targetCrystalTemp - snapshot.crystalTempC) * 0.36;
    const saturationConcentration = vanTHoffCsat(nextCrystalTempC);
    const mszwUpper = saturationConcentration * 1.78;
    const productConcentration = clamp((reactorOutputKg / Math.max(feedKgPerH * 1.05, 1)) * 0.24, 0.04, 1.35);
    const supersaturationRatio = clamp(productConcentration / saturationConcentration, 0.2, 4.0);
    const mszwExceeded = productConcentration > mszwUpper || c.coolingRate >= 84;
    const overcoolExcess = Math.max(0, c.coolingRate - 70) / 30 + (productConcentration > mszwUpper ? (productConcentration - mszwUpper) / mszwUpper : 0);
    const targetFines = clamp(0.07 + overcoolExcess * 0.32 + eventFactor.crystalDelay * 0.08, 0.05, 0.72);
    const nextFinesFraction = snapshot.finesFraction + (targetFines - snapshot.finesFraction) * 0.45;

    const coolingImbalance = Math.abs(c.coolingRate - 56) / 56;
    const supersatTerm = clamp((supersaturationRatio - 1) / 2.2, 0.05, 0.95);
    const crystalEfficiency = clamp(
      0.5 + supersatTerm * 0.52 - coolingImbalance * 0.16 - ratioImbalance * 0.08 - eventFactor.crystalDelay * 0.12 - (mszwExceeded ? 0.05 : 0),
      0.25,
      0.94
    );
    const crystalOutputKg = reactorOutputKg * crystalEfficiency * (1 - sideReactionPenalty);
    const motherLiquorKg = Math.max(
      reactionLiquorKg - crystalOutputKg,
      reactorOutputKg * (0.35 + coolingImbalance * 0.22 + ratioImbalance * 0.1)
    );
    const slurryFlowKg = crystalOutputKg + motherLiquorKg;
    const crystalLoad = clamp(
      reactorOutputKg * 0.78 + coolingImbalance * 24 + ratioImbalance * 14 + eventFactor.crystalDelay * 35 + (mszwExceeded ? 16 : 0) + 12 + scaleLoad * 0.55,
      0,
      125
    );

    // Filter: Darcy + Fines-driven cake resistance
    const pressureKpa = 18 + c.filterPressure * 1.35;
    const finesResistBoost = Math.max(0, nextFinesFraction - 0.15) * 0.18;
    const nextCakeResistance = clamp(
      snapshot.cakeResistance + crystalOutputKg * 0.0055 + ratioImbalance * 0.01 + eventFactor.filterClog * 0.09 + finesResistBoost - c.filterPressure * 0.0028,
      0.75,
      4.2
    );
    const nextFouling = clamp(
      snapshot.fouling + crystalOutputKg * 0.0035 + excessAnhydridePenalty * 0.04 + eventFactor.filterClog * 0.14 + finesResistBoost * 0.8 - c.filterPressure * 0.003,
      0,
      2.6
    );
    const filtrationFlux = pressureKpa / (45 * nextCakeResistance + 34 * nextFouling);
    const filterCapacityKg = clamp(filtrationFlux * 62 * Math.pow(scaleFactor, 0.2), 10, 110);
    const filterOutputKg = Math.min(crystalOutputKg, filterCapacityKg);
    const filterLoad = clamp((crystalOutputKg / Math.max(filterCapacityKg, 1)) * 88 + nextFouling * 10 + 26 + scaleLoad * 0.35, 0, 125);
    const cakeMoistureFraction = clamp(
      0.16 - c.filterPressure * 0.001 + nextFouling * 0.025 + nextFinesFraction * 0.09 + filterLoad * 0.0005,
      0.07,
      0.28
    );
    const wetCakeFlowKg = filterOutputKg / Math.max(1 - cakeMoistureFraction, 0.65);

    const backPressure = filterLoad > 95 ? clamp((filterLoad - 95) / 25, 0, 1) : 0;
    eventFactor.backPressure = Math.max(eventFactor.backPressure, backPressure);

    // Dryer: USP LOD (<= 0.50%) + Moist-Heat Hydrolysis (Free Salicylic Acid <= 0.10%)
    const dryerTargetTemp = clamp(c.dryerAirTemp + filterOutputKg * 0.04 + scaleLoad * 0.08, 40, 108);
    const nextDryerTempC = snapshot.dryerTempC + (dryerTargetTemp - snapshot.dryerTempC) * 0.28;
    const inletMoisturePct = cakeMoistureFraction * 100;
    const meq = clamp(0.18 + Math.max(0, 62 - nextDryerTempC) * 0.032 + Math.max(0, inletMoisturePct - 14) * 0.012, 0.18, 1.8);
    const dryingRate = clamp(0.38 + (nextDryerTempC - 40) * 0.013, 0.25, 0.92);
    const stepMoistureTarget = meq + (inletMoisturePct * 0.042 - meq) * (1 - dryingRate);
    const nextMoisture = clamp(snapshot.moisture + (stepMoistureTarget - snapshot.moisture) * 0.35, 0.15, 3.2);

    const moistHeatHydrolysis =
      (nextDryerTempC > 77 ? Math.pow((nextDryerTempC - 77) / 11, 1.55) * 0.085 : 0) *
      clamp(0.45 + (inletMoisturePct / 12) * 0.55 + nextMoisture * 0.45, 0.4, 2.5);
    const reactorOverheatCarry = reactorTempC > 92 ? (reactorTempC - 92) * 0.0045 : 0;
    const unwashedCarry = clamp((1 - conversion) * 0.012 + (nextFinesFraction > 0.28 ? 0.018 : 0), 0, 0.06);
    const freeSaTarget = clamp(0.028 + moistHeatHydrolysis + reactorOverheatCarry + unwashedCarry, 0.02, 1.2);
    const nextFreeSa = clamp(snapshot.freeSalicylicPct + (freeSaTarget - snapshot.freeSalicylicPct) * 0.38, 0.02, 1.2);

    const sideImpurityTarget = clamp(0.038 + sideReactionPenalty * 0.65, 0.03, 0.95);
    const nextSideImpurity = clamp(snapshot.sideImpurityPct + (sideImpurityTarget - snapshot.sideImpurityPct) * 0.4, 0.03, 0.95);

    const assayPct = clamp(100 - nextFreeSa - nextSideImpurity - Math.max(0, nextMoisture - 0.35) * 0.35, 90.0, 100.0);
    const drynessPenalty = nextMoisture > 0.5 ? clamp((nextMoisture - 0.5) * 0.04, 0, 0.15) : 0;
    const hydrolysisLoss = clamp(nextFreeSa / 100, 0, 0.05);
    const dryerQualityPenalty = clamp(hydrolysisLoss + drynessPenalty + (nextDryerTempC >= 98 ? 0.03 : 0), 0, 0.25);

    const dryerLoad = clamp(
      wetCakeFlowKg * 0.8 + 22 + nextMoisture * 16 + (nextDryerTempC > 80 ? (nextDryerTempC - 80) * 1.4 : 0) + scaleLoad * 0.22,
      0,
      118
    );
    const finalProductKg = filterOutputKg * (assayPct / 100) * (1 - dryerQualityPenalty) * (1 - ratioImbalance * 0.03);
    const instantaneousYield = theoreticalAspirinKg > 0 ? clamp((finalProductKg / theoreticalAspirinKg) * 100, 0, 98.5) : 0;

    // Downstream Formulation & QC
    const qcChecks = {
      assay: assayPct >= 99.5 && assayPct <= 100.5,
      freeSa: nextFreeSa <= 0.10,
      lod: nextMoisture <= 0.50,
      sideImpurity: nextSideImpurity <= 0.15,
    };
    const qcPassed = qcChecks.assay && qcChecks.freeSa && qcChecks.lod && qcChecks.sideImpurity;

    let tabletFlowability = "양호";
    let tabletFlowClass = "stable";
    let formulationYield = 0.96;
    if (nextMoisture > 0.50) {
      tabletFlowability = "불량 (수분 흡습 응집)";
      tabletFlowClass = "danger";
      formulationYield = 0.85;
    } else if (nextFinesFraction > 0.25) {
      tabletFlowability = "주의 (미세결정 유동성 저하)";
      tabletFlowClass = "warn";
      formulationYield = 0.89;
    }

    const eFactor = clamp((feedKgPerH - finalProductKg) / Math.max(finalProductKg, 0.2), 0.3, 9.9);
    const loads = { reactor: reactorLoad, crystallizer: crystalLoad, filter: filterLoad, dryer: dryerLoad };
    if (eventFactor.backPressure > 0.2) {
      loads.reactor = clamp(loads.reactor + eventFactor.backPressure * 12, 0, 125);
      loads.crystallizer = clamp(loads.crystallizer + eventFactor.backPressure * 18, 0, 125);
    }

    const bottleneck = Object.entries(loads).sort((a, b) => b[1] - a[1])[0];
    const safe = Object.values(loads).every((load) => load >= 40 && load <= 70) && qcPassed;

    return {
      feedKgPerH,
      reactorTempC,
      conversion: conversion * 100,
      crystalTempC: nextCrystalTempC,
      crystalEfficiency: crystalEfficiency * 100,
      finesFraction: nextFinesFraction,
      mszwExceeded,
      saturationConcentration,
      mszwUpper,
      productConcentration,
      supersaturationRatio,
      pressureKpa,
      cakeResistance: nextCakeResistance,
      dryerTempC: nextDryerTempC,
      moisture: nextMoisture,
      freeSalicylicPct: nextFreeSa,
      sideImpurityPct: nextSideImpurity,
      assayPct,
      qcChecks,
      qcPassed,
      tabletFlowability,
      tabletFlowClass,
      formulationYield,
      eFactor,
      flows: [reactionLiquorKg, slurryFlowKg, wetCakeFlowKg],
      loads,
      finalProductKg,
      theoreticalAspirinKg,
      instantaneousYield,
      bottleneck: bottleneck[1] >= 78 ? bottleneck[0] : "none",
      safe,
      scaleFactor,
      heatTransferDeficit,
      normalizedHeatBalance,
      nextState: {
        reactorTempK: nextReactorTempK,
        crystalTempC: nextCrystalTempC,
        dryerTempC: nextDryerTempC,
        moisture: nextMoisture,
        freeSalicylicPct: nextFreeSa,
        sideImpurityPct: nextSideImpurity,
        cakeResistance: nextCakeResistance,
        fouling: nextFouling,
        finesFraction: nextFinesFraction,
      },
    };
  }

  function getEventFactor(evt) {
    const factor = { heat: 1, filterClog: 0, crystalDelay: 0, backPressure: 0 };
    if (!evt) return factor;
    if (evt.type === "heat") factor.heat = 1.42;
    if (evt.type === "filter") factor.filterClog = 1;
    if (evt.type === "crystal") factor.crystalDelay = 1;
    return factor;
  }

  function computePidCooling(currentTempC, pidState, pidConfig, baseCoolingFlow = 62) {
    const sp = clamp(Number(pidConfig?.pidSetpoint) || 75, 60, 90);
    const kp = clamp(Number(pidConfig?.pidKp) ?? 4.0, 0, 20);
    const ki = clamp(Number(pidConfig?.pidKi) ?? 0.8, 0, 10);
    const kd = clamp(Number(pidConfig?.pidKd) ?? 1.0, 0, 10);
    const prev = pidState || { integral: 0, prevError: 0, maxOvershoot: 0 };

    const error = currentTempC - sp;
    const integral = clamp(prev.integral + error, -40, 40);
    const derivative = error - prev.prevError;
    const coolingFlow = clamp(baseCoolingFlow + kp * error + ki * integral + kd * derivative, 0, 100);
    const maxOvershoot = Math.max(prev.maxOvershoot || 0, currentTempC - sp);

    return {
      coolingFlow,
      error,
      nextPidState: {
        integral,
        prevError: error,
        maxOvershoot,
        lastOutput: coolingFlow,
      },
    };
  }

  function evaluateFormulationAndStability(metrics, controlsInput) {
    const c = { ...DEFAULT_CONTROLS, ...(controlsInput || {}) };
    const tabletForce = clamp(Number(c.tabletForce) || 14, 6, 24);
    const pkgKey = PACKAGING_META[c.packagingType] ? c.packagingType : "alu_alu";
    const pkg = PACKAGING_META[pkgKey];
    const storageTemp = clamp(Number(c.storageTemp) || 25, 15, 45);

    const hardnessKp = clamp(
      2.5 + tabletForce * 0.58 - metrics.finesFraction * 3.2 - Math.max(0, metrics.moisture - 0.5) * 2.0,
      2.0,
      18.0
    );
    const disintegrationMin = clamp(
      2.0 + Math.max(0, tabletForce - 10) * 0.85 + (tabletForce > 20 ? (tabletForce - 20) * 2.2 : 0),
      2.0,
      30.0
    );
    const cappingRisk = tabletForce > 20 && metrics.finesFraction > 0.22;
    const tabletSpecOk = hardnessKp >= 6.0 && disintegrationMin <= 15.0 && !cappingRisk;

    let adjustedFormYield = metrics.formulationYield;
    if (!tabletSpecOk) {
      adjustedFormYield = Math.min(adjustedFormYield, cappingRisk ? 0.78 : 0.84);
    }

    const tempFactor = Math.exp(0.088 * (storageTemp - 25));
    const moistFactor = 0.7 + metrics.moisture * 1.1;
    const monthlyDeg = 0.0052 * pkg.wvtr * tempFactor * moistFactor;
    const remainingMargin = Math.max(0, 0.30 - metrics.freeSalicylicPct);
    const shelfLifeMonths = metrics.freeSalicylicPct >= 0.30
      ? 0
      : clamp(Math.floor(remainingMargin / Math.max(monthlyDeg, 1e-4)), 1, 60);

    return {
      tabletForce,
      packagingType: pkgKey,
      packagingLabel: pkg.label,
      storageTemp,
      hardnessKp,
      disintegrationMin,
      cappingRisk,
      tabletSpecOk,
      adjustedFormYield,
      shelfLifeMonths,
    };
  }

  function evaluateQualityAndFormulation(totalProductG, metrics, controlsInput = null) {
    const form = evaluateFormulationAndStability(metrics, controlsInput);
    const totalProductKg = totalProductG / 1000;
    const potentialKg = totalProductKg * form.adjustedFormYield;
    const releasableApiKg = metrics.qcPassed ? potentialKg : 0;
    const tablets100 = Math.floor(releasableApiKg * 10000);
    const tablets500 = Math.floor(releasableApiKg * 2000);
    const blisters30 = Math.floor(tablets100 / 30);
    const potentialTablets100 = Math.floor(potentialKg * 10000);

    const failReasons = [];
    if (!metrics.qcChecks.freeSa) failReasons.push(`유리 살리실산(${fmt(metrics.freeSalicylicPct, 3)}% > 0.10%)`);
    if (!metrics.qcChecks.lod) failReasons.push(`건조감량(${fmt(metrics.moisture, 2)}% > 0.50%)`);
    if (!metrics.qcChecks.assay) failReasons.push(`함량(${fmt(metrics.assayPct, 2)}% 규격 이탈)`);
    if (!metrics.qcChecks.sideImpurity) failReasons.push(`부반응 불순물(${fmt(metrics.sideImpurityPct, 3)}% > 0.15%)`);

    return {
      totalProductKg,
      potentialKg,
      releasableApiKg,
      tablets100,
      tablets500,
      blisters30,
      potentialTablets100,
      qcPassed: metrics.qcPassed,
      failReasons,
      formulation: form,
    };
  }

  function evaluateTechnoEconomics(totalFeedKg, metrics, rel, controlsInput, elapsedH = 1) {
    const c = { ...DEFAULT_CONTROLS, ...(controlsInput || {}) };
    const hrs = Math.max(elapsedH, 1);
    const feedKg = elapsedH > 0 ? totalFeedKg : metrics.feedKgPerH;
    const effRel = elapsedH > 0 ? rel : evaluateQualityAndFormulation(metrics.finalProductKg * 1000, metrics, c);
    const pkg = PACKAGING_META[effRel.formulation.packagingType] || PACKAGING_META.alu_alu;

    const saMassRatio = MOLAR_MASS.salicylicAcid / (MOLAR_MASS.salicylicAcid + c.reactantRatio * MOLAR_MASS.aceticAnhydride);
    const saCost = feedKg * saMassRatio * 6500;
    const aaCost = feedKg * (1 - saMassRatio) * 4200;
    const catCost = feedKg * (c.catalystLoading / 100) * 0.025 * 18000;
    const rawMaterialCostKrw = saCost + aaCost + catCost;

    const utilityCostKrw = hrs * (1800 + c.coolingFlow * 35 + c.dryerAirTemp * 55 + (c.reactorVolumeL / 5000) * 1400);
    const wasteKg = Math.max(0, feedKg - effRel.totalProductKg);
    const wasteCostKrw = wasteKg * 1400;
    const packagingCostKrw = effRel.potentialTablets100 * pkg.costPerTablet;
    const reworkCostKrw = effRel.qcPassed ? 0 : effRel.totalProductKg * 3500;

    const totalCostKrw = rawMaterialCostKrw + utilityCostKrw + wasteCostKrw + packagingCostKrw + reworkCostKrw;
    const revenueKrw = effRel.qcPassed ? effRel.tablets100 * 18 : 0;
    const denomTablets = effRel.tablets100 > 0 ? effRel.tablets100 : Math.max(effRel.potentialTablets100, 1);
    const unitCostKrw = totalCostKrw / denomTablets;
    const netProfitKrw = revenueKrw - totalCostKrw;

    return {
      rawMaterialCostKrw,
      utilityCostKrw,
      wasteCostKrw,
      packagingCostKrw,
      reworkCostKrw,
      totalCostKrw,
      revenueKrw,
      unitCostKrw,
      netProfitKrw,
    };
  }

  const DATA_SHEET_COLUMNS = [
    { key: "t", label: "공정시간(h)", format: (v) => String(v) },
    { key: "pidMode", label: "PID모드", format: (v) => String(v || "수동") },
    { key: "feedRate", label: "원료유입(kg/h)", format: (v) => fmt(v, 0) },
    { key: "coolingFlow", label: "냉각수(%)", format: (v) => fmt(v, 0) },
    { key: "catalystLoading", label: "촉매(%)", format: (v) => fmt(v, 0) },
    { key: "reactantRatio", label: "투입비(eq)", format: (v) => fmt(v, 2) },
    { key: "coolingRate", label: "결정화냉각(%)", format: (v) => fmt(v, 0) },
    { key: "filterPressure", label: "여과압력(%)", format: (v) => fmt(v, 0) },
    { key: "dryerAirTemp", label: "건조열풍(℃)", format: (v) => fmt(v, 0) },
    { key: "reactorTempC", label: "반응기온도(℃)", format: (v) => fmt(v, 2) },
    { key: "conversion", label: "전환율(%)", format: (v) => fmt(v, 2) },
    { key: "crystalTempC", label: "결정화온도(℃)", format: (v) => fmt(v, 2) },
    { key: "mszwStatus", label: "MSZW상태", format: (v) => String(v) },
    { key: "finesPct", label: "미세결정(%)", format: (v) => fmt(v, 1) },
    { key: "cakeResistance", label: "케이크저항", format: (v) => fmt(v, 2) },
    { key: "dryerTempC", label: "건조기온도(℃)", format: (v) => fmt(v, 2) },
    { key: "lodPct", label: "건조감량LOD(%)", format: (v) => fmt(v, 3) },
    { key: "freeSaPct", label: "유리살리실산(%)", format: (v) => fmt(v, 4) },
    { key: "sideImpurityPct", label: "부반응불순물(%)", format: (v) => fmt(v, 4) },
    { key: "assayPct", label: "함량Assay(%)", format: (v) => fmt(v, 2) },
    { key: "yieldPct", label: "공정수율(%)", format: (v) => fmt(v, 2) },
    { key: "eFactor", label: "실시간E-factor", format: (v) => fmt(v, 2) },
    { key: "hardnessKp", label: "정제경도(kp)", format: (v) => fmt(v, 1) },
    { key: "shelfLifeMonths", label: "예상유통기한(개월)", format: (v) => String(v ?? 0) },
    { key: "unitCostKrw", label: "정제당원가(원/정)", format: (v) => fmt(v, 2) },
    { key: "cumulativeApiKg", label: "누적API(kg)", format: (v) => fmt(v, 2) },
    { key: "releasableTablets100", label: "출하가능100mg정제(정)", format: (v) => String(v) },
    { key: "qcStatus", label: "QC판정", format: (v) => String(v) },
    { key: "activeEvent", label: "활성외란", format: (v) => String(v) },
  ];

  function buildBatchComparisonCsv(runs) {
    const cols = ["배치명", "프리셋", "제어모드", "운전시간(h)", "누적API(kg)", "평균수율(%)", "유리살리실산(%)", "LOD(%)", "정제경도(kp)", "예상유통기한(개월)", "정제당원가(원/정)", "순이익(만원)", "QC판정"];
    const lines = [cols.map((c) => escapeSheetCell(c, ",")).join(",")];
    (runs || []).forEach((r) => {
      const vals = [
        r.name, r.presetLabel || "사용자설정", r.pidMode, r.elapsedH, fmt(r.apiKg, 1), fmt(r.avgYield, 2),
        fmt(r.freeSaPct, 4), fmt(r.lodPct, 3), fmt(r.hardnessKp, 1), r.shelfLifeMonths, fmt(r.unitCostKrw, 2),
        fmt(r.netProfitMan, 1), r.qcStatus,
      ];
      lines.push(vals.map((v) => escapeSheetCell(v, ",")).join(","));
    });
    return `\uFEFF${lines.join("\n")}\n`;
  }

  function escapeSheetCell(raw, delimiter) {
    const str = String(raw ?? "");
    if (delimiter === "\t") {
      return str.replace(/[\t\r\n]+/g, " ");
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function buildExperimentDataSheet(rows, delimiter = ",") {
    const header = DATA_SHEET_COLUMNS.map((col) => escapeSheetCell(col.label, delimiter)).join(delimiter);
    const body = (rows || []).map((row) =>
      DATA_SHEET_COLUMNS.map((col) => {
        const val = row[col.key];
        const formatted = col.format ? col.format(val) : String(val ?? "");
        return escapeSheetCell(formatted, delimiter);
      }).join(delimiter)
    );
    const content = [header, ...body].join("\n");
    return delimiter === "," ? `\uFEFF${content}\n` : `${content}\n`;
  }

  const INQUIRY_TASKS = [
    {
      id: "inquiry-1",
      no: 1,
      subject: "화학",
      subjectClass: "subj-chem",
      curriculumCode: "[12화학01] 화학의 언어 · 화학량론",
      title: "탐구 1. 한계 반응물과 원자 경제성(E-factor)",
      question: "아세트산무수물 투입비를 0.85 → 1.08 → 1.36 eq로 바꾸면 전환율, 부반응 불순물, 폐기물(E-factor), 정제당 원가(TEA)는 어떻게 달라질까?",
      predict: "당량비를 1.36 eq 이상 과잉 투입하면 아스피린 무수물 부반응과 폐액(E-factor)·원료비가 늘어 정제당 원가가 상승할 것이다.",
      observe: "과잉투입 조건과 표준 최적 조건을 각각 A/B 비교함에 저장하고, 29열 실험 CSV로 투입비(eq) 대비 E-factor·원가 변화를 비교한다.",
      targetTab: "simulator",
      preset: "overdose",
      actionLabel: "과잉투입 조건으로 실험하기",
    },
    {
      id: "inquiry-2",
      no: 2,
      subject: "화학",
      subjectClass: "subj-chem",
      curriculumCode: "[12화학02] 물질의 구조와 성질 · 입체 구조",
      title: "탐구 2. 분자의 3차원 입체 구조와 오쏘(1,2-) 입체 장애",
      question: "아스피린의 카르복실기(-COOH)와 아세톡시기(-OCOCH₃)는 왜 한 평면에 있지 않고 약 90° 뒤틀린 구조를 가질까?",
      predict: "오쏘 위치의 두 작용기가 0° 평면일 때 전자 구름 반발(12.463 kcal/mol 장벽)이 최대가 되어, 90° 회전한 최저 에너지 입체 구조가 안정할 것이다.",
      observe: "PES 회전 장벽 그래프와 3Dmol.js 아스피린 3D·COX-2 리본 3D(10.23 Å 통로 폭)를 연결해 입체 구조와 약효의 관계를 해석한다.",
      targetTab: "science",
      viewerMode: "aspirin",
      viewerFocus: "benzene",
      scrollTarget: "viewer3dHost",
      actionLabel: "3D 입체 구조·PES로 이동",
    },
    {
      id: "inquiry-3",
      no: 3,
      subject: "화학",
      subjectClass: "subj-chem",
      curriculumCode: "[12화학03-01, 04] 화학 평형 · 역반응 이동",
      title: "탐구 3. 가역 반응과 건조기 습열 가수분해 평형 이동",
      question: "여과 압력을 낮추고(25%) 건조 열풍을 높이면(94℃) 왜 유리 살리실산이 0.10%를 넘어 완제의약품 출하가 반려될까?",
      predict: "잔류 수분(H₂O)과 고온이 만나 에스터화 역반응(가수분해) 쪽으로 평형·속도가 이동해 유리 살리실산이 급증할 것이다.",
      observe: "가수분해 OOS 조건 운전 후 QC 분석실의 CoA 불합격, FeCl₃ 보라색 발색, MoNA m/z 137.024 피크 증가, FDA 리콜 사례를 확인한다.",
      targetTab: "simulator",
      preset: "hydrolysis",
      actionLabel: "가수분해 OOS 조건 적용",
    },
    {
      id: "inquiry-4",
      no: 4,
      subject: "물질과 에너지",
      subjectClass: "subj-energy",
      curriculumCode: "[12물에03-01] 엔탈피와 열화학 반응식",
      title: "탐구 4. 발열 반응 엔탈피(ΔH < 0)와 스케일업 열폭주",
      question: "반응기 부피를 5,000 L → 30,000 L로 키우고 냉각수 유량을 18%로 낮추면 왜 비상 정지 인터록이 작동할까?",
      predict: "발열 반응열(L³)에 비해 냉각 재킷 면적(L²) 증가가 뒤처져 열제거 결손이 커지고 온도가 150℃ 안전 한계에 도달할 것이다.",
      observe: "열폭주 프리셋 실행 후 비상 냉각수 투입 및 재가동 안전 기준(유입 ≤ 55 kg/h, 냉각수 ≥ 55%) 복구 과정을 데이터 시트에 기록한다.",
      targetTab: "simulator",
      preset: "runaway",
      actionLabel: "스케일업 열폭주 조건 적용",
    },
    {
      id: "inquiry-5",
      no: 5,
      subject: "물질과 에너지",
      subjectClass: "subj-energy",
      curriculumCode: "[12물에04-03, 04] 활성화 에너지 · 촉매 · 온도 제어",
      title: "탐구 5. 촉매·반응 온도와 PID 자동 제어 비교",
      question: "촉매를 65%로 높인 상태에서 12 h 발열 외란이 닥치면 수동 제어와 PID 자동 제어는 어떤 품질 차이를 만들까?",
      predict: "수동 제어는 발열 외란 시 온도가 100℃를 넘어 부반응 불순물 OOS가 발생하지만, PID 제어는 냉각수를 자동 증량해 75℃ 부근으로 방어할 것이다.",
      observe: "수동(PID OFF) 배치와 PID ON 배치를 각각 비교함에 저장해 최고 온도 오버슈트, 부반응 불순물(%), QC 판정을 대조한다.",
      targetTab: "simulator",
      customControls: { catalystLoading: 65, pidEnabled: false },
      customLabel: "수동(PID OFF) · 촉매 65%",
      actionLabel: "수동(PID OFF) 비교 조건 적용",
    },
    {
      id: "inquiry-6",
      no: 6,
      subject: "물질과 에너지",
      subjectClass: "subj-energy",
      curriculumCode: "[12물에02] 용액의 성질 · 용해도와 결정화",
      title: "탐구 6. Van 't Hoff 용해도와 MSZW 이탈 연쇄 병목",
      question: "결정화기 냉각 속도를 95%로 급냉하면 왜 여과기 부하와 후단 타정 공정(유동성·제형 수율)까지 악화될까?",
      predict: "준안정대(MSZW) 상한을 넘어 자발 핵생성이 폭주하면 미세결정이 급증해 Darcy 여과 저항이 치솟고 타정 유동성이 저하될 것이다.",
      observe: "MSZW 상평형도 차트 운전점 이탈과 전체 흐름도 STEP 07(결정화) → STEP 08(여과) → STEP 13(타정)의 연쇄 수치 변화를 추적한다.",
      targetTab: "simulator",
      preset: "mszw",
      actionLabel: "급냉 MSZW 이탈 조건 적용",
    },
    {
      id: "inquiry-7",
      no: 7,
      subject: "물질과 에너지",
      subjectClass: "subj-energy",
      curriculumCode: "[12물에04-04] 온도와 반응 속도 · 수명 예측",
      title: "탐구 7. 유통 온도·방습 포장과 Arrhenius 가속 안정성",
      question: "같은 아스피린 정제도 일반 PVC 포장(40℃ 보관)과 Alu-Alu PTP 포장(25℃ 보관)일 때 예상 유통기한과 단가는 얼마나 차이날까?",
      predict: "수분 투과율(WVTR)이 큰 PVC와 고온(40℃)이 결합하면 Arrhenius 속도 상수가 급증해 유통기한이 수개월 내로 단축될 것이다.",
      observe: "PVC·40℃ 조건과 Alu-Alu·25℃ 조건의 예상 유통기한(개월), 정제당 원가(원/정), 순이익 변화를 A/B 비교함으로 대조한다.",
      targetTab: "simulator",
      customControls: { packagingType: "pvc", storageTemp: 40 },
      customLabel: "PVC · 40℃ 가속 보관",
      actionLabel: "PVC·40℃ 가속 보관 적용",
    },
    {
      id: "inquiry-8",
      no: 8,
      subject: "화학 반응의 세계",
      subjectClass: "subj-reaction",
      curriculumCode: "[12반응01-02] 산·염기 평형 · 이온화 상수",
      title: "탐구 8. 약산 이온화 상수(pKa) 차이와 산성 결정화 설계",
      question: "아스피린(pKa 3.49)과 살리실산(pKa 2.97)의 해리도 차이를 결정화 석출과 세척 공정 pH 설계에 어떻게 활용할까?",
      predict: "pH < 2의 강산성 영역에서는 두 물질 모두 비이온화(중성) 분율이 높아져 결정 석출 수율이 극대화되고, 약산성(pH 4~5)에서는 해리되어 용해도가 커질 것이다.",
      observe: "분자·화공물성 탭의 pH별 이온화 분율 곡선에서 pH 2.0, pH 3.5, pH 5.0 지점의 비이온화 비율과 위장 흡수 원리를 해석한다.",
      targetTab: "science",
      scrollTarget: "phChartSvg",
      actionLabel: "pH 이온화 곡선으로 이동",
    },
    {
      id: "inquiry-9",
      no: 9,
      subject: "화학 반응의 세계",
      subjectClass: "subj-reaction",
      curriculumCode: "[12반응03-01, 02] 작용기 분류와 화학 반응",
      title: "탐구 9. 작용기 변환(에스터화 ↔ 가수분해)과 분석 검증",
      question: "페놀성 -OH가 아세톡시기(-OCOCH₃)로 전환되었는지, 또는 건조 중 다시 끊어졌는지 실험·산업 현장에서 어떻게 입증할까?",
      predict: "아세틸기가 끊어져 페놀성 -OH가 재생되면 FeCl₃와 보라색 착물을 만들고, LC-MS/MS에서 살리실산 고유 피크(m/z 137.024)가 급증할 것이다.",
      observe: "3D 아스피린 에스터(C–O) 가수분해 절단 부위와 반응 메커니즘을 확인한 뒤, QC 분석실에서 FeCl₃·MoNA 스펙트럼을 교차 검증한다.",
      targetTab: "science",
      viewerMode: "aspirin",
      viewerFocus: "acetoxy",
      scrollTarget: "viewer3dHost",
      actionLabel: "3D 가수분해 절단·메커니즘 이동",
    },
    {
      id: "inquiry-10",
      no: 10,
      subject: "화학 반응의 세계",
      subjectClass: "subj-reaction",
      curriculumCode: "[12반응03-04] 합성 의약품 · 전 과목 융합 설계",
      title: "탐구 10. 원료→완제 전주기 품질·약리·경제성 최적화",
      question: "목표 생산량(1,000 kg), 약전 QC 4항목 적합, 유통기한 24개월 이상, 정제당 제조원가 최소화를 모두 만족하는 운전 조건은?",
      predict: "PID 온도 제어, MSZW 내부 냉각(55~62%), 저온 건조(65~72℃), 적정 타정 압력(12~16 kN)과 방습 포장을 균형 있게 조합해야 최대 출하량과 흑자를 얻는다.",
      observe: "표준 최적 운전으로 60시간 완주 후 A/B 비교함과 29열 CSV·비교 CSV를 다운로드해 최적 공정 조건 보고서를 작성한다.",
      targetTab: "simulator",
      preset: "optimal",
      actionLabel: "표준 최적 기준 배치 적용",
    },
  ];

  // Export engine for Node verification
  const engineApi = {
    DEFAULT_CONTROLS,
    PRESETS,
    INQUIRY_TASKS,
    DATA_SHEET_COLUMNS,
    createInitialState,
    calculateStep,
    computePidCooling,
    evaluateFormulationAndStability,
    evaluateQualityAndFormulation,
    evaluateTechnoEconomics,
    buildExperimentDataSheet,
    buildBatchComparisonCsv,
    vanTHoffCsat,
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = engineApi;
  }
  if (typeof globalThis !== "undefined") {
    globalThis.__ASPIRIN_SIM_ENGINE__ = engineApi;
  }

  if (!IS_BROWSER) return;

  // === Browser Application Layer ===
  const CONTROL_IDS = {
    targetAmount: "targetAmount",
    reactorVolume: "reactorVolume",
    simSpeed: "simSpeed",
    feedRate: "feedRate",
    coolingFlow: "coolingFlow",
    catalystLoading: "catalystLoading",
    reactantRatio: "reactantRatio",
    coolingRate: "coolingRate",
    filterPressureControl: "filterPressureControl",
    dryerAirTemp: "dryerAirTemp",
    tabletForce: "tabletForce",
    packagingType: "packagingType",
    storageTemp: "storageTemp",
    pidEnabled: "pidEnabled",
    pidSetpoint: "pidSetpoint",
    pidKp: "pidKp",
    pidKi: "pidKi",
    pidKd: "pidKd",
  };

  const ELEMENT_IDS = {
    elapsedTime: "elapsedTime",
    runState: "runState",
    activeEvent: "activeEvent",
    releaseBadge: "releaseBadge",
    presetSelect: "presetSelect",
    valueChainBar: "valueChainBar",
    totalProduct: "totalProduct",
    releaseTablets: "releaseTablets",
    currentYield: "currentYield",
    freeSaMetric: "freeSaMetric",
    safeRatio: "safeRatio",
    bottleneck: "bottleneck",
    alarmLog: "alarmLog",
    targetList: "targetList",
    eventChecklist: "eventChecklist",
    reportModal: "reportModal",
    reportGrid: "reportGrid",
    reportSummary: "reportSummary",
    reportCauseList: "reportCauseList",
    conceptFeedback: "conceptFeedback",
    operationRecord: "operationRecord",
    eventEvaluation: "eventEvaluation",
    reportEvents: "reportEvents",
    dataSheetSummary: "dataSheetSummary",
    dataSheetTableHead: "dataSheetTableHead",
    dataSheetTableBody: "dataSheetTableBody",
    coolantBtn: "coolantBtn",
    interlockHint: "interlockHint",
    reactorTemp: "reactorTemp",
    reactorLoad: "reactorLoad",
    conversion: "conversion",
    crystalTemp: "crystalTemp",
    crystalLoad: "crystalLoad",
    crystalYield: "crystalYield",
    filterPressure: "filterPressure",
    filterLoad: "filterLoad",
    cakeResistance: "cakeResistance",
    dryerTemp: "dryerTemp",
    dryerLoad: "dryerLoad",
    moisture: "moisture",
    flow1: "flow1",
    flow2: "flow2",
    flow3: "flow3",
    feedRateValue: "feedRateValue",
    coolingFlowValue: "coolingFlowValue",
    catalystLoadingValue: "catalystLoadingValue",
    reactantRatioValue: "reactantRatioValue",
    coolingRateValue: "coolingRateValue",
    filterPressureValue: "filterPressureValue",
    dryerAirTempValue: "dryerAirTempValue",
    qcPassBadge: "qcPassBadge",
    coaAssay: "coaAssay",
    coaFreeSa: "coaFreeSa",
    coaLod: "coaLod",
    coaSideImpurity: "coaSideImpurity",
    tabletFlowBadge: "tabletFlowBadge",
    tabletFlowability: "tabletFlowability",
    atomEconomyMetric: "atomEconomyMetric",
    eFactorMetric: "eFactorMetric",
    releaseTablets100: "releaseTablets100",
    releaseTablets500: "releaseTablets500",
    releaseBlisters: "releaseBlisters",
    releaseDecisionReason: "releaseDecisionReason",
    tabletHardness: "tabletHardness",
    shelfLifeMonths: "shelfLifeMonths",
    teaStatusBadge: "teaStatusBadge",
    teaUnitCost: "teaUnitCost",
    teaTotalCost: "teaTotalCost",
    teaNetProfit: "teaNetProfit",
    teaBreakdown: "teaBreakdown",
    tabletForceValue: "tabletForceValue",
    packagingTypeValue: "packagingTypeValue",
    storageTempValue: "storageTempValue",
    pidReadout: "pidReadout",
    compareTableBody: "compareTableBody",
    compareChartSvg: "compareChartSvg",
    trendChartSvg: "trendChartSvg",
    mszwChartSvg: "mszwChartSvg",
    mszwStatusPill: "mszwStatusPill",
    interactivePfdSvg: "interactivePfdSvg",
    pfdInspector: "pfdInspector",
    qcOverallBanner: "qcOverallBanner",
    qcCoaTableBody: "qcCoaTableBody",
    fecl3Liquid: "fecl3Liquid",
    fecl3Label: "fecl3Label",
    fecl3Status: "fecl3Status",
    fecl3Structures: "fecl3Structures",
    msSourceCaption: "msSourceCaption",
    msSpectrumSvg: "msSpectrumSvg",
    msPeakDetail: "msPeakDetail",
    msLossTable: "msLossTable",
    fdaStorageNotes: "fdaStorageNotes",
    fdaRecallGrid: "fdaRecallGrid",
    compoundGrid: "compoundGrid",
    mechVerifySummary: "mechVerifySummary",
    mechStepButtons: "mechStepButtons",
    mechDiagramSvg: "mechDiagramSvg",
    mechStepDesc: "mechStepDesc",
    pesChartSvg: "pesChartSvg",
    phChartSvg: "phChartSvg",
    viewer3dFocusBar: "viewer3dFocusBar",
    viewer3dHost: "viewer3dHost",
    coxMechanismSvg: "coxMechanismSvg",
    viewer3dLegend: "viewer3dLegend",
    viewer3dHoverTip: "viewer3dHoverTip",
    viewer3dInfo: "viewer3dInfo",
    pharmacologyPanel: "pharmacologyPanel",
    literatureList: "literatureList",
    inquiryFilterBar: "inquiryFilterBar",
    inquiryGrid: "inquiryGrid",
  };

  const BUTTON_IDS = {
    start: "startBtn",
    pause: "pauseBtn",
    stop: "stopBtn",
    reset: "resetBtn",
    coolant: "coolantBtn",
    clearLog: "clearLogBtn",
    closeReport: "closeReportBtn",
    downloadCsv: "downloadCsvBtn",
    copyTsv: "copyTsvBtn",
    quickDownloadCsv: "quickDownloadCsvBtn",
    saveRun: "saveRunBtn",
    saveRunFromReport: "saveRunFromReportBtn",
    downloadCompareCsv: "downloadCompareCsvBtn",
    clearRuns: "clearRunsBtn",
    downloadPfdSvg: "downloadPfdSvgBtn",
    viewer3dRibbon: "viewer3dRibbonBtn",
    viewer3dLabels: "viewer3dLabelsBtn",
    viewer3dDist: "viewer3dDistBtn",
    viewer3dZoomFull: "viewer3dZoomFullBtn",
    viewer3dReset: "viewer3dResetBtn",
  };

  const TAB_IDS = {
    simulator: "simulatorTab",
    flow: "flowTab",
    qc: "qcTab",
    science: "scienceTab",
    learning: "learningTab",
    inquiry: "inquiryTab",
  };

  const controls = Object.fromEntries(Object.entries(CONTROL_IDS).map(([k, id]) => [k, document.getElementById(id)]));
  const elements = Object.fromEntries(Object.entries(ELEMENT_IDS).map(([k, id]) => [k, document.getElementById(id)]));
  const buttons = Object.fromEntries(Object.entries(BUTTON_IDS).map(([k, id]) => [k, document.getElementById(id)]));
  const tabs = Object.fromEntries(Object.entries(TAB_IDS).map(([k, id]) => [k, document.getElementById(id)]));
  const RUNS_STORAGE_KEY = "aspirin_sim_runs_v22";

  function loadSavedRuns() {
    try {
      const raw = localStorage.getItem(RUNS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistSavedRuns(runs) {
    try {
      localStorage.setItem(RUNS_STORAGE_KEY, JSON.stringify(runs));
    } catch {
      // Ignore storage quota or private mode failures
    }
  }

  const state = Object.assign(createInitialState(), { savedRuns: loadSavedRuns() });

  function getControlValues() {
    const reactorVolumeL = clamp(Number(controls.reactorVolume.value) || 5000, 100, 100000);
    return {
      targetAmountKg: clamp(Number(controls.targetAmount.value) || 1000, 10, 50000),
      reactorVolumeL,
      simSpeed: clamp(Number(controls.simSpeed.value) || 1, 1, 4),
      feedRate: Number(controls.feedRate.value),
      coolingFlow: Number(controls.coolingFlow.value),
      catalystLoading: Number(controls.catalystLoading.value),
      reactantRatio: Number(controls.reactantRatio.value) / 100,
      coolingRate: Number(controls.coolingRate.value),
      filterPressure: Number(controls.filterPressureControl.value),
      dryerAirTemp: Number(controls.dryerAirTemp.value),
      tabletForce: clamp(Number(controls.tabletForce.value) || 14, 6, 24),
      packagingType: controls.packagingType.value || "alu_alu",
      storageTemp: clamp(Number(controls.storageTemp.value) || 25, 15, 45),
      pidEnabled: Boolean(controls.pidEnabled.checked),
      pidSetpoint: clamp(Number(controls.pidSetpoint.value) || 75, 60, 90),
      pidKp: clamp(Number.isFinite(Number(controls.pidKp.value)) ? Number(controls.pidKp.value) : 4.0, 0, 20),
      pidKi: clamp(Number.isFinite(Number(controls.pidKi.value)) ? Number(controls.pidKi.value) : 0.8, 0, 10),
      pidKd: clamp(Number.isFinite(Number(controls.pidKd.value)) ? Number(controls.pidKd.value) : 1.0, 0, 10),
    };
  }

  function processSnapshot() {
    return {
      reactorTempK: state.reactorTempK,
      crystalTempC: state.crystalTempC,
      dryerTempC: state.dryerTempC,
      moisture: state.moisture,
      freeSalicylicPct: state.freeSalicylicPct,
      sideImpurityPct: state.sideImpurityPct,
      cakeResistance: state.cakeResistance,
      fouling: state.fouling,
      finesFraction: state.finesFraction,
    };
  }

  function maybeTriggerEvent() {
    if (state.event || state.elapsed < 8) return;
    const event = EVENT_SCHEDULE[state.elapsed];
    if (!event) return;
    const eventRecord = {
      id: `${event.type}-${state.elapsed}`,
      type: event.type,
      label: event.label,
      startedAt: state.elapsed,
      resolvedAt: null,
      duration: null,
      resolved: false,
    };
    state.event = { ...event, recordId: eventRecord.id, startedAt: state.elapsed };
    state.eventRecords.push(eventRecord);
    addLog(event.label, event.tip, "warn");
  }

  function evaluateEventResolution(metrics) {
    if (!state.event) return false;
    const c = getControlValues();
    let resolved = false;
    let message = "";

    if (state.event.type === "heat") {
      resolved = c.feedRate <= 50 && c.coolingFlow >= 72 && c.catalystLoading <= 55 && metrics.reactorTempC < 86 && metrics.loads.reactor < 78;
      message = "냉각수 유량 증가, 촉매 투입량 감소, 공급량 조정으로 반응기 발열 조건이 안정화되었습니다.";
    } else if (state.event.type === "filter") {
      resolved = c.feedRate <= 58 && c.filterPressure >= 62 && c.filterPressure <= 86 && metrics.cakeResistance < 2.15 && metrics.loads.filter < 78;
      message = "여과 압력과 공급량 조정으로 필터 케이크 저항과 여과 부하가 안정화되었습니다.";
    } else if (state.event.type === "crystal") {
      resolved = c.coolingRate >= 55 && c.coolingRate <= 65 && metrics.crystalTempC < 34 && metrics.loads.crystallizer < 78;
      message = "결정화기 냉각 속도를 적정 범위로 맞춰 과포화와 결정화 부하가 안정화되었습니다.";
    }

    if (!resolved) return false;
    addLog("공정 이벤트 해결", message, "success");
    const record = state.eventRecords.find((item) => item.id === state.event.recordId);
    if (record) {
      record.resolved = true;
      record.resolvedAt = state.elapsed;
      record.duration = Math.max(state.elapsed - record.startedAt, 0);
    }
    state.event = null;
    return true;
  }

  function tick() {
    if (!state.running) return;
    maybeTriggerEvent();
    const c = getControlValues();
    if (c.pidEnabled) {
      const pidRes = computePidCooling(state.reactorTempK - 273.15, state.pidState, c, DEFAULT_CONTROLS.coolingFlow);
      c.coolingFlow = pidRes.coolingFlow;
      controls.coolingFlow.value = String(Math.round(pidRes.coolingFlow));
      state.pidState = pidRes.nextPidState;
    }
    const metrics = calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
    Object.assign(state, metrics.nextState);
    state.elapsed += 1;
    state.totalProduct += metrics.finalProductKg * 1000;
    state.totalTheoretical += metrics.theoreticalAspirinKg * 1000;
    state.totalFeedKg += metrics.feedKgPerH;
    state.yieldSum += metrics.instantaneousYield;
    state.tickCount += 1;

    Object.keys(state.controlSums).forEach((key) => {
      state.controlSums[key] += c[key];
    });
    state.controlSamples += 1;
    if (metrics.safe) state.safeTicks += 1;
    state.lastMetrics = metrics;

    const relNow = evaluateQualityAndFormulation(state.totalProduct, metrics, c);
    const teaNow = evaluateTechnoEconomics(state.totalFeedKg, metrics, relNow, c, state.elapsed);
    state.history.push({
      t: state.elapsed,
      pidMode: c.pidEnabled ? "PID자동" : "수동",
      feedRate: c.feedRate,
      coolingFlow: c.coolingFlow,
      catalystLoading: c.catalystLoading,
      reactantRatio: c.reactantRatio,
      coolingRate: c.coolingRate,
      filterPressure: c.filterPressure,
      dryerAirTemp: c.dryerAirTemp,
      reactorTempC: metrics.reactorTempC,
      conversion: metrics.conversion,
      crystalTempC: metrics.crystalTempC,
      mszwStatus: metrics.mszwExceeded ? "이탈" : "적정",
      finesPct: metrics.finesFraction * 100,
      cakeResistance: metrics.cakeResistance,
      dryerTempC: metrics.dryerTempC,
      lodPct: metrics.moisture,
      freeSaPct: metrics.freeSalicylicPct,
      sideImpurityPct: metrics.sideImpurityPct,
      assayPct: metrics.assayPct,
      yieldPct: metrics.instantaneousYield,
      eFactor: metrics.eFactor,
      hardnessKp: relNow.formulation.hardnessKp,
      shelfLifeMonths: relNow.formulation.shelfLifeMonths,
      unitCostKrw: teaNow.unitCostKrw,
      cumulativeApiKg: relNow.totalProductKg,
      releasableTablets100: relNow.tablets100,
      qcStatus: metrics.qcPassed ? "적합" : "부적합(OOS)",
      activeEvent: state.event ? state.event.label : "없음",
      productConc: metrics.productConcentration,
    });
    if (state.history.length > 60) state.history.shift();

    if (evaluateEventResolution(metrics)) {
      state.lastMetrics = calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
    }

    if (metrics.loads.reactor > 100 || metrics.reactorTempC >= 150) {
      state.running = false;
      state.pausedByInterlock = true;
      state.interlockCount += 1;
      addLog("공정 비상 정지", "반응기 부하 또는 온도가 한계치를 초과했습니다. 공급량을 낮추거나 비상 냉각수를 투입하십시오.", "danger");
    }

    render();
    if (state.elapsed >= 60) finishSimulation();
  }

  function render() {
    updateControlLabels();
    const c = getControlValues();
    const metrics = state.lastMetrics || calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
    const rel = evaluateQualityAndFormulation(state.totalProduct, metrics, c);
    const tea = evaluateTechnoEconomics(state.totalFeedKg, metrics, rel, c, state.elapsed);

    elements.elapsedTime.textContent = `${String(state.elapsed).padStart(2, "0")} h`;
    elements.totalProduct.textContent = `${Math.round(state.totalProduct).toLocaleString("ko-KR")} g`;
    elements.releaseTablets.textContent = rel.qcPassed
      ? `${rel.tablets100.toLocaleString("ko-KR")} 정`
      : "0 정 (반려)";
    elements.currentYield.textContent = percent(metrics.instantaneousYield, 1);
    elements.freeSaMetric.textContent = `${fmt(metrics.freeSalicylicPct, 3)} %`;
    elements.safeRatio.textContent = percent((state.safeTicks / Math.max(state.tickCount, 1)) * 100);
    elements.bottleneck.textContent = UNIT_NAMES[metrics.bottleneck] || UNIT_NAMES.none;

    renderUnitReadouts(metrics);
    setUnitStatus("reactor", metrics.loads.reactor);
    setUnitStatus("crystallizer", metrics.loads.crystallizer);
    setUnitStatus("filter", metrics.loads.filter);
    setUnitStatus("dryer", metrics.loads.dryer);
    updateRunState();
    renderValueChain(metrics, rel);
    renderDownstreamPanel(metrics, rel, tea);
    renderTrendChart();
    renderMszwChart(metrics);
    renderTargets(metrics);
    renderEventChecklist(metrics, c);
    renderAlarmLog();
    if (buttons.quickDownloadCsv) {
      buttons.quickDownloadCsv.textContent = state.history.length ? `로그 CSV (${state.history.length}h)` : "로그 CSV";
    }
    renderInteractivePfd(metrics, rel);
    renderQcTab(metrics, rel);
    renderBatchCompare();
  }

  function switchConsolePane(paneName) {
    const targetPane = paneName === "downstream" ? "downstream" : "upstream";
    document.querySelectorAll(".console-tab-btn").forEach((btn) => {
      const isActive = btn.getAttribute("data-console-pane") === targetPane;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    document.querySelectorAll(".console-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.getAttribute("data-console-pane") === targetPane);
    });
  }

  function activateTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    Object.entries(tabs).forEach(([k, p]) => p.classList.toggle("active", k === tabName));
    if (tabName === "science") {
      requestAnimationFrame(() => refresh3dView());
    }
  }

  function applyCustomInquiryControls(customCfg, labelText) {
    clearInterval(state.timer);
    const merged = { ...DEFAULT_CONTROLS, ...PRESETS.optimal, ...customCfg };
    const keepUi = {
      savedRuns: state.savedRuns,
      activePreset: null,
      selectedInquirySubject: state.selectedInquirySubject,
      viewer3dMode: state.viewer3dMode,
      viewer3dMechStep: state.viewer3dMechStep,
      viewer3dFocus: state.viewer3dFocus,
      viewer3dShowRibbon: state.viewer3dShowRibbon,
      viewer3dShowLabels: state.viewer3dShowLabels,
      viewer3dShowDist: state.viewer3dShowDist,
    };
    Object.assign(state, createInitialState(), keepUi);
    applyControlsObject(merged);
    if (elements.presetSelect) elements.presetSelect.value = "";
    const c = getControlValues();
    state.lastMetrics = calculateStep(processSnapshot(), c, state.event, false);
    addLog("탐구 조건 적용", `'${labelText}' 탐구 실험 파라미터를 적용했습니다.`, "success");
    render();
  }

  function launchInquiryTask(taskId) {
    const task = INQUIRY_TASKS.find((item) => item.id === taskId);
    if (!task) return;

    if (task.preset) {
      applyPreset(task.preset);
      switchConsolePane("upstream");
    } else if (task.customControls) {
      applyCustomInquiryControls(task.customControls, task.customLabel || task.title);
      const hasDownstream = ["packagingType", "storageTemp", "tabletForce"].some((k) => k in task.customControls);
      switchConsolePane(hasDownstream ? "downstream" : "upstream");
    }

    if (task.viewerMode) {
      state.viewer3dMode = task.viewerMode;
      state.viewer3dFocus = task.viewerFocus || "all";
      document.querySelectorAll("[data-3d-mode]").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-3d-mode") === task.viewerMode);
      });
    }

    activateTab(task.targetTab || "simulator");

    if (task.scrollTarget) {
      requestAnimationFrame(() => {
        const el = document.getElementById(task.scrollTarget);
        if (el && el.scrollIntoView) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  }

  function renderInquiryTab() {
    if (!elements.inquiryFilterBar || !elements.inquiryGrid) return;
    const subjects = [
      ["all", `전체 (${INQUIRY_TASKS.length})`],
      ["화학", `화학 (${INQUIRY_TASKS.filter((t) => t.subject === "화학").length})`],
      ["물질과 에너지", `물질과 에너지 (${INQUIRY_TASKS.filter((t) => t.subject === "물질과 에너지").length})`],
      ["화학 반응의 세계", `화학 반응의 세계 (${INQUIRY_TASKS.filter((t) => t.subject === "화학 반응의 세계").length})`],
    ];

    elements.inquiryFilterBar.innerHTML = subjects
      .map(([key, label]) => `<button type="button" class="inquiry-filter-btn${state.selectedInquirySubject === key ? " active" : ""}" data-inquiry-subject="${key}">${label}</button>`)
      .join("");

    elements.inquiryFilterBar.querySelectorAll("[data-inquiry-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedInquirySubject = btn.getAttribute("data-inquiry-subject");
        renderInquiryTab();
      });
    });

    const filtered = state.selectedInquirySubject === "all"
      ? INQUIRY_TASKS
      : INQUIRY_TASKS.filter((t) => t.subject === state.selectedInquirySubject);

    elements.inquiryGrid.innerHTML = filtered
      .map((t) => `
        <article class="inquiry-card" data-inquiry-id="${t.id}">
          <div class="inquiry-card-meta">
            <span class="subject-pill ${t.subjectClass}">${t.subject}</span>
            <span class="curr-code">${t.curriculumCode}</span>
          </div>
          <h3>${t.title}</h3>
          <p class="question">${t.question}</p>
          <ul>
            <li><strong>예측:</strong> ${t.predict}</li>
            <li><strong>연동 관찰:</strong> ${t.observe}</li>
          </ul>
          <div class="inquiry-card-actions">
            <button type="button" class="btn small primary" data-launch-inquiry="${t.id}">${t.actionLabel}</button>
          </div>
        </article>
      `)
      .join("");

    elements.inquiryGrid.querySelectorAll("[data-launch-inquiry]").forEach((btn) => {
      btn.addEventListener("click", () => launchInquiryTask(btn.getAttribute("data-launch-inquiry")));
    });
  }

  function renderUnitReadouts(metrics) {
    elements.reactorTemp.textContent = `${fmt(metrics.reactorTempC)} ℃`;
    elements.reactorLoad.textContent = percent(metrics.loads.reactor);
    elements.conversion.textContent = percent(metrics.conversion, 1);
    elements.crystalTemp.textContent = `${fmt(metrics.crystalTempC)} ℃`;
    elements.crystalLoad.textContent = percent(metrics.loads.crystallizer);
    elements.crystalYield.textContent = `${fmt(metrics.crystalEfficiency, 1)}% / 미세 ${Math.round(metrics.finesFraction * 100)}%`;
    elements.filterPressure.textContent = `${Math.round(metrics.pressureKpa)} kPa`;
    elements.filterLoad.textContent = percent(metrics.loads.filter);
    elements.cakeResistance.textContent = fmt(metrics.cakeResistance, 2);
    elements.dryerTemp.textContent = `${fmt(metrics.dryerTempC)} ℃`;
    elements.dryerLoad.textContent = percent(metrics.loads.dryer);
    elements.moisture.textContent = `${fmt(metrics.moisture, 2)} %`;
    elements.flow1.innerHTML = `<small>반응액</small><strong>${kgPerHour(metrics.flows[0])}</strong>`;
    elements.flow2.innerHTML = `<small>슬러리</small><strong>${kgPerHour(metrics.flows[1])}</strong>`;
    elements.flow3.innerHTML = `<small>습윤 결정</small><strong>${kgPerHour(metrics.flows[2])}</strong>`;
  }

  function setUnitStatus(unit, load) {
    const card = document.getElementById(`unit-${unit}`);
    const badge = document.querySelector(`[data-unit-status="${unit}"]`);
    const gauge = document.getElementById(unit === "crystallizer" ? "crystalGauge" : `${unit}Gauge`);
    const status = load >= 95 ? "danger" : load >= 80 ? "warn" : "stable";
    card.classList.remove("stable", "warn", "danger");
    card.classList.add(status);
    badge.className = `unit-badge ${status}`;
    badge.textContent = status === "danger" ? "Danger" : status === "warn" ? "Warning" : "Stable";
    gauge.style.width = `${clamp(load, 0, 100)}%`;
    gauge.style.background = status === "danger" ? "var(--danger)" : status === "warn" ? "var(--warn)" : "var(--stable)";
  }

  function updateRunState() {
    elements.runState.className = "status-pill";
    if (state.pausedByInterlock) {
      elements.runState.classList.add("danger");
      elements.runState.textContent = "비상 정지";
    } else if (state.running) {
      elements.runState.classList.add("stable");
      elements.runState.textContent = "운전 중";
    } else {
      elements.runState.classList.add("neutral");
      elements.runState.textContent = state.elapsed > 0 ? "일시정지" : "대기";
    }

    elements.activeEvent.className = "status-pill";
    if (state.event) {
      elements.activeEvent.classList.add("warn");
      elements.activeEvent.textContent = state.event.label;
    } else {
      elements.activeEvent.classList.add("neutral");
      elements.activeEvent.textContent = "이벤트 없음";
    }

    elements.coolantBtn.disabled = !state.pausedByInterlock || state.coolantFlushing;
    elements.interlockHint.textContent = state.pausedByInterlock
      ? "인터록 활성 상태입니다. 비상 냉각수 투입 후 공급량과 냉각 조건을 안정화하십시오."
      : "반응기 부하 100% 또는 150℃ 이상이면 인터록이 작동합니다.";
  }

  function renderValueChain(metrics, rel) {
    const c = getControlValues();
    const nodes = [
      { no: "01", title: "원료 준비", val: `${c.reactantRatio.toFixed(2)} eq`, st: Math.abs(c.reactantRatio - 1.08) > 0.16 ? "warn" : "stable" },
      { no: "02", title: "반응기", val: `${fmt(metrics.reactorTempC)}℃ · X ${fmt(metrics.conversion, 0)}%`, st: metrics.loads.reactor >= 95 ? "danger" : metrics.loads.reactor >= 80 ? "warn" : "stable" },
      { no: "03", title: "결정화기", val: metrics.mszwExceeded ? "MSZW 이탈" : `${fmt(metrics.crystalTempC)}℃ 적정`, st: metrics.mszwExceeded ? "warn" : "stable" },
      { no: "04", title: "여과기", val: `저항 ${fmt(metrics.cakeResistance, 2)}`, st: metrics.loads.filter >= 95 ? "danger" : metrics.loads.filter >= 80 ? "warn" : "stable" },
      { no: "05", title: "건조기", val: `LOD ${fmt(metrics.moisture, 2)}%`, st: !metrics.qcChecks.lod ? "warn" : "stable" },
      { no: "06", title: "약전 QC", val: metrics.qcPassed ? "CoA 적합" : "OOS 반려", st: metrics.qcPassed ? "stable" : "danger" },
      { no: "07", title: "제형·포장", val: metrics.tabletFlowability.split(" ")[0], st: metrics.tabletFlowClass },
      { no: "08", title: "완제 출하", val: metrics.qcPassed ? `${rel.tablets100.toLocaleString("ko-KR")}정` : "출하 보류", st: metrics.qcPassed ? "stable" : "danger" },
    ];
    elements.valueChainBar.innerHTML = nodes
      .map((n) => `<div class="vc-node ${n.st}"><div class="vc-head"><span>${n.no}</span><strong>${n.title}</strong></div><small>${n.val}</small></div>`)
      .join("");

    elements.releaseBadge.className = `status-pill ${metrics.qcPassed ? "stable" : "danger"}`;
    elements.releaseBadge.textContent = metrics.qcPassed ? "완제의약품 출하 가능 (QC 적합)" : "출하 반려 (QC OOS 불합격)";
  }

  function renderDownstreamPanel(metrics, rel, tea) {
    const f = rel.formulation;
    elements.qcPassBadge.className = `status-pill ${metrics.qcPassed ? "stable" : "danger"}`;
    elements.qcPassBadge.textContent = metrics.qcPassed ? "USP/KP 적합" : "규격 이탈 (OOS)";
    elements.coaAssay.textContent = `${fmt(metrics.assayPct, 2)} %`;
    elements.coaFreeSa.textContent = `${fmt(metrics.freeSalicylicPct, 3)} %`;
    elements.coaLod.textContent = `${fmt(metrics.moisture, 2)} %`;
    elements.coaSideImpurity.textContent = `${fmt(metrics.sideImpurityPct, 3)} %`;

    elements.tabletFlowBadge.className = `status-pill ${metrics.tabletFlowClass}`;
    elements.tabletFlowBadge.textContent = metrics.tabletFlowability.split(" ")[0];
    elements.tabletFlowability.textContent = metrics.tabletFlowability;
    elements.tabletHardness.textContent = `${fmt(f.hardnessKp, 1)} kp (붕해 ${fmt(f.disintegrationMin, 1)}분)${f.cappingRisk ? " · 캐핑위험" : ""}`;
    elements.shelfLifeMonths.textContent = `${f.shelfLifeMonths}개월 (${f.packagingLabel}, ${f.storageTemp}℃)`;
    elements.atomEconomyMetric.textContent = `${BASE.atomEconomyPct.toFixed(1)}%`;
    elements.eFactorMetric.textContent = fmt(metrics.eFactor, 2);
    elements.releaseTablets100.textContent = `${rel.tablets100.toLocaleString("ko-KR")} 정`;
    elements.releaseTablets500.textContent = `${rel.tablets500.toLocaleString("ko-KR")} 정`;
    elements.releaseBlisters.textContent = `${rel.blisters30.toLocaleString("ko-KR")} 팩`;

    elements.releaseDecisionReason.textContent = metrics.qcPassed
      ? `약전 4개 항목 적합 · 타정 수율 ${(f.adjustedFormYield * 100).toFixed(0)}% · 예상 유통기한 ${f.shelfLifeMonths}개월(${f.packagingLabel}) 기준으로 완제의약품 출하 승인됩니다.`
      : `QC 규격 이탈(${rel.failReasons.join(", ")})로 완제의약품 출하가 반려되었습니다. 건조 온도·여과 압력 또는 반응 온도를 조정하십시오.`;

    const teaProfitable = rel.qcPassed && tea.netProfitKrw > 0;
    elements.teaStatusBadge.className = `status-pill ${teaProfitable ? "stable" : "danger"}`;
    elements.teaStatusBadge.textContent = !rel.qcPassed ? "OOS 폐기 손실" : tea.netProfitKrw > 0 ? "흑자 운전" : "적자 운전";
    elements.teaUnitCost.textContent = `${fmt(tea.unitCostKrw, 2)} 원/정`;
    elements.teaTotalCost.textContent = `${Math.round(tea.totalCostKrw / 10000).toLocaleString("ko-KR")} 만원`;
    elements.teaNetProfit.textContent = `${tea.netProfitKrw >= 0 ? "+" : ""}${Math.round(tea.netProfitKrw / 10000).toLocaleString("ko-KR")} 만원`;
    elements.teaBreakdown.textContent = `원료 ${Math.round(tea.rawMaterialCostKrw / 10000)}만 · 유틸리티 ${Math.round(tea.utilityCostKrw / 10000)}만 · 폐수/폐기 ${Math.round(tea.wasteCostKrw / 10000)}만 · 포장 ${Math.round(tea.packagingCostKrw / 10000)}만${tea.reworkCostKrw > 0 ? ` · OOS폐기 ${Math.round(tea.reworkCostKrw / 10000)}만` : ""}`;
  }

  function renderTrendChart() {
    const svg = elements.trendChartSvg;
    const pts = state.history.length ? state.history : [{ t: 0, reactorTempC: state.reactorTempK - 273.15, yieldPct: 68, freeSaPct: state.freeSalicylicPct }];
    const W = 540;
    const H = 200;
    const pad = { l: 38, r: 14, t: 14, b: 26 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;

    const xOf = (t) => pad.l + (clamp(t, 0, 60) / 60) * iw;
    const yTemp = (val) => pad.t + ih - (clamp(val, 20, 150) - 20) / 130 * ih;
    const yPct = (val) => pad.t + ih - (clamp(val, 0, 100) / 100) * ih;

    const lineFor = (getter, yFn) => pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${xOf(p.t).toFixed(1)} ${yFn(getter(p)).toFixed(1)}`).join(" ");

    let grid = "";
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = yPct(v).toFixed(1);
      grid += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e6eef1" stroke-width="1"/>`;
      grid += `<text x="${pad.l - 6}" y="${Number(y) + 4}" text-anchor="end" font-size="10" fill="#60727a">${v}</text>`;
    });
    [0, 15, 30, 45, 60].forEach((t) => {
      const x = xOf(t).toFixed(1);
      grid += `<text x="${x}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#60727a">${t}h</text>`;
    });

    const fsaLimitY = yPct(10).toFixed(1);
    svg.innerHTML = `${grid}
      <line x1="${pad.l}" y1="${fsaLimitY}" x2="${W - pad.r}" y2="${fsaLimitY}" stroke="#d9821f" stroke-dasharray="4 4" stroke-width="1"/>
      <text x="${W - pad.r - 4}" y="${Number(fsaLimitY) - 3}" text-anchor="end" font-size="9" fill="#d9821f">유리SA 한도 0.10%(×100)</text>
      <path d="${lineFor((p) => p.reactorTempC, yTemp)}" fill="none" stroke="#c9342f" stroke-width="2.2"/>
      <path d="${lineFor((p) => p.yieldPct, yPct)}" fill="none" stroke="#0d8f8a" stroke-width="2.2"/>
      <path d="${lineFor((p) => p.freeSaPct * 100, yPct)}" fill="none" stroke="#d9821f" stroke-width="2.2"/>`;
  }

  function renderMszwChart(metrics) {
    const svg = elements.mszwChartSvg;
    const W = 540;
    const H = 200;
    const pad = { l: 42, r: 16, t: 16, b: 28 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;

    const xOf = (t) => pad.l + (clamp(t, 0, 70) / 70) * iw;
    const yOf = (c) => pad.t + ih - (clamp(c, 0, 0.9) / 0.9) * ih;

    const temps = [];
    for (let t = 0; t <= 70; t += 5) temps.push(t);
    const satPath = temps.map((t, i) => `${i === 0 ? "M" : "L"}${xOf(t).toFixed(1)} ${yOf(vanTHoffCsat(t)).toFixed(1)}`).join(" ");
    const mszwPath = temps.map((t, i) => `${i === 0 ? "M" : "L"}${xOf(t).toFixed(1)} ${yOf(vanTHoffCsat(t) * 1.78).toFixed(1)}`).join(" ");
    const zoneArea = `${satPath} ` + temps.slice().reverse().map((t) => `L${xOf(t).toFixed(1)} ${yOf(vanTHoffCsat(t) * 1.78).toFixed(1)}`).join(" ") + " Z";

    const opX = xOf(metrics.crystalTempC).toFixed(1);
    const opY = yOf(metrics.productConcentration).toFixed(1);
    const ptColor = metrics.mszwExceeded ? "#c9342f" : "#086b70";

    elements.mszwStatusPill.className = `status-pill ${metrics.mszwExceeded ? "danger" : "stable"}`;
    elements.mszwStatusPill.textContent = metrics.mszwExceeded ? "MSZW 이탈 (미세결정 폭주)" : "준안정대(MSZW) 적정";

    svg.innerHTML = `
      <path d="${zoneArea}" fill="#e6f7f5" stroke="none"/>
      <path d="${satPath}" fill="none" stroke="#0d8f8a" stroke-width="2.2"/>
      <path d="${mszwPath}" fill="none" stroke="#d9821f" stroke-dasharray="5 4" stroke-width="2"/>
      <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#b8c7ce"/>
      <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#b8c7ce"/>
      <text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#60727a">결정화기 온도 (℃)</text>
      <text x="${pad.l + 8}" y="${pad.t + 12}" font-size="10" fill="#d9821f">과포화 상한 (MSZW)</text>
      <text x="${W - pad.r - 8}" y="${H - pad.b - 8}" text-anchor="end" font-size="10" fill="#0d8f8a">포화 용해도 Csat(T)</text>
      <circle cx="${opX}" cy="${opY}" r="6.5" fill="${ptColor}" stroke="#ffffff" stroke-width="2"/>
      <text x="${Number(opX) + 10}" y="${Number(opY) - 4}" font-size="10" font-weight="bold" fill="${ptColor}">운전점 (${fmt(metrics.crystalTempC)}℃)</text>
    `;
  }

  function renderTargets(metrics) {
    elements.targetList.innerHTML = OPERATING_TARGETS.map((target) => {
      const ok = target.check(metrics);
      return `<li class="${ok ? "ok" : "warn"}"><span>${target.label} <small>${target.range}</small></span><strong>${target.value(metrics)}</strong></li>`;
    }).join("");
  }

  function renderEventChecklist(metrics, c) {
    if (!state.event) {
      elements.eventChecklist.innerHTML = '<p class="checklist-empty">활성 이벤트가 없습니다.</p>';
      return;
    }
    const checks = {
      heat: [
        { label: "원료 유입 ≤ 50 kg/h", ok: c.feedRate <= 50, value: `${Math.round(c.feedRate)} kg/h` },
        { label: "냉각수 유량 ≥ 72%", ok: c.coolingFlow >= 72, value: percent(c.coolingFlow) },
        { label: "촉매 투입량 ≤ 55%", ok: c.catalystLoading <= 55, value: percent(c.catalystLoading) },
        { label: "반응기 온도 < 86℃", ok: metrics.reactorTempC < 86, value: `${fmt(metrics.reactorTempC)}℃` },
      ],
      filter: [
        { label: "원료 유입 ≤ 58 kg/h", ok: c.feedRate <= 58, value: `${Math.round(c.feedRate)} kg/h` },
        { label: "여과 압력 62~86%", ok: inRange(c.filterPressure, 62, 86), value: percent(c.filterPressure) },
        { label: "케이크 저항 < 2.15", ok: metrics.cakeResistance < 2.15, value: fmt(metrics.cakeResistance, 2) },
        { label: "여과기 부하 < 78%", ok: metrics.loads.filter < 78, value: percent(metrics.loads.filter) },
      ],
      crystal: [
        { label: "냉각 속도 55~65%", ok: inRange(c.coolingRate, 55, 65), value: percent(c.coolingRate) },
        { label: "결정화기 온도 < 34℃", ok: metrics.crystalTempC < 34, value: `${fmt(metrics.crystalTempC)}℃` },
        { label: "결정화기 부하 < 78%", ok: metrics.loads.crystallizer < 78, value: percent(metrics.loads.crystallizer) },
      ],
    };
    const items = (checks[state.event.type] || [])
      .map((item) => `<li class="${item.ok ? "ok" : "warn"}"><span>${item.label}</span><strong>${item.value}</strong></li>`)
      .join("");
    elements.eventChecklist.innerHTML = `<p class="checklist-title">${state.event.label} 해결 조건</p><ul>${items}</ul>`;
  }

  function addLog(title, message, level = "warn") {
    state.logs.unshift({ time: state.elapsed, title, message, level });
    if (state.logs.length > 14) state.logs.pop();
    renderAlarmLog();
  }

  function renderAlarmLog() {
    if (!state.logs.length) {
      elements.alarmLog.innerHTML = '<div class="alarm-item"><strong>대기</strong>공정 이벤트가 발생하면 이곳에 기록됩니다.</div>';
      return;
    }
    elements.alarmLog.innerHTML = state.logs
      .map((log) => `<div class="alarm-item ${log.level}"><strong>${String(log.time).padStart(2, "0")} h · ${log.title}</strong>${log.message}</div>`)
      .join("");
  }

  function updateControlLabels() {
    elements.feedRateValue.textContent = `${controls.feedRate.value} kg/h`;
    elements.coolingFlowValue.textContent = `${controls.coolingFlow.value} %`;
    elements.catalystLoadingValue.textContent = `${controls.catalystLoading.value} %`;
    elements.reactantRatioValue.textContent = `${fmt(Number(controls.reactantRatio.value) / 100, 2)} eq`;
    elements.coolingRateValue.textContent = `${controls.coolingRate.value} %`;
    elements.filterPressureValue.textContent = `${controls.filterPressureControl.value} %`;
    elements.dryerAirTempValue.textContent = `${controls.dryerAirTemp.value} ℃`;
    elements.tabletForceValue.textContent = `${controls.tabletForce.value} kN`;
    elements.packagingTypeValue.textContent = PACKAGING_META[controls.packagingType.value]?.label || controls.packagingType.value;
    elements.storageTempValue.textContent = `${controls.storageTemp.value} ℃`;
    controls.coolingFlow.disabled = Boolean(controls.pidEnabled.checked);
    elements.pidReadout.textContent = controls.pidEnabled.checked
      ? `PID 활성 · 목표 ${controls.pidSetpoint.value}℃ · 냉각수 ${controls.coolingFlow.value}% (오버슈트 ${fmt(state.pidState.maxOvershoot, 1)}℃)`
      : "수동 모드 (PID 비활성 · 슬라이더 직접 제어)";
  }

  // === Interactive 14-Stage End-to-End PFD ===
  function renderInteractivePfd(metrics, rel) {
    const svg = elements.interactivePfdSvg;
    const c = getControlValues();
    const fillMap = {
      step: "#f9fbfc",
      utility: "#fff8f7",
      core: "#eefafa",
      qc: "#f5f0ff",
      product: "#e7f7ef",
    };
    const strokeMap = {
      step: "#0d8f8a",
      utility: "#c9342f",
      core: "#086b70",
      qc: "#6b46c1",
      product: "#1f9d67",
    };

    const liveMetricByStage = {
      raw: `${c.reactantRatio.toFixed(2)} eq`,
      dissolve: `${fmt(metrics.feedKgPerH, 1)} kg/h`,
      feed: `${c.feedRate} kg/h`,
      catalyst: `${c.catalystLoading}% 투입`,
      reactor: `${fmt(metrics.reactorTempC)}℃ · X=${fmt(metrics.conversion, 0)}%`,
      quench: `${fmt(metrics.flows[0], 1)} kg/h`,
      crystallizer: metrics.mszwExceeded ? "MSZW 이탈" : `${fmt(metrics.crystalTempC)}℃`,
      filter: `저항 ${fmt(metrics.cakeResistance, 2)}`,
      dryer: `LOD ${fmt(metrics.moisture, 2)}%`,
      qc: metrics.qcPassed ? "CoA 적합" : "OOS 반려",
      milling: `미세율 ${Math.round(metrics.finesFraction * 100)}%`,
      blending: metrics.tabletFlowability.split(" ")[0],
      tableting: `수율 ${Math.round(rel.formulation.adjustedFormYield * 100)}% · ${fmt(rel.formulation.hardnessKp, 1)}kp`,
      packaging: metrics.qcPassed ? `${rel.tablets100.toLocaleString("ko-KR")}정 · ${rel.formulation.shelfLifeMonths}개월` : "출하 보류",
    };

    const defs = `<defs><marker id="pfdArrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#086b70"/></marker><marker id="pfdArrowWarn" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#c9342f"/></marker></defs>`;
    const legendItems = [
      { x: 30, label: "일반 공정", fill: fillMap.step, stroke: strokeMap.step },
      { x: 145, label: "핵심 4단계", fill: fillMap.core, stroke: strokeMap.core },
      { x: 265, label: "촉매·유틸리티", fill: fillMap.utility, stroke: strokeMap.utility },
      { x: 410, label: "약전 QC", fill: fillMap.qc, stroke: strokeMap.qc },
      { x: 520, label: "완제 출하", fill: fillMap.product, stroke: strokeMap.product },
    ];
    const legendBar = legendItems.map((it) => `
      <rect x="${it.x}" y="10" width="14" height="14" rx="3" fill="${it.fill}" stroke="${it.stroke}" stroke-width="2"/>
      <text x="${it.x + 20}" y="21" font-size="11" font-weight="700" fill="#31424a">${it.label}</text>
    `).join("");

    const arrows = [
      "M200 92 H245", "M415 92 H460", "M630 92 H675", "M845 92 H890",
      "M975 145 V210",
      "M890 262 H845", "M675 262 H630", "M460 262 H415", "M245 262 H200",
      "M115 315 V390",
      "M200 442 H245", "M415 442 H460", "M630 442 H675",
    ].map((d) => `<path d="${d}" fill="none" stroke="#086b70" stroke-width="2" marker-end="url(#pfdArrow)"/>`).join("");

    const oosFeedback = !metrics.qcPassed ? `
      <path d="M115 210 V176 H330 V210" fill="none" stroke="#c9342f" stroke-width="1.8" stroke-dasharray="5 4" marker-end="url(#pfdArrowWarn)"/>
      <text x="222" y="169" text-anchor="middle" font-size="10.5" font-weight="800" fill="#c9342f">OOS → 건조·반응 조건 재조정</text>
    ` : "";

    const boxes = PFD_STAGES.map((st) => {
      const selClass = state.selectedPfdId === st.id ? "selected" : "";
      const liveText = liveMetricByStage[st.id] || "";
      return `
        <g class="pfd-node-group ${selClass}" data-pfd-id="${st.id}">
          <rect class="pfd-box" x="${st.x}" y="${st.y}" width="170" height="105" rx="10" fill="${fillMap[st.cat]}" stroke="${strokeMap[st.cat]}" stroke-width="2.5"/>
          <text x="${st.x + 12}" y="${st.y + 24}" font-size="11" font-weight="800" fill="#60727a">STEP ${st.step}</text>
          <text x="${st.x + 12}" y="${st.y + 46}" font-size="14" font-weight="800" fill="#172126">${st.name}</text>
          <text x="${st.x + 12}" y="${st.y + 68}" font-size="11" font-weight="700" fill="#086b70">${st.formula}</text>
          <text x="${st.x + 12}" y="${st.y + 90}" font-size="11" font-weight="800" fill="#1f2937">실시간: ${liveText}</text>
        </g>
      `;
    }).join("");

    const summaryBanner = `
      <rect x="30" y="545" width="1030" height="110" rx="10" fill="#f4f7f8" stroke="#d7e1e5" stroke-width="1.5"/>
      <text x="52" y="575" font-size="14" font-weight="800" fill="${metrics.qcPassed ? "#086b70" : "#c9342f"}">완제의약품 출하 판정: ${metrics.qcPassed ? "출하 승인 (USP/KP 4개 항목 적합)" : "출하 반려 (" + rel.failReasons.join(", ") + ")"}</text>
      <text x="52" y="602" font-size="12" fill="#172126">누적 API: ${fmt(rel.totalProductKg, 2)} kg → 제형 수율 ${(rel.formulation.adjustedFormYield * 100).toFixed(0)}% → 100 mg 정제 ${rel.tablets100.toLocaleString("ko-KR")} 정 / 500 mg 정제 ${rel.tablets500.toLocaleString("ko-KR")} 정</text>
      <text x="52" y="628" font-size="12" fill="#60727a">원자 경제성 75.0% · 실시간 E-factor ${fmt(metrics.eFactor, 2)} · 예상 유통기한 ${rel.formulation.shelfLifeMonths}개월 (${rel.formulation.packagingLabel})</text>
    `;

    svg.innerHTML = defs + legendBar + arrows + oosFeedback + boxes + summaryBanner;
    svg.querySelectorAll("[data-pfd-id]").forEach((g) => {
      g.addEventListener("click", () => {
        state.selectedPfdId = g.getAttribute("data-pfd-id");
        renderInteractivePfd(metrics, rel);
      });
    });

    const cur = PFD_STAGES.find((s) => s.id === state.selectedPfdId) || PFD_STAGES[4];
    elements.pfdInspector.innerHTML = `
      <h3>STEP ${cur.step} · ${cur.name}</h3>
      <div class="pfd-meta-list">
        <div class="pfd-meta-item"><strong>현재 시뮬레이터 측정치</strong><div>${liveMetricByStage[cur.id]}</div></div>
        <div class="pfd-meta-item"><strong>핵심 화공 수식·기준</strong><div>${cur.formula}</div></div>
        <div class="pfd-meta-item"><strong>단위조작 및 공정 역할</strong><p>${cur.principle}</p></div>
        <div class="pfd-meta-item"><strong>주요 공정·품질 위험</strong><p>${cur.risk}</p></div>
      </div>
    `;
  }

  // === QC Laboratory Tab (MoNA MS/MS + FeCl3 + openFDA) ===
  function renderQcTab(metrics, rel) {
    elements.qcOverallBanner.className = `qc-banner ${metrics.qcPassed ? "" : "fail"}`;
    elements.qcOverallBanner.innerHTML = metrics.qcPassed
      ? `<strong>출하 적합 (USP/KP Release Approved)</strong> — 4개 약전 기준을 모두 통과했습니다. (출하 가능 100 mg 정제: ${rel.tablets100.toLocaleString("ko-KR")} 정)`
      : `<strong>출하 반려 (Out-of-Specification)</strong> — 기준 이탈 항목: ${rel.failReasons.join(", ")}. 원인 공정(건조기·여과기·반응기)을 재조정하십시오.`;

    const coaRows = [
      ["아스피린 함량 (Assay)", "99.5 ~ 100.5%", `${fmt(metrics.assayPct, 2)}%`, metrics.qcChecks.assay],
      ["유리 살리실산 (Free SA)", "≤ 0.10%", `${fmt(metrics.freeSalicylicPct, 3)}%`, metrics.qcChecks.freeSa],
      ["건조감량 (LOD)", "≤ 0.50%", `${fmt(metrics.moisture, 2)}%`, metrics.qcChecks.lod],
      ["부반응 불순물 (Salsalate 등)", "≤ 0.15%", `${fmt(metrics.sideImpurityPct, 3)}%`, metrics.qcChecks.sideImpurity],
    ];
    elements.qcCoaTableBody.innerHTML = coaRows
      .map(([k, spec, val, ok]) => `<tr><td>${k}</td><td>${spec}</td><td><strong>${val}</strong></td><td><span class="status-pill ${ok ? "stable" : "danger"}">${ok ? "적합" : "부적합(OOS)"}</span></td></tr>`)
      .join("");

    // FeCl3 test tube simulation
    const fsa = metrics.freeSalicylicPct;
    const ratio = clamp(fsa / 0.35, 0, 1);
    const r = Math.round(240 - ratio * 125);
    const g = Math.round(238 - ratio * 198);
    const b = Math.round(220 - ratio * 40);
    elements.fecl3Liquid.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
    elements.fecl3Label.textContent = fsa <= 0.10 ? "미색~무색 (합격)" : fsa <= 0.25 ? "연보라색 (가수분해 경고)" : "진보라색 (심각한 OOS)";
    elements.fecl3Status.textContent = `현재 유리 살리실산 ${fmt(fsa, 3)}% — Fe³⁺ 이온은 살리실산의 페놀성 -OH와 킬레이트 착물을 형성해 보라색을 띱니다. 아세틸화된 아스피린은 페놀성 -OH가 막혀 발색하지 않습니다.`;

    if (PACK && elements.fecl3Structures && !elements.fecl3Structures.dataset.loaded) {
      const asp = PACK.compounds.find((x) => x.id === "aspirin");
      const sal = PACK.compounds.find((x) => x.id === "salicylic_acid");
      elements.fecl3Structures.innerHTML = `
        <div class="chem-svg-well"><small>아스피린 (발색 없음)</small>${asp.svg_inline}</div>
        <div class="chem-svg-well"><small>살리실산 (Fe³⁺ 보라색)</small>${sal.svg_inline}</div>
      `;
      elements.fecl3Structures.dataset.loaded = "1";
    }

    renderMsSpectrum(metrics);
    renderOpenFdaRecalls(metrics);
  }

  function renderMsSpectrum(metrics) {
    if (!PACK || !PACK.mass_spectrometry) return;
    const ms = PACK.mass_spectrometry;
    const mode = state.selectedMsMode;

    let peaks = [];
    let caption = "";
    let losses = [];

    if (mode === "aspirin") {
      peaks = ms.aspirin.peaks.map((p) => ({ ...p, group: "aspirin" }));
      caption = `MoNA 실측 스펙트럼 ${ms.aspirin.spectrum_id} (${ms.aspirin.instrument}, 코사인 ${ms.aspirin.cosine_score}, 전구이온 [M-H]⁻ ${ms.aspirin.theoretical_precursor_mz} Da) · Salsalate 참고 [M-H]⁻ ${ms.salsalate.theoretical_precursor_mz} Da`;
      losses = ms.aspirin.precursor_losses.concat(ms.aspirin.fragment_pair_losses);
    } else if (mode === "salicylic") {
      peaks = ms.salicylic_acid.peaks.map((p) => ({ ...p, group: "salicylic" }));
      caption = `MoNA 실측 스펙트럼 ${ms.salicylic_acid.spectrum_id} (${ms.salicylic_acid.instrument}, 코사인 ${ms.salicylic_acid.cosine_score}, 전구이온 [M-H]⁻ ${ms.salicylic_acid.theoretical_precursor_mz} Da)`;
      losses = ms.salicylic_acid.precursor_losses.concat(ms.salicylic_acid.fragment_pair_losses);
    } else {
      const saScale = clamp(metrics.freeSalicylicPct / 0.2, 0.25, 1.3);
      const map = new Map();
      ms.aspirin.peaks.forEach((p) => map.set(p.mz, { ...p, group: "aspirin" }));
      ms.salicylic_acid.peaks.slice(0, 5).forEach((p) => {
        const boost = clamp(p.rel_intensity * saScale * 0.45, 2, 100);
        if (map.has(p.mz)) {
          const prev = map.get(p.mz);
          prev.rel_intensity = Math.min(100, prev.rel_intensity + boost);
        } else {
          map.set(p.mz, { mz: p.mz, rel_intensity: round1(boost), annotation: p.annotation || "유리 살리실산 유래 피크", group: "salicylic" });
        }
      });
      peaks = Array.from(map.values()).sort((a, b) => a.mz - b.mz);
      caption = `현재 배치 합성 스펙트럼 (아스피린 ${fmt(metrics.assayPct, 2)}% + 유리 살리실산 ${fmt(metrics.freeSalicylicPct, 3)}% · MoNA 실측 피크 기반)`;
      losses = ms.aspirin.precursor_losses.concat(ms.salicylic_acid.precursor_losses);
    }

    elements.msSourceCaption.textContent = caption;
    const svg = elements.msSpectrumSvg;
    const W = 920;
    const H = 280;
    const pad = { l: 52, r: 24, t: 24, b: 38 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const xOf = (mz) => pad.l + (clamp(mz, 50, 200) - 50) / 150 * iw;
    const yOf = (inten) => pad.t + ih - (clamp(inten, 0, 100) / 100) * ih;

    let axes = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#94a3b8"/>
                <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#94a3b8"/>`;
    [60, 80, 100, 120, 140, 160, 180, 200].forEach((m) => {
      const x = xOf(m).toFixed(1);
      axes += `<text x="${x}" y="${H - 14}" text-anchor="middle" font-size="11" fill="#60727a">${m}</text>`;
    });
    axes += `<text x="${W / 2}" y="${H - 2}" text-anchor="middle" font-size="11" fill="#60727a">m/z (음이온 모드 [M-H]⁻)</text>`;

    const bars = peaks.map((p) => {
      const x = xOf(p.mz).toFixed(1);
      const y = yOf(p.rel_intensity).toFixed(1);
      const sel = Math.abs((state.selectedMsPeakMz || 0) - p.mz) < 0.05;
      const color = sel ? "#e11d48" : p.group === "salicylic" ? "#d9821f" : "#086b70";
      return `
        <g class="ms-peak-hit" data-mz="${p.mz}" style="cursor:pointer;">
          <line x1="${x}" y1="${H - pad.b}" x2="${x}" y2="${y}" stroke="${color}" stroke-width="${sel ? 5 : 3.5}"/>
          <circle cx="${x}" cy="${y}" r="4.5" fill="${color}"/>
          ${p.rel_intensity >= 10 || sel ? `<text x="${x}" y="${Number(y) - 8}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${color}">${p.mz.toFixed(2)}</text>` : ""}
        </g>
      `;
    }).join("");

    svg.innerHTML = axes + bars;
    svg.querySelectorAll("[data-mz]").forEach((el) => {
      el.addEventListener("click", () => {
        const mzVal = Number(el.getAttribute("data-mz"));
        state.selectedMsPeakMz = mzVal;
        const pk = peaks.find((item) => Math.abs(item.mz - mzVal) < 0.01);
        elements.msPeakDetail.innerHTML = pk
          ? `<strong>선택 피크 m/z ${pk.mz.toFixed(4)}</strong> · 상대강도 ${pk.rel_intensity}% · 주석: ${pk.annotation || "기저 이온 / 추가 단편 피크"}`
          : "";
        renderMsSpectrum(metrics);
      });
    });

    elements.msLossTable.innerHTML = losses.slice(0, 6).map((l) => {
      const parent = l.peak1_mz ? l.peak1_mz.toFixed(4) : (mode === "salicylic" ? "137.0244" : "179.0342");
      const frag = (l.peak2_mz || l.peak_mz).toFixed(4);
      const errMda = (l.signed_error_da * 1000).toFixed(3);
      return `<tr><td>${parent}</td><td>${frag}</td><td>-${l.matched_formula} (${l.matched_name})</td><td>${l.exact_mass.toFixed(5)}</td><td>${errMda} mDa</td></tr>`;
    }).join("");
  }

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function renderOpenFdaRecalls(metrics) {
    if (!PACK || !PACK.openfda) return;
    elements.fdaStorageNotes.textContent = `공식 openFDA 라벨 보관 조건: ${PACK.openfda.storage_guidance[0] || "15~30℃ 보관"}`;
    const highlightCat = !metrics.qcChecks.freeSa || metrics.dryerTempC > 82 ? "temperature" : metrics.tabletFlowClass !== "양호" ? "tablet" : "packaging";

    elements.fdaRecallGrid.innerHTML = PACK.openfda.recalls.map((r) => {
      const hl = !metrics.qcPassed && r.category === highlightCat ? "highlighted" : "";
      return `
        <article class="recall-card ${hl}">
          <h4>${r.recall_number} (${r.classification})</h4>
          <p><strong>제조사:</strong> ${r.recalling_firm} · ${r.report_date}</p>
          <p><strong>사유:</strong> ${r.reason_for_recall}</p>
        </article>
      `;
    }).join("");
  }

  // === Science Tab (Compounds + Curved-Arrow Mechanisms + PES + pH + 3D Canvas + Pharmacology) ===
  function initStaticScienceTab() {
    if (!PACK) return;

    // 1. 6 Compounds Grid
    elements.compoundGrid.innerHTML = PACK.compounds.map((c) => {
      const mp = c.nist && c.nist.t_fus_c !== null ? `${c.nist.t_fus_c} ℃` : "-";
      const bp = c.nist && c.nist.t_boil_c !== null ? `${c.nist.t_boil_c} ℃` : "-";
      return `
        <article class="compound-card">
          <h4>${c.ko_name}</h4>
          <div class="chem-svg-well">${c.svg_inline}</div>
          <div class="compound-props">
            <span><strong>PubChem CID:</strong> ${c.pubchem_cid}</span>
            <span><strong>분자식:</strong> ${c.formula}</span>
            <span><strong>MW:</strong> ${c.mw} g/mol</span>
            <span><strong>cLogP / TPSA:</strong> ${c.clogp} / ${c.tpsa}</span>
            <span><strong>녹는점 / 끓는점:</strong> ${mp} / ${bp}</span>
            <span><strong>GHS:</strong> ${c.ghs.h_codes.slice(0, 3).join(", ") || "-"}</span>
          </div>
          <p class="muted-note">${c.process_note}</p>
        </article>
      `;
    }).join("");

    // 2. Mechanism Viewer
    const rv = PACK.reaction_verification;
    elements.mechVerifySummary.textContent = `원자보존 검증: 아세틸화 ${rv.acetylation.status} (${rv.acetylation.precursor_formula} → ${rv.acetylation.product_formula}, 원자경제성 ${rv.acetylation.atom_economy_pct}%) · 가수분해 ${rv.hydrolysis.status} · NMR 등가 클래스 C:${rv.aspirin_nmr_classes.C}, H:${rv.aspirin_nmr_classes.H}`;
    renderMechanism();

    // 3. PES & pH charts
    renderPesChart();
    renderPhChart();

    // 4. Pharmacology Panel
    const ch = PACK.structural_biology.chembl;
    const rx = PACK.structural_biology.reactome_pathways;
    elements.pharmacologyPanel.innerHTML = `
      <div class="pharma-grid">
        <div class="pfd-meta-item">
          <strong>ChEMBL 실측 표적 저해 활성 (인간 COX-1 / COX-2)</strong>
          <p><strong>아스피린 (${ch.aspirin_id}):</strong> COX-1 IC₅₀ 최소 ${ch.aspirin_cox1.min_nM.toLocaleString()} nM (중앙값 ${ch.aspirin_cox1.median_nM.toLocaleString()} nM) · COX-2 IC₅₀ 최소 ${ch.aspirin_cox2.min_nM.toLocaleString()} nM. Ser530 잔기를 <strong>비가역적으로 아세틸화</strong>하여 혈소판 TXA₂ 생성을 장기간 차단합니다.</p>
          <p style="margin-top:6px;"><strong>가수분해 부산물 살리실산 (${ch.salicylic_id}):</strong> COX-1 IC₅₀ ${ch.salicylic_cox1.values_nM.join(" / ")} nM (또는 Not active @ 10 μM). 아세틸기가 소실되면 비가역 아세틸화가 불가능해 항혈소판 효능을 잃습니다.</p>
        </div>
        <div class="pfd-meta-item">
          <strong>Reactome 신호경로 및 공학 결론</strong>
          <p>${rx.map((p) => `• <strong>${p.stId}</strong>: ${p.name} (FDR ${p.fdr.toExponential(2)})`).join("<br/>")}</p>
          <p style="margin-top:6px;color:#086b70;"><strong>화공 설계 결론:</strong> 건조기와 방습 포장(PTP)에서 수분·고온 가수분해를 차단하는 것이 곧 최종 판매 완제의약품의 약효 보증입니다.</p>
        </div>
      </div>
    `;

    // 5. Literature list in Learning Tab
    elements.literatureList.innerHTML = PACK.literature.map((lit) => `
      <div class="lit-item">
        <strong>[${lit.topic}]</strong> ${lit.title} (${lit.journal || ""}, ${lit.year})
        <br/><a href="${lit.doi_url}" target="_blank" rel="noopener noreferrer">${lit.doi_url}</a>
      </div>
    `).join("");

    init3dViewer();
  }

  const MECH_DATA = {
    acetylation: [
      {
        title: "1단계: 카보닐 양성자화 (산 촉매 활성화)",
        desc: "산 촉매(H⁺)가 아세트산무수물의 카보닐 산소에 양성자를 제공해 카보닐 탄소의 친전자성을 극대화합니다. (촉매 투입량 제어 근거)",
        left: "아세트산무수물 (CH₃CO)₂O",
        mid: "H⁺ (산 촉매)",
        right: "활성화된 옥소늄 중간체",
        arrowPath: "M 210 115 Q 310 45 415 105",
      },
      {
        title: "2단계: 페놀성 -OH의 친핵 공격",
        desc: "살리실산의 페놀성 산소 비공유전자쌍이 활성화된 카보닐 탄소를 친핵 공격하여 사면체 중간체를 형성합니다.",
        left: "살리실산 Ar-OH",
        mid: "활성화된 무수물 C=O",
        right: "사면체(Tetrahedral) 중간체",
        arrowPath: "M 215 110 Q 320 35 430 110",
      },
      {
        title: "3단계: 양성자 이동 (Proton Transfer)",
        desc: "사면체 중간체 내부에서 이탈기가 될 아세테이트 산소 쪽으로 양성자가 이동하여 좋은 이탈기(CH₃COOH)를 만듭니다.",
        left: "사면체 중간체 (-OH⁺)",
        mid: "분자 내/용매 양성자 이동",
        right: "이탈 준비 중간체",
        arrowPath: "M 240 120 Q 340 50 440 120",
      },
      {
        title: "4단계: 아세트산 이탈 및 아스피린 생성",
        desc: "C=O π 결합이 재생되면서 부산물 아세트산(CH₃COOH)이 이탈하고 목표 API 아스피린이 완성됩니다. (원자경제성 75.0%)",
        left: "중간체 C-O⁻ 붕괴",
        mid: "- CH₃COOH 이탈",
        right: "아스피린 + 아세트산",
        arrowPath: "M 230 105 Q 350 40 465 115",
      },
    ],
    hydrolysis: [
      {
        title: "1단계: 수분(H₂O)의 에스테르 친핵 공격",
        desc: "건조기 잔류 수분이나 보관 중 습기가 고온(열풍 과열/보관 온도 이탈)에서 아스피린 에스테르 카보닐을 공격합니다.",
        left: "아스피린 (에스테르 C=O)",
        mid: "H₂O (잔류 수분)",
        right: "수화 사면체 중간체",
        arrowPath: "M 215 110 Q 325 40 435 110",
      },
      {
        title: "2단계: 사면체 중간체 붕괴 및 페녹사이드 이탈",
        desc: "카보닐 이중결합이 복원되면서 살리실산 쪽 에스테르 결합이 절단됩니다.",
        left: "수화 사면체 중간체",
        mid: "C-O 에스테르 결합 절단",
        right: "유리 살리실산 + 아세트산",
        arrowPath: "M 225 115 Q 340 45 455 115",
      },
      {
        title: "3단계: 약전 QC OOS 및 약효 상실 결과",
        desc: "유리 살리실산이 0.10%를 초과하면 FeCl₃ 보라색 발색 및 MoNA m/z 137.024 피크 증가로 출하가 반려되며, COX Ser530 아세틸화 능력도 상실됩니다.",
        left: "유리 살리실산 (>0.10%)",
        mid: "식초 냄새 (CH₃COOH)",
        right: "QC 불합격 · 출하 반려",
        arrowPath: "M 230 120 Q 345 55 460 120",
      },
    ],
  };

  function renderMechanism() {
    const steps = MECH_DATA[state.selectedMechType];
    const idx = clamp(state.selectedMechStep, 0, steps.length - 1);
    const cur = steps[idx];

    elements.mechStepButtons.innerHTML = steps
      .map((s, i) => `<button class="step-pill ${i === idx ? "active" : ""}" type="button" data-mech-idx="${i}">Step ${i + 1}</button>`)
      .join("");
    elements.mechStepButtons.querySelectorAll("[data-mech-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedMechStep = Number(btn.getAttribute("data-mech-idx"));
        renderMechanism();
      });
    });

    elements.mechStepDesc.textContent = `${cur.title} — ${cur.desc}`;
    elements.mechDiagramSvg.innerHTML = `
      <defs>
        <marker id="crimsonArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" fill="#e11d48"/>
        </marker>
        <marker id="tealArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" fill="#086b70"/>
        </marker>
      </defs>
      <rect x="30" y="95" width="230" height="90" rx="10" fill="#ffffff" stroke="#0d8f8a" stroke-width="2"/>
      <text x="145" y="135" text-anchor="middle" font-size="14" font-weight="800" fill="#172126">${cur.left}</text>
      <text x="145" y="160" text-anchor="middle" font-size="11" fill="#60727a">전자 공여 / 반응 부위</text>

      <rect x="345" y="95" width="220" height="90" rx="10" fill="#fff9fa" stroke="#e11d48" stroke-width="2"/>
      <text x="455" y="135" text-anchor="middle" font-size="14" font-weight="800" fill="#be123c">${cur.mid}</text>
      <text x="455" y="160" text-anchor="middle" font-size="11" fill="#9f1239">친전자체 / 전이상태</text>

      <rect x="660" y="95" width="230" height="90" rx="10" fill="#eefafa" stroke="#086b70" stroke-width="2.5"/>
      <text x="775" y="135" text-anchor="middle" font-size="14" font-weight="800" fill="#086b70">${cur.right}</text>
      <text x="775" y="160" text-anchor="middle" font-size="11" fill="#60727a">단계 생성 종</text>

      <path d="${cur.arrowPath}" fill="none" stroke="#e11d48" stroke-width="2.8" marker-end="url(#crimsonArrow)"/>
      <text x="325" y="42" text-anchor="middle" font-size="11.5" font-weight="800" fill="#e11d48">전자쌍 이동 (Curved Arrow #E11D48)</text>
      <path d="M 565 140 H 652" fill="none" stroke="#086b70" stroke-width="2.2" marker-end="url(#tealArrow)"/>
    `;
  }

  function renderPesChart() {
    const scan = PACK.reaction_verification.pes_acetoxy_scan;
    const W = 500;
    const H = 220;
    const pad = { l: 42, r: 16, t: 18, b: 30 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const xOf = (a) => pad.l + (a / 360) * iw;
    const yOf = (e) => pad.t + ih - (clamp(e, 0, 14) / 14) * ih;
    const d = scan.map((r, i) => `${i === 0 ? "M" : "L"}${xOf(r.angle_deg).toFixed(1)} ${yOf(r.delta_e_kcal_mol).toFixed(1)}`).join(" ");
    elements.pesChartSvg.innerHTML = `
      <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#b8c7ce"/>
      <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#b8c7ce"/>
      <path d="${d}" fill="none" stroke="#086b70" stroke-width="2.5"/>
      <circle cx="${xOf(0)}" cy="${yOf(12.463)}" r="5" fill="#e11d48"/>
      <text x="${xOf(0) + 10}" y="${yOf(12.463) + 4}" font-size="10.5" font-weight="800" fill="#e11d48">장벽 12.463 kcal/mol (0°)</text>
      <circle cx="${xOf(90)}" cy="${yOf(0)}" r="5" fill="#1f9d67"/>
      <text x="${xOf(90) + 8}" y="${yOf(0) - 6}" font-size="10.5" font-weight="800" fill="#1f9d67">최저 에너지 (90°)</text>
      <text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#60727a">아세톡시기 이면각 (0° ~ 360°)</text>
    `;
  }

  function renderPhChart() {
    const W = 500;
    const H = 220;
    const pad = { l: 42, r: 16, t: 18, b: 30 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const xOf = (ph) => pad.l + (ph / 10) * iw;
    const yOf = (frac) => pad.t + ih - frac * ih;
    const makeCurve = (pka) => {
      const pts = [];
      for (let ph = 0; ph <= 10; ph += 0.25) {
        const unionized = 1 / (1 + Math.pow(10, ph - pka));
        pts.push(`${ph === 0 ? "M" : "L"}${xOf(ph).toFixed(1)} ${yOf(unionized).toFixed(1)}`);
      }
      return pts.join(" ");
    };
    elements.phChartSvg.innerHTML = `
      <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#b8c7ce"/>
      <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#b8c7ce"/>
      <path d="${makeCurve(3.49)}" fill="none" stroke="#086b70" stroke-width="2.5"/>
      <path d="${makeCurve(2.97)}" fill="none" stroke="#d9821f" stroke-width="2.2" stroke-dasharray="5 3"/>
      <text x="${xOf(3.49) + 6}" y="${yOf(0.55)}" font-size="10.5" font-weight="800" fill="#086b70">아스피린 비이온화형 (pKa 3.49)</text>
      <text x="${xOf(2.97) - 6}" y="${yOf(0.35)}" text-anchor="end" font-size="10.5" font-weight="800" fill="#d9821f">살리실산 (pKa 2.97)</text>
      <text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#60727a">용액 pH (0 ~ 10) · 산성 조건(pH&lt;2)에서 석출 수율 극대화</text>
    `;
  }

  // === Offline HTML5 Canvas 3D Viewer ===
  const ASPIRIN_GROUPS = {
    acetoxy: {
      label: "아세톡시기 (-OCOCH₃)",
      shortLabel: "아세톡시기 (-OCOCH₃) · 가수분해/약효",
      color: "#f43f5e",
      indices: [0, 1, 2, 3, 13, 14, 15],
      anchorIdx: 1,
      offset: [-92, -48],
      processNote: "건조기 고온·습윤 조건에서 가장 먼저 가수분해(→ 유리 살리실산 OOS)되는 에스터 작용기이자, COX-2 Ser530을 아세틸화하는 핵심 약효 부위입니다.",
    },
    carboxyl: {
      label: "카르복실기 (-COOH)",
      shortLabel: "카르복실기 (-COOH) · pKa 3.49",
      color: "#38bdf8",
      indices: [10, 11, 12, 20],
      anchorIdx: 10,
      offset: [86, 48],
      processNote: "pKa 3.49의 산성 작용기로 결정화기 pH<2 산성 조건에서 비이온화 석출을 유도하고, 생체 내 COX-2 입구 Arg120 잔기와 염다리로 결합합니다.",
    },
    benzene: {
      label: "방향족 벤젠 고리",
      shortLabel: "벤젠 고리 · 90° 뒤틀림",
      color: "#34d399",
      indices: [4, 5, 6, 7, 8, 9, 16, 17, 18, 19],
      anchorIdx: 6,
      offset: [92, -52],
      processNote: "카르복실기와 아세톡시기가 오쏘(1,2-) 위치에 결합해 입체 장애를 피해 약 90° 직교(회전 장벽 12.463 kcal/mol)하며 COX-2 소수성 포켓에 끼어듭니다.",
    },
  };

  const ASPIRIN_ATOM_DESC = {
    0: "아세틸 말단 메틸 탄소 (-CH₃) · 소수성 말단",
    1: "아세틸 카보닐 탄소 (C=O) · 친핵성 공격(가수분해·COX-2 아세틸화) 반응 중심",
    2: "아세틸 카보닐 산소 (=O) · 편극 증가로 친전자성 강화",
    3: "페놀 에스터 가교 산소 (-O-) · 가수분해 절단 시 살리실산 페놀 -OH 생성",
    10: "카르복실기 탄소 (-COOH) · 결정화 용해도 및 pKa 3.49 거동 결정",
    11: "카르복실 카보닐 산소 (=O) · 분자간 수소결합으로 결정 격자 형성",
    12: "카르복실 하이드록실 산소 (-OH) · pH 변화에 따라 탈양성자화(-COO⁻)",
    20: "카르복실산 산성 수소 (-OH) · 수용액 해리 평형 참여",
  };

  const COX2_RESIDUE_META = {
    530: { key: "oas530", code: "OAS530", title: "OAS530 (아세틸화 Ser530)", badge: "OAS530 · 아세틸화 Ser530", color: "#f43f5e", desc: "원래 Ser530 잔기(-OH)가 아스피린의 아세틸기(-COCH₃)를 받아 영구 아세틸화(OAS530)된 모습입니다. 이로써 COX-2 기질 통로가 차단됩니다." },
    385: { key: "tyr385", code: "TYR385", title: "TYR385 (촉매 티로신)", badge: "TYR385 · 촉매 (3.08 Å)", color: "#2dd4bf", desc: "프로스타글란딘 합성을 개시하는 촉매 핵심 티로신입니다. 전이된 아세틸기(OAC)와 3.08 Å 거리에서 수소결합/입체 차단을 형성합니다." },
    120: { key: "arg120", code: "ARG120", title: "ARG120 (입구 앵커)", badge: "ARG120 · 입구 앵커", color: "#f59e0b", desc: "효소 활성 채널 입구에서 양전하 구아니디늄기로 아스피린의 카르복실기(-COOH)를 끌어당겨 방향을 고정합니다." },
    349: { key: "arg120", code: "VAL349", title: "VAL349 (소수성 채널벽)", badge: "VAL349 · 소수성 채널", color: "#94a3b8", desc: "Arg120과 약 10.23 Å 거리에서 소수성 채널 내벽을 형성해 아라키돈산과 아스피린 벤젠 고리의 진입 폭을 제한합니다." },
    381: { key: "tyr385", code: "PHE381", title: "PHE381 (방향족 채널벽)", badge: "PHE381 · 방향족 벽", color: "#a78bfa", desc: "Tyr385 인접 소수성 방향족 포켓을 구성하는 페닐알라닌 잔기로, 리간드의 소수성 상호작용을 안정화합니다." },
  };

  function drawRoundedPill(ctx, cx, cy, text, accentColor, bgColor = "rgba(15, 23, 42, 0.90)", W = 660, H = 390) {
    ctx.save();
    ctx.font = "700 11px 'Malgun Gothic', sans-serif";
    const tw = ctx.measureText(text).width;
    const pw = tw + 18;
    const ph = 22;
    const px = clamp(cx - pw / 2, 8, W - pw - 8);
    const py = clamp(cy - ph / 2, 42, H - ph - 26);

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(px, py, pw, ph, 6);
    } else {
      ctx.rect(px, py, pw, ph);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(px + 9, py + ph / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, px + 16, py + ph / 2 + 0.5);
    ctx.restore();
    return { cx: px + pw / 2, cy: py + ph / 2 };
  }

  function renderCoxMechanismSvg(step) {
    const svg = elements.coxMechanismSvg;
    if (!svg) return;

    if (step === 3) {
      svg.innerHTML = `
        <rect width="660" height="390" rx="8" fill="#f8fbfc"/>
        <rect x="0" y="0" width="660" height="34" fill="#edf4f6"/>
        <text x="16" y="21" font-size="12.5" font-weight="800" fill="#0f172a">3단계 · 정상 아스피린(QC 적합) vs 건조기 가수분해 불량품(OOS) 체내 비교</text>

        <!-- Left: Normal QC Pass -->
        <rect x="16" y="48" width="306" height="326" rx="10" fill="#ffffff" stroke="#1f9d67" stroke-width="2"/>
        <rect x="16" y="48" width="306" height="34" rx="10" fill="#e7f7ef"/>
        <text x="169" y="70" text-anchor="middle" font-size="13" font-weight="800" fill="#146c43">정상 아스피린 (QC 적합)</text>

        <text x="169" y="102" text-anchor="middle" font-size="11.5" font-weight="700" fill="#31424a">아세톡시기(-COCH₃) 보존 → 열쇠 보유</text>

        <!-- Normal Enzyme Channel Cross-Section -->
        <path d="M56 120 H294 V276 H56 V232 H222 V164 H56 Z" fill="#e6eef2" stroke="#9ab0ba" stroke-width="1.5"/>
        <text x="256" y="148" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">COX-2 효소</text>
        <text x="256" y="203" text-anchor="middle" font-size="10" font-weight="800" fill="#086b70">Tyr385</text>
        <text x="256" y="216" text-anchor="middle" font-size="9.5" fill="#475569">염증 생산지</text>

        <!-- Ser530 LOCKED -->
        <rect x="142" y="152" width="64" height="20" rx="5" fill="#fff1f2" stroke="#e11d48" stroke-width="1.5"/>
        <text x="174" y="166" text-anchor="middle" font-size="10" font-weight="800" fill="#be123c">Ser530</text>
        <rect x="144" y="172" width="60" height="58" rx="5" fill="#e11d48"/>
        <text x="174" y="193" text-anchor="middle" font-size="9.5" font-weight="800" fill="#ffffff">-COCH₃</text>
        <text x="174" y="207" text-anchor="middle" font-size="9" font-weight="700" fill="#ffe4e6">1.37 Å</text>
        <text x="174" y="220" text-anchor="middle" font-size="9" font-weight="700" fill="#ffe4e6">영구 잠금</text>

        <!-- Blocked Arachidonic Acid -->
        <rect x="28" y="180" width="90" height="36" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
        <text x="73" y="194" text-anchor="middle" font-size="9.5" font-weight="800" fill="#92400e">아라키돈산</text>
        <text x="73" y="209" text-anchor="middle" font-size="9" fill="#b45309">진입 차단 (X)</text>
        <line x1="122" y1="190" x2="136" y2="206" stroke="#c9342f" stroke-width="2.5"/>
        <line x1="136" y1="190" x2="122" y2="206" stroke="#c9342f" stroke-width="2.5"/>

        <rect x="32" y="294" width="274" height="64" rx="8" fill="#e7f7ef" stroke="#86efac"/>
        <text x="169" y="316" text-anchor="middle" font-size="12" font-weight="800" fill="#146c43">통로 영구 봉쇄 → 진통·항염 효과 발휘</text>
        <text x="169" y="335" text-anchor="middle" font-size="10.5" fill="#1f2937">Ser530에 아세틸기 공유결합(1.37 Å) 형성</text>
        <text x="169" y="350" text-anchor="middle" font-size="10.5" fill="#1f2937">약전 규격(유리SA ≤ 0.10%) 적합 · 출하 승인</text>

        <!-- Right: Hydrolyzed OOS Defect -->
        <rect x="338" y="48" width="306" height="326" rx="10" fill="#ffffff" stroke="#c9342f" stroke-width="2"/>
        <rect x="338" y="48" width="306" height="34" rx="10" fill="#fff1f2"/>
        <text x="491" y="70" text-anchor="middle" font-size="13" font-weight="800" fill="#b91c1c">가수분해 불량품 (유리 살리실산 OOS)</text>

        <text x="491" y="102" text-anchor="middle" font-size="11.5" font-weight="700" fill="#b91c1c">건조기 고온·수분으로 아세틸기(-COCH₃) 탈락!</text>

        <!-- Open Enzyme Channel Cross-Section -->
        <path d="M378 120 H616 V276 H378 V232 H544 V164 H378 Z" fill="#e6eef2" stroke="#9ab0ba" stroke-width="1.5"/>
        <text x="578" y="148" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">COX-2 효소</text>
        <text x="578" y="203" text-anchor="middle" font-size="10" font-weight="800" fill="#b91c1c">Tyr385</text>
        <text x="578" y="216" text-anchor="middle" font-size="9.5" fill="#b91c1c">염증 지속!</text>

        <!-- Ser530 OPEN -->
        <rect x="466" y="152" width="60" height="20" rx="5" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
        <text x="496" y="166" text-anchor="middle" font-size="10" font-weight="800" fill="#334155">Ser530 열림</text>

        <!-- Arachidonic acid passing straight through -->
        <defs><marker id="redFlow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#c9342f"/></marker></defs>
        <rect x="348" y="180" width="96" height="36" rx="6" fill="#fee2e2" stroke="#c9342f" stroke-width="1.5"/>
        <text x="396" y="194" text-anchor="middle" font-size="9.5" font-weight="800" fill="#991b1b">아라키돈산</text>
        <text x="396" y="209" text-anchor="middle" font-size="9" fill="#b91c1c">통로 그대로 통과</text>
        <path d="M446 198 H538" fill="none" stroke="#c9342f" stroke-width="2.6" marker-end="url(#redFlow)"/>

        <rect x="354" y="294" width="274" height="64" rx="8" fill="#fff1f2" stroke="#fda4af"/>
        <text x="491" y="316" text-anchor="middle" font-size="12" font-weight="800" fill="#b91c1c">잠금 실패 → 약효 상실 &amp; 위점막 자극</text>
        <text x="491" y="335" text-anchor="middle" font-size="10.5" fill="#1f2937">분해된 살리실산은 Ser530 아세틸화 불가능</text>
        <text x="491" y="350" text-anchor="middle" font-size="10.5" fill="#1f2937">약전 규격(&gt; 0.10%) 초과 시 완제 출하 반려</text>
      `;
      return;
    }

    const isStep2 = step === 2;
    const bannerTitle = isStep2
      ? "2단계 · Ser530 영구 잠금 (공유결합 1.37 Å로 COX-2 통로 봉쇄)"
      : "1단계 · 아스피린의 COX-2 효소 소수성 통로(10.23 Å) 진입";

    const aspirinEntry = isStep2
      ? `
        <!-- Acetyl group snapped onto Ser530 -->
        <line x1="354" y1="154" x2="354" y2="176" stroke="#e11d48" stroke-width="4"/>
        <rect x="288" y="176" width="128" height="72" rx="8" fill="#e11d48" stroke="#9f1239" stroke-width="2"/>
        <text x="352" y="198" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">아세틸기 (-COCH₃)</text>
        <text x="352" y="215" text-anchor="middle" font-size="9.5" font-weight="700" fill="#ffe4e6">Ser530 결합 (1.37 Å)</text>
        <text x="352" y="232" text-anchor="middle" font-size="10" font-weight="800" fill="#ffffff">통로 영구 봉쇄!</text>

        <!-- Bond distance to Tyr385 -->
        <line x1="416" y1="216" x2="462" y2="216" stroke="#0d8f8a" stroke-width="2" stroke-dasharray="4 3"/>
        <rect x="419" y="190" width="42" height="18" rx="4" fill="#ecfeff" stroke="#0d8f8a"/>
        <text x="440" y="202" text-anchor="middle" font-size="9" font-weight="800" fill="#086b70">3.08 Å</text>

        <!-- Salicylic acid leaving -->
        <path d="M180 210 H96" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#tealArrow)"/>
        <rect x="26" y="182" width="128" height="52" rx="8" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
        <text x="90" y="203" text-anchor="middle" font-size="11" font-weight="800" fill="#334155">남은 살리실산</text>
        <text x="90" y="220" text-anchor="middle" font-size="10" fill="#64748b">임무 완료 후 빠져나감</text>

        <!-- Arachidonic acid blocked outside -->
        <rect x="26" y="294" width="236" height="44" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
        <text x="144" y="313" text-anchor="middle" font-size="11" font-weight="800" fill="#92400e">염증 원인 물질(아라키돈산) 차단</text>
        <text x="144" y="329" text-anchor="middle" font-size="9.5" fill="#b45309">Tyr385 활성 부위에 도달 불가 → 약효 발생</text>
      `
      : `
        <!-- Incoming Intact Aspirin inside channel -->
        <g transform="translate(154,174)">
          <rect x="0" y="0" width="218" height="72" rx="10" fill="#ffffff" stroke="#086b70" stroke-width="2"/>
          <rect x="8" y="12" width="76" height="48" rx="7" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.5"/>
          <text x="46" y="33" text-anchor="middle" font-size="11" font-weight="800" fill="#0369a1">-COOH</text>
          <text x="46" y="48" text-anchor="middle" font-size="9.5" fill="#0c4a6e">Arg120 결합</text>

          <rect x="90" y="12" width="46" height="48" rx="7" fill="#dcfce7" stroke="#16a34a" stroke-width="1.5"/>
          <text x="113" y="33" text-anchor="middle" font-size="10.5" font-weight="800" fill="#15803d">벤젠</text>
          <text x="113" y="48" text-anchor="middle" font-size="9" fill="#166534">90° 구조</text>

          <rect x="142" y="12" width="68" height="48" rx="7" fill="#ffe4e6" stroke="#e11d48" stroke-width="1.5"/>
          <text x="176" y="33" text-anchor="middle" font-size="10.5" font-weight="800" fill="#be123c">-COCH₃</text>
          <text x="176" y="48" text-anchor="middle" font-size="9.5" fill="#9f1239">반응 열쇠</text>
        </g>

        <path d="M62 210 H148" fill="none" stroke="#086b70" stroke-width="2.5" marker-end="url(#tealArrow)"/>
        <text x="64" y="198" font-size="10.5" font-weight="800" fill="#086b70">효소 통로 진입</text>

        <!-- Target arrow toward Ser530 -->
        <path d="M332 174 V156" fill="none" stroke="#e11d48" stroke-width="2.2" stroke-dasharray="4 3" marker-end="url(#redArrow2)"/>
        <text x="342" y="167" font-size="10" font-weight="800" fill="#be123c">Ser530에 아세틸기 전달 직전</text>
      `;

    svg.innerHTML = `
      <defs>
        <marker id="tealArrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#086b70"/></marker>
        <marker id="redArrow2" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#e11d48"/></marker>
      </defs>
      <rect width="660" height="390" rx="8" fill="#f8fbfc"/>
      <rect x="0" y="0" width="660" height="34" fill="#edf4f6"/>
      <text x="16" y="21" font-size="12.5" font-weight="800" fill="#0f172a">${bannerTitle}</text>

      <!-- Outer COX-2 Enzyme Cross-Section Body -->
      <path d="M110 66 C110 50, 590 50, 590 74 L590 340 C590 364, 110 364, 110 342 L110 264 H486 V154 H110 Z" fill="#e6eef2" stroke="#8fa6b2" stroke-width="2"/>
      <text x="530" y="90" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">COX-2 효소 단백질</text>
      <text x="530" y="108" text-anchor="middle" font-size="10.5" fill="#64748b">(PDB 5F19 실측 구조 기반)</text>

      <!-- Tunnel Width Callout -->
      <line x1="252" y1="156" x2="252" y2="262" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>
      <rect x="206" y="272" width="136" height="22" rx="5" fill="#ffffff" stroke="#94a3b8"/>
      <text x="274" y="287" text-anchor="middle" font-size="10" font-weight="700" fill="#475569">소수성 통로 폭: 10.23 Å</text>

      <!-- Channel Wall Residues -->
      <rect x="134" y="108" width="128" height="38" rx="7" fill="#fef3c7" stroke="#d97706" stroke-width="1.6"/>
      <text x="198" y="124" text-anchor="middle" font-size="11" font-weight="800" fill="#92400e">입구: Arg120 (자석)</text>
      <text x="198" y="139" text-anchor="middle" font-size="9.5" fill="#b45309">-COOH 기를 끌어당겨 고정</text>

      <rect x="294" y="108" width="132" height="46" rx="7" fill="#fff1f2" stroke="#e11d48" stroke-width="1.8"/>
      <text x="360" y="126" text-anchor="middle" font-size="11" font-weight="800" fill="#be123c">${isStep2 ? "OAS530 (잠금 완료)" : "표적: Ser530 (-OH)"}</text>
      <text x="360" y="143" text-anchor="middle" font-size="9.5" fill="#9f1239">${isStep2 ? "공유결합 1.37 Å 형성" : "아세틸기 받는 자물쇠"}</text>

      <rect x="362" y="272" width="142" height="36" rx="7" fill="#f1f5f9" stroke="#64748b"/>
      <text x="433" y="288" text-anchor="middle" font-size="10" font-weight="800" fill="#334155">통로 벽: Val349 · Phe381</text>
      <text x="433" y="301" text-anchor="middle" font-size="9.5" fill="#64748b">방향족 90° 구조만 통과</text>

      <rect x="462" y="176" width="112" height="68" rx="8" fill="#ccfbf1" stroke="#0d8f8a" stroke-width="1.8"/>
      <text x="518" y="198" text-anchor="middle" font-size="11" font-weight="800" fill="#086b70">깊은 곳: Tyr385</text>
      <text x="518" y="214" text-anchor="middle" font-size="10" fill="#115e59">염증 물질(PG)</text>
      <text x="518" y="229" text-anchor="middle" font-size="10" fill="#115e59">실제 생성 부위</text>

      ${aspirinEntry}
    `;
  }

  function buildAspirinSdfFromPack(sb) {
    const conf = sb?.aspirin_3d_conformer;
    if (!conf || !conf.atoms || !conf.bonds) return "";
    const padNum = (n, w) => String(n).padStart(w, " ");
    const padFloat = (v) => Number(v).toFixed(4).padStart(10, " ");
    const lines = [
      "Aspirin (ETKDGv3 + MMFF94s)",
      "  RDKit     3D",
      "",
      `${padNum(conf.atoms.length, 3)}${padNum(conf.bonds.length, 3)}  0  0  0  0  0  0  0  0999 V2000`,
    ];
    conf.atoms.forEach((a) => {
      lines.push(`${padFloat(a.x)}${padFloat(a.y)}${padFloat(a.z)} ${String(a.elem).padEnd(3, " ")} 0  0  0  0  0  0  0  0  0  0  0  0`);
    });
    conf.bonds.forEach((b) => {
      lines.push(`${padNum(b[0] + 1, 3)}${padNum(b[1] + 1, 3)}${padNum(b[2] || 1, 3)}  0  0  0  0`);
    });
    lines.push("M  END", "$$$$");
    return `${lines.join("\n")}\n`;
  }

  let refresh3dView = () => {};

  function init3dViewer() {
    const host = elements.viewer3dHost;
    if (!host || !PACK) return;

    let viewer = null;
    let webglFailed = false;
    let coxFullProtein = false;

    function renderErrorFallback(reason) {
      webglFailed = true;
      host.innerHTML = `<div class="viewer3d-error"><strong>3D WebGL 뷰어를 초기화하지 못했습니다.</strong><br/>${reason || "브라우저 WebGL 컨텍스트를 사용할 수 없습니다."}<br/>상단의 <strong>③ 정상 vs 분해 비교 도해</strong>와 <strong>2D 구조·반응 메커니즘</strong>은 정상 동작합니다.</div>`;
    }

    function ensureViewer() {
      if (webglFailed) return null;
      if (viewer) return viewer;
      if (!root.$3Dmol || !root.$3Dmol.createViewer) {
        renderErrorFallback("3Dmol.js 로컬 런타임이 로드되지 않았습니다.");
        return null;
      }
      if (host.clientWidth < 10 || host.clientHeight < 10) return null;
      try {
        const testCanvas = document.createElement("canvas");
        const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl") || testCanvas.getContext("experimental-webgl");
        if (!gl || (gl.isContextLost && gl.isContextLost())) {
          throw new Error("WebGL 미지원 환경");
        }
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        host.replaceChildren();
        viewer = root.$3Dmol.createViewer(host, { backgroundColor: "#ffffff", antialias: true });
        return viewer;
      } catch (err) {
        renderErrorFallback(err.message);
        return null;
      }
    }

    function syncToolbarAndVisibility() {
      const mode = state.viewer3dMode;
      const isMech = mode === "mechanism";
      const isCox = mode === "cox2";
      if (elements.coxMechanismSvg) elements.coxMechanismSvg.classList.toggle("hidden", !isMech);
      host.classList.toggle("hidden", isMech);
      if (elements.viewer3dLegend) elements.viewer3dLegend.classList.toggle("hidden", isMech);

      if (buttons.viewer3dRibbon) {
        buttons.viewer3dRibbon.classList.toggle("hidden", !isCox);
        buttons.viewer3dRibbon.textContent = state.viewer3dShowRibbon ? "리본 숨기기" : "리본 보기";
        buttons.viewer3dRibbon.classList.toggle("active", state.viewer3dShowRibbon);
      }
      if (buttons.viewer3dDist) {
        buttons.viewer3dDist.classList.toggle("hidden", !isCox);
        buttons.viewer3dDist.textContent = state.viewer3dShowDist ? "거리 ON" : "거리 OFF";
        buttons.viewer3dDist.classList.toggle("active", state.viewer3dShowDist);
      }
      if (buttons.viewer3dZoomFull) {
        buttons.viewer3dZoomFull.classList.toggle("hidden", !isCox);
        buttons.viewer3dZoomFull.classList.toggle("active", coxFullProtein);
      }
      if (buttons.viewer3dLabels) {
        buttons.viewer3dLabels.classList.toggle("hidden", isMech);
        buttons.viewer3dLabels.textContent = state.viewer3dShowLabels ? "라벨 ON" : "라벨 OFF";
        buttons.viewer3dLabels.classList.toggle("active", state.viewer3dShowLabels);
      }
      if (buttons.viewer3dReset) {
        buttons.viewer3dReset.classList.toggle("hidden", isMech);
        buttons.viewer3dReset.textContent = isCox ? "활성 부위 맞춤" : "시점 초기화";
      }

      if (elements.viewer3dLegend) {
        if (isCox) {
          elements.viewer3dLegend.innerHTML = `
            <span><i class="viewer3d-dot" style="background:#b41466;"></i>OAS530 (아세틸화 Ser530)</span>
            <span><i class="viewer3d-dot" style="background:#008698;"></i>TYR385 (촉매 핵심)</span>
            <span><i class="viewer3d-dot" style="background:#c26a0a;"></i>ARG120 (입구 앵커)</span>
            <span><i class="viewer3d-dot" style="background:#64748b;"></i>VAL349 · PHE381 채널벽</span>
            <span><i class="viewer3d-dot" style="background:#bbcbd1;"></i>COX-2 단백질 리본</span>
          `;
        } else {
          elements.viewer3dLegend.innerHTML = `
            <span><i class="viewer3d-dot" style="background:#b41466;"></i>아세톡시기 (-OCOCH₃ · 가수분해/약효)</span>
            <span><i class="viewer3d-dot" style="background:#0284c7;"></i>카르복실기 (-COOH · pKa 3.49)</span>
            <span><i class="viewer3d-dot" style="background:#15803d;"></i>벤젠 고리 (90° 직교)</span>
          `;
        }
      }
    }

    function renderFocusButtons() {
      if (!elements.viewer3dFocusBar) return;
      if (state.viewer3dMode === "mechanism") {
        const steps = [
          [1, "1단계: 통로 진입"],
          [2, "2단계: Ser530 영구 잠금"],
          [3, "3단계: 분해 불량품(OOS) 비교"],
        ];
        elements.viewer3dFocusBar.innerHTML = steps
          .map(([num, label]) => `<button type="button" class="viewer3d-focus-btn${state.viewer3dMechStep === num ? " active" : ""}" data-mech-view-step="${num}">${label}</button>`)
          .join("");
        elements.viewer3dFocusBar.querySelectorAll("[data-mech-view-step]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.viewer3dMechStep = Number(btn.getAttribute("data-mech-view-step"));
            renderFocusButtons();
            updateInfoBox();
            renderCoxMechanismSvg(state.viewer3dMechStep);
          });
        });
        return;
      }

      const opts = state.viewer3dMode === "cox2"
        ? [
          ["all", "전체 활성 부위"],
          ["oas530", "OAS530 (Ser530 아세틸화)"],
          ["tyr385", "TYR385 (촉매 잔기)"],
          ["arg120", "ARG120 (입구 앵커)"],
        ]
        : [
          ["all", "전체 분자 (21원자)"],
          ["acetoxy", "🔥 건조기 가수분해 절단 부위"],
          ["carboxyl", "❄️ 결정화 pH 작용 부위"],
          ["benzene", "📐 90° 뒤틀린 입체 구조"],
        ];
      elements.viewer3dFocusBar.innerHTML = opts
        .map(([key, label]) => `<button type="button" class="viewer3d-focus-btn${state.viewer3dFocus === key ? " active" : ""}" data-3d-focus="${key}">${label}</button>`)
        .join("");

      elements.viewer3dFocusBar.querySelectorAll("[data-3d-focus]").forEach((btn) => {
        btn.addEventListener("click", () => {
          coxFullProtein = false;
          state.viewer3dFocus = btn.getAttribute("data-3d-focus");
          renderFocusButtons();
          updateInfoBox();
          draw3d(true);
        });
      });
    }

    function updateHoverTip(msg) {
      if (!elements.viewer3dHoverTip) return;
      if (msg) {
        elements.viewer3dHoverTip.innerHTML = msg;
        return;
      }
      if (state.viewer3dMode === "mechanism") {
        const tips = {
          1: "1단계: 온전한 아스피린의 <strong>-COOH</strong>가 COX-2 입구(Arg120)에 고정되면서, <strong>-COCH₃(아세틸기)</strong>가 효소 내부 Ser530을 향합니다.",
          2: "2단계: 아세틸기가 Ser530에 <strong>1.37 Å 공유결합</strong>으로 영구 부착(OAS530)되어 염증 원인 물질(아라키돈산)의 통로를 완전히 막습니다.",
          3: "핵심 결론: 건조기에서 이미 가수분해된 불량품(유리 살리실산)은 <strong>Ser530을 잠글 아세틸기가 없어</strong> 약효가 사라지고 위 점막만 자극합니다.",
        };
        elements.viewer3dHoverTip.innerHTML = tips[state.viewer3dMechStep] || tips[3];
      } else if (state.viewer3dMode === "cox2") {
        elements.viewer3dHoverTip.innerHTML = "마우스 드래그로 회전, 휠로 확대/축소하며 <strong>PDB 5F19 인간 COX-2 단백질 리본과 아세틸화된 Ser530(OAS530)</strong>을 살펴보십시오.";
      } else {
        elements.viewer3dHoverTip.innerHTML = "원자에 마우스를 올리거나 위 버튼을 눌러 <strong>건조기 가수분해 절단 부위 · 결정화 pH 작용 부위</strong>를 3D로 확인하세요.";
      }
    }

    function updateInfoBox() {
      const sb = PACK.structural_biology;
      if (state.viewer3dMode === "cox2") {
        const distHtml = sb.cox2_5f19_active_site.distances
          .map((d) => `<li><strong>${d.label}:</strong> ${d.distance_angstrom} Å</li>`)
          .join("");
        elements.viewer3dInfo.innerHTML = `
          <h4>PDB 5F19 · 인간 COX-2 활성 부위 (해상도 2.04 Å)</h4>
          <p>아스피린이 COX-2 소수성 통로로 들어가 <strong>Ser530을 비가역적으로 아세틸화(OAS530)</strong>해 프로스타글란딘 합성을 막은 실제 X선 결정 구조입니다.</p>
          <ul class="viewer3d-spec-list">
            <li><span style="color:#b41466;font-weight:800;">● OAS530 (Ser530 + 아세틸):</span> ${COX2_RESIDUE_META[530].desc}</li>
            <li><span style="color:#008698;font-weight:800;">● TYR385 (촉매 티로신):</span> ${COX2_RESIDUE_META[385].desc}</li>
            <li><span style="color:#c26a0a;font-weight:800;">● ARG120 (입구 앵커):</span> ${COX2_RESIDUE_META[120].desc}</li>
            ${distHtml}
          </ul>
        `;
      } else if (state.viewer3dMode === "mechanism") {
        elements.viewer3dInfo.innerHTML = `
          <h4>왜 공정에서 가수분해를 막아야 할까?</h4>
          <p>아스피린은 <strong>열쇠(-COCH₃)가 달린 자물쇠 잠금 장치</strong>입니다. 실제 COX-2 결정 구조(PDB <code>5F19</code>, 해상도 2.04 Å)에서 확인된 핵심 원리:</p>
          <ul class="viewer3d-spec-list">
            <li><strong style="color:#0369a1;">1. 입구 고정 (Arg120):</strong> 카르복실기(<code>-COOH</code>)가 효소 입구 Arg120과 결합해 방향을 잡습니다. (통로 폭 10.23 Å)</li>
            <li><strong style="color:#be123c;">2. 영구 잠금 (Ser530 → OAS530):</strong> 아세톡시기의 아세틸기(<code>-COCH₃</code>)가 Ser530에 <strong>1.37 Å 공유결합</strong>으로 결합해 촉매 부위(Tyr385, 거리 3.08 Å)로 가는 통로를 막습니다.</li>
            <li><strong style="color:#b91c1c;">3. 건조기 OOS의 치명적 결과:</strong> 습윤 상태에서 건조 온도가 높아져 아세틸기가 떨어지면(<strong>유리 살리실산 > 0.10%</strong>), 약효는 사라지고 위벽 자극만 남아 전량 <strong>출하 반려</strong>됩니다.</li>
          </ul>
        `;
      } else {
        elements.viewer3dInfo.innerHTML = `
          <h4>아스피린 3D 분자와 공정 제어의 연결 (C₉H₈O₄)</h4>
          <p>가상 공정에서 조절하는 온도·pH·수분 조건은 모두 아스피린 분자의 특정 부위를 지키거나 활용하기 위한 것입니다.</p>
          <ul class="viewer3d-spec-list">
            <li><span style="color:#b41466;font-weight:800;">● 건조기 취약 부위 (-OCOCH₃):</span> ${ASPIRIN_GROUPS.acetoxy.processNote}</li>
            <li><span style="color:#0284c7;font-weight:800;">● 결정화 작용 부위 (-COOH):</span> ${ASPIRIN_GROUPS.carboxyl.processNote}</li>
            <li><span style="color:#15803d;font-weight:800;">● 입체 구조 (90° 직교):</span> ${ASPIRIN_GROUPS.benzene.processNote}</li>
            <li><strong>실측 3D 데이터:</strong> RDKit ETKDGv3/MMFF94s (${sb.aspirin_3d_conformer.atoms.length}원자 · ${sb.aspirin_3d_conformer.bonds.length}결합)</li>
          </ul>
        `;
      }
      updateHoverTip("");
    }

    function add3dLabel(v, text, pos, borderColor) {
      v.addLabel(text, {
        position: pos,
        backgroundColor: "#ffffff",
        backgroundOpacity: 0.92,
        borderThickness: 1.5,
        borderColor: borderColor || "#334155",
        fontColor: "#172126",
        font: "Malgun Gothic, sans-serif",
        fontSize: 11.5,
        inFront: true,
        padding: 4,
      });
    }

    function draw3d(resetCam = false) {
      if (state.viewer3dMode === "mechanism") {
        renderCoxMechanismSvg(state.viewer3dMechStep);
        return;
      }
      const v = ensureViewer();
      if (!v) return;
      v.resize();
      v.clear();

      if (state.viewer3dMode === "cox2") {
        const pdbStr = root.ASPIRIN_COX2_5F19_PDB;
        if (!pdbStr) {
          renderErrorFallback("PDB 5F19 리본 데이터가 로드되지 않았습니다.");
          return;
        }
        const model = v.addModel(pdbStr, "pdb", { keepH: false });
        model.setStyle({}, state.viewer3dShowRibbon ? { cartoon: { color: "#bbcbd1", opacity: 0.58 } } : {});

        const foc = state.viewer3dFocus;
        model.setStyle(
          { resi: 530 },
          {
            stick: { radius: foc === "oas530" ? 0.25 : 0.20, colorscheme: { C: "#b41466", N: "#305bb2", O: "#dd3434" } },
            sphere: { scale: foc === "oas530" ? 0.30 : 0.24, colorscheme: { C: "#b41466", N: "#305bb2", O: "#dd3434" } },
          }
        );
        model.setStyle(
          { resi: 385 },
          {
            stick: { radius: foc === "tyr385" ? 0.23 : 0.16, colorscheme: { C: "#008698", N: "#305bb2", O: "#dd3434" } },
            sphere: { scale: foc === "tyr385" ? 0.25 : 0.18, colorscheme: { C: "#008698", N: "#305bb2", O: "#dd3434" } },
          }
        );
        model.setStyle(
          { resi: 120 },
          {
            stick: { radius: foc === "arg120" ? 0.23 : 0.16, colorscheme: { C: "#c26a0a", N: "#305bb2", O: "#dd3434" } },
            sphere: { scale: foc === "arg120" ? 0.25 : 0.18, colorscheme: { C: "#c26a0a", N: "#305bb2", O: "#dd3434" } },
          }
        );
        model.setStyle(
          { resi: [349, 381] },
          {
            stick: { radius: 0.12, colorscheme: { C: "#64748b", N: "#305bb2", O: "#dd3434" } },
          }
        );

        const atoms = model.selectedAtoms({ resi: [120, 349, 381, 385, 530] });
        const findA = (resi, atomName) => atoms.find((a) => a.resi === resi && a.atom === atomName);
        const centroid = (resi) => {
          const list = atoms.filter((a) => a.resi === resi);
          if (!list.length) return { x: 0, y: 0, z: 0 };
          return list.reduce((p, a) => ({ x: p.x + a.x / list.length, y: p.y + a.y / list.length, z: p.z + a.z / list.length }), { x: 0, y: 0, z: 0 });
        };

        const oasOg = findA(530, "OG");
        const oasC1a = findA(530, "C1A");
        const oasOac = findA(530, "OAC");
        const tyrOh = findA(385, "OH");
        const argNh = findA(120, "NH1");
        const valCa = findA(349, "CA");

        if (state.viewer3dShowDist) {
          [
            [oasOg, oasC1a, "#b41466", "1.37 Å 공유결합"],
            [oasOac, tyrOh, "#008698", "3.08 Å 수소결합"],
            [argNh, valCa, "#c26a0a", "10.23 Å 포켓폭"],
          ].forEach(([a1, a2, col, txt]) => {
            if (!a1 || !a2) return;
            v.addCylinder({
              start: { x: a1.x, y: a1.y, z: a1.z },
              end: { x: a2.x, y: a2.y, z: a2.z },
              radius: 0.055,
              dashed: true,
              dashLength: 0.18,
              gapLength: 0.13,
              color: col,
            });
            if (state.viewer3dShowLabels) {
              add3dLabel(v, txt, { x: (a1.x + a2.x) / 2, y: (a1.y + a2.y) / 2, z: (a1.z + a2.z) / 2 }, col);
            }
          });
        }

        if (state.viewer3dShowLabels) {
          add3dLabel(v, "OAS530 · 아세틸화 Ser530", centroid(530), "#b41466");
          add3dLabel(v, "TYR385 · 촉매 티로신", centroid(385), "#008698");
          add3dLabel(v, "ARG120 · 입구 앵커", centroid(120), "#c26a0a");
        }

        v.setHoverable({ resi: [120, 349, 381, 385, 530] }, true, (atom) => {
          const meta = COX2_RESIDUE_META[atom.resi];
          const acetylFlag = atom.resi === 530 && ["C1A", "C2A", "OAC"].includes(atom.atom) ? " · <strong>전이된 아세틸기</strong>" : "";
          updateHoverTip(`<strong>${atom.resn}${atom.resi} · ${atom.atom}${acetylFlag}</strong> — ${meta ? meta.desc : "COX-2 활성 부위 잔기"}`);
        }, () => updateHoverTip(""));

        if (resetCam || true) {
          if (coxFullProtein) {
            v.zoomTo({});
          } else if (foc === "oas530") {
            v.zoomTo({ resi: [530, 385] });
            v.zoom(0.95);
          } else if (foc === "tyr385") {
            v.zoomTo({ resi: [385, 381, 530] });
            v.zoom(0.95);
          } else if (foc === "arg120") {
            v.zoomTo({ resi: [120, 349] });
            v.zoom(0.95);
          } else {
            v.zoomTo({ resi: [120, 349, 381, 385, 530] });
            v.zoom(0.88);
          }
        }
        v.render();
        return;
      }

      // Aspirin 3D Conformer mode
      const sb = PACK.structural_biology;
      const sdfStr = buildAspirinSdfFromPack(sb);
      const model = v.addModel(sdfStr, "sdf");
      const foc = state.viewer3dFocus;

      if (foc === "all") {
        model.setStyle({}, { stick: { radius: 0.15 }, sphere: { scale: 0.24 } });
      } else {
        const grp = ASPIRIN_GROUPS[foc];
        const serials = (grp ? grp.indices : []).map((i) => i + 1);
        const accentMap = { acetoxy: "#b41466", carboxyl: "#0284c7", benzene: "#15803d" };
        model.setStyle({}, {
          stick: { radius: 0.11, color: "#cbd5e1", opacity: 0.35 },
          sphere: { scale: 0.17, color: "#cbd5e1", opacity: 0.35 },
        });
        model.setStyle({ serial: serials }, {
          stick: { radius: 0.18, colorscheme: { C: accentMap[foc] || "#086b70", O: "#dd3434", H: "#e2e8f0" } },
          sphere: { scale: 0.27, colorscheme: { C: accentMap[foc] || "#086b70", O: "#dd3434", H: "#ffffff" } },
        });
      }

      const atoms = model.selectedAtoms({});
      const posOf = (idx) => {
        const a = atoms[idx];
        return a ? { x: a.x, y: a.y, z: a.z } : { x: 0, y: 0, z: 0 };
      };

      if (foc === "acetoxy" && atoms[1] && atoms[3]) {
        const p1 = posOf(1);
        const p3 = posOf(3);
        const mid = { x: (p1.x + p3.x) / 2, y: (p1.y + p3.y) / 2, z: (p1.z + p3.z) / 2 };
        v.addCylinder({
          start: { x: mid.x, y: mid.y - 1.15, z: mid.z + 0.5 },
          end: { x: mid.x, y: mid.y + 1.15, z: mid.z - 0.5 },
          radius: 0.055,
          dashed: true,
          dashLength: 0.16,
          gapLength: 0.12,
          color: "#b41466",
        });
        if (state.viewer3dShowLabels) {
          add3dLabel(v, "✂ 가수분해 절단 (C–O)", { x: mid.x, y: mid.y - 1.2, z: mid.z + 0.5 }, "#b41466");
        }
      }

      if (state.viewer3dShowLabels) {
        Object.entries(ASPIRIN_GROUPS).forEach(([gKey, grp]) => {
          if (foc !== "all" && foc !== gKey) return;
          const col = gKey === "acetoxy" ? "#b41466" : gKey === "carboxyl" ? "#0284c7" : "#15803d";
          add3dLabel(v, grp.shortLabel, posOf(grp.anchorIdx), col);
        });
      }

      v.setHoverable({}, true, (atom) => {
        const idx = atom.serial - 1;
        let groupName = "방향족 벤젠 고리";
        if (ASPIRIN_GROUPS.acetoxy.indices.includes(idx)) groupName = ASPIRIN_GROUPS.acetoxy.label;
        else if (ASPIRIN_GROUPS.carboxyl.indices.includes(idx)) groupName = ASPIRIN_GROUPS.carboxyl.label;
        const role = ASPIRIN_ATOM_DESC[idx] || (atom.elem === "H" ? "치환기 또는 고리 수소" : "방향족 벤젠 고리 탄소");
        updateHoverTip(`<strong>[${groupName}] ${atom.elem}#${idx}</strong> — ${role}`);
      }, () => updateHoverTip(""));

      v.zoomTo({});
      v.zoom(0.92);
      v.render();
    }

    refresh3dView = () => {
      syncToolbarAndVisibility();
      renderFocusButtons();
      updateInfoBox();
      draw3d(true);
    };

    document.querySelectorAll("[data-3d-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-3d-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        state.viewer3dMode = btn.getAttribute("data-3d-mode");
        state.viewer3dFocus = "all";
        coxFullProtein = false;
        refresh3dView();
      });
    });

    if (buttons.viewer3dRibbon) {
      buttons.viewer3dRibbon.addEventListener("click", () => {
        state.viewer3dShowRibbon = !state.viewer3dShowRibbon;
        syncToolbarAndVisibility();
        draw3d(false);
      });
    }

    if (buttons.viewer3dDist) {
      buttons.viewer3dDist.addEventListener("click", () => {
        state.viewer3dShowDist = !state.viewer3dShowDist;
        syncToolbarAndVisibility();
        draw3d(false);
      });
    }

    if (buttons.viewer3dZoomFull) {
      buttons.viewer3dZoomFull.addEventListener("click", () => {
        coxFullProtein = !coxFullProtein;
        syncToolbarAndVisibility();
        draw3d(true);
      });
    }

    if (buttons.viewer3dLabels) {
      buttons.viewer3dLabels.addEventListener("click", () => {
        state.viewer3dShowLabels = !state.viewer3dShowLabels;
        syncToolbarAndVisibility();
        draw3d(false);
      });
    }

    if (buttons.viewer3dReset) {
      buttons.viewer3dReset.addEventListener("click", () => {
        coxFullProtein = false;
        state.viewer3dFocus = "all";
        syncToolbarAndVisibility();
        renderFocusButtons();
        updateInfoBox();
        draw3d(true);
      });
    }

    syncToolbarAndVisibility();
    renderFocusButtons();
    updateInfoBox();
    renderCoxMechanismSvg(state.viewer3dMechStep);
  }

  // === Controls & Report ===
  function startSimulation() {
    if (state.pausedByInterlock) {
      const c = getControlValues();
      if (c.feedRate > 55 || c.coolingFlow < 55 || c.catalystLoading > 70) {
        addLog("재가동 차단", "비상 정지 후에는 원료 유입 속도 55 kg/h 이하, 냉각수 유량 55% 이상, 촉매 투입량 70% 이하가 필요합니다.", "danger");
        render();
        return;
      }
      state.pausedByInterlock = false;
    }
    if (state.elapsed >= 60) resetSimulation();
    state.running = true;
    clearInterval(state.timer);
    state.timer = setInterval(tick, 1000 / getControlValues().simSpeed);
    render();
  }

  function pauseSimulation() {
    state.running = false;
    clearInterval(state.timer);
    render();
  }

  function finishSimulation() {
    state.running = false;
    clearInterval(state.timer);
    render();
    showReport();
  }

  function applyControlsObject(presetCfg) {
    controls.reactorVolume.value = String(presetCfg.reactorVolumeL);
    controls.feedRate.value = String(presetCfg.feedRate);
    controls.coolingFlow.value = String(presetCfg.coolingFlow);
    controls.catalystLoading.value = String(presetCfg.catalystLoading);
    controls.reactantRatio.value = String(Math.round(presetCfg.reactantRatio * 100));
    controls.coolingRate.value = String(presetCfg.coolingRate);
    controls.filterPressureControl.value = String(presetCfg.filterPressure);
    controls.dryerAirTemp.value = String(presetCfg.dryerAirTemp);
    controls.tabletForce.value = String(presetCfg.tabletForce);
    controls.packagingType.value = presetCfg.packagingType;
    controls.storageTemp.value = String(presetCfg.storageTemp);
    controls.pidEnabled.checked = Boolean(presetCfg.pidEnabled);
    controls.pidSetpoint.value = String(presetCfg.pidSetpoint ?? DEFAULT_CONTROLS.pidSetpoint);
    controls.pidKp.value = String(presetCfg.pidKp ?? DEFAULT_CONTROLS.pidKp);
    controls.pidKi.value = String(presetCfg.pidKi ?? DEFAULT_CONTROLS.pidKi);
    controls.pidKd.value = String(presetCfg.pidKd ?? DEFAULT_CONTROLS.pidKd);
  }

  function applyPreset(presetKey) {
    const preset = PRESETS[presetKey];
    if (!preset) return;
    clearInterval(state.timer);
    const keepUi = {
      savedRuns: state.savedRuns,
      activePreset: presetKey,
      selectedInquirySubject: state.selectedInquirySubject,
      viewer3dMode: state.viewer3dMode,
      viewer3dMechStep: state.viewer3dMechStep,
      viewer3dFocus: state.viewer3dFocus,
      viewer3dShowRibbon: state.viewer3dShowRibbon,
      viewer3dShowLabels: state.viewer3dShowLabels,
      viewer3dShowDist: state.viewer3dShowDist,
    };
    Object.assign(state, createInitialState(), keepUi);
    applyControlsObject(preset);
    if (elements.presetSelect) elements.presetSelect.value = presetKey;
    const c = getControlValues();
    state.lastMetrics = calculateStep(processSnapshot(), c, state.event, false);
    const modeNote = preset.pidEnabled ? " · 반응기 PID 자동 제어 활성" : " · 수동 제어 모드";
    addLog("시나리오 프리셋 적용", `'${preset.label}' 조건으로 공정 파라미터를 초기화했습니다${modeNote}.`, "success");
    render();
  }

  function resetSimulation() {
    clearInterval(state.timer);
    const keepUi = {
      savedRuns: state.savedRuns,
      selectedInquirySubject: state.selectedInquirySubject,
      viewer3dMode: state.viewer3dMode,
      viewer3dMechStep: state.viewer3dMechStep,
      viewer3dFocus: state.viewer3dFocus,
      viewer3dShowRibbon: state.viewer3dShowRibbon,
      viewer3dShowLabels: state.viewer3dShowLabels,
      viewer3dShowDist: state.viewer3dShowDist,
    };
    Object.assign(state, createInitialState(), keepUi);
    applyControlsObject(DEFAULT_CONTROLS);
    if (elements.presetSelect) elements.presetSelect.value = "";
    render();
  }

  function applyEmergencyCoolant() {
    if (!state.pausedByInterlock || state.coolantFlushing) return;
    state.coolantFlushing = true;
    addLog("비상 냉각수 투입", "재킷 냉각 계수를 일시적으로 높여 반응기 온도를 55℃ 부근으로 낮춥니다.", "success");
    setTimeout(() => {
      state.reactorTempK = 328.15;
      state.pausedByInterlock = false;
      state.coolantFlushing = false;
      state.lastMetrics = calculateStep(processSnapshot(), getControlValues(), state.event, false);
      render();
    }, 800);
    render();
  }

  function showReport() {
    const c = getControlValues();
    const metrics = state.lastMetrics || calculateStep(processSnapshot(), c, state.event, false);
    const rel = evaluateQualityAndFormulation(state.totalProduct, metrics, c);
    const tea = evaluateTechnoEconomics(state.totalFeedKg, metrics, rel, c, state.elapsed);
    const averageYield = state.tickCount ? state.yieldSum / state.tickCount : metrics.instantaneousYield;
    const safetyScore = Math.round((state.safeTicks / Math.max(state.tickCount, 1)) * 100);
    const targetProgress = Math.round(clamp((rel.totalProductKg / c.targetAmountKg) * 100, 0, 999));
    const qcBonus = metrics.qcPassed ? 15 : 0;
    const efficiencyScore = Math.round(clamp(averageYield * 0.45 + safetyScore * 0.3 + clamp(targetProgress, 0, 100) * 0.1 + qcBonus, 0, 100));

    const cards = [
      ["최종 API 생산량", `${Math.round(rel.totalProductKg).toLocaleString("ko-KR")} kg (${targetProgress}%)`],
      ["약전 QC 판정", metrics.qcPassed ? "적합 (출하 승인)" : "부적합 (출하 반려)"],
      ["출하 가능 정제 (100mg)", `${rel.tablets100.toLocaleString("ko-KR")} 정`],
      ["공정 단가 / 순이익", `${fmt(tea.unitCostKrw, 2)}원/정 · ${tea.netProfitKrw >= 0 ? "+" : ""}${Math.round(tea.netProfitKrw / 10000)}만원`],
    ];
    elements.reportGrid.innerHTML = cards.map((card) => `<div class="report-card"><span>${card[0]}</span><strong>${card[1]}</strong></div>`).join("");

    elements.reportSummary.textContent = metrics.qcPassed
      ? `약전 4개 항목(함량 ${fmt(metrics.assayPct, 2)}%, 유리 살리실산 ${fmt(metrics.freeSalicylicPct, 3)}%, LOD ${fmt(metrics.moisture, 2)}%)을 모두 통과하여 100 mg 정제 ${rel.tablets100.toLocaleString("ko-KR")} 정(예상 유통기한 ${rel.formulation.shelfLifeMonths}개월)의 완제의약품 출하가 승인되었습니다.`
      : `생산된 API ${Math.round(rel.totalProductKg).toLocaleString("ko-KR")} kg이 약전 QC 기준(${rel.failReasons.join(", ")})을 이탈하여 완제의약품 출하가 반려되었습니다.`;

    elements.reportCauseList.innerHTML = [
      `반응공학: 평균 수율 ${fmt(averageYield)}%, 반응 전환율 ${fmt(metrics.conversion)}%, 원자경제성 75.0% · 실시간 E-factor ${fmt(metrics.eFactor, 2)} · 효율 ${efficiencyScore}점`,
      `결정화·여과: ${metrics.mszwExceeded ? "MSZW 이탈로 미세결정이 증가해" : "준안정대 내부 운전으로"} 케이크 저항 ${fmt(metrics.cakeResistance, 2)}, 타정 유동성 '${metrics.tabletFlowability}' 상태를 보였습니다.`,
      `제형·안정성·경제성: 경도 ${fmt(rel.formulation.hardnessKp, 1)} kp, 포장 '${rel.formulation.packagingLabel}'(${rel.formulation.storageTemp}℃) 기준 유통기한 ${rel.formulation.shelfLifeMonths}개월, 정제당 제조원가 ${fmt(tea.unitCostKrw, 2)}원.`,
    ].map((x) => `<li>${x}</li>`).join("");

    elements.conceptFeedback.innerHTML = [
      { title: "원료→API 공정", points: [`전환율 ${fmt(metrics.conversion)}%`, `병목 장치: ${UNIT_NAMES[metrics.bottleneck] || "없음"}`] },
      { title: "약전 QC · 완제 출하 · TEA", points: [`유리SA ${fmt(metrics.freeSalicylicPct, 3)}% · 유통기한 ${rel.formulation.shelfLifeMonths}개월`, `총원가 ${Math.round(tea.totalCostKrw / 10000)}만원 · 순이익 ${tea.netProfitKrw >= 0 ? "+" : ""}${Math.round(tea.netProfitKrw / 10000)}만원`] },
    ].map((item) => `<article><h4>${item.title}</h4><ul>${item.points.map((p) => `<li>${p}</li>`).join("")}</ul></article>`).join("");

    const samples = Math.max(state.controlSamples, 1);
    const avg = Object.fromEntries(Object.entries(state.controlSums).map(([k, s]) => [k, s / samples]));
    elements.operationRecord.innerHTML = [
      ["평균 원료 유입", `${fmt(avg.feedRate)} kg/h`],
      ["평균 냉각수", percent(avg.coolingFlow, 1)],
      ["평균 결정화 냉각", percent(avg.coolingRate, 1)],
      ["평균 건조 열풍", `${fmt(avg.dryerAirTemp)} ℃`],
      ["인터록 발생", `${state.interlockCount} 회`],
    ].map((card) => `<div class="record-card"><span>${card[0]}</span><strong>${card[1]}</strong></div>`).join("");

    const resolved = state.eventRecords.filter((e) => e.resolved).length;
    elements.eventEvaluation.innerHTML = [
      ["발생 이벤트", `${state.eventRecords.length} 건`],
      ["해결 이벤트", `${resolved} 건`],
      ["안전 운전 비율", `${safetyScore}%`],
    ].map((card) => `<div class="record-card"><span>${card[0]}</span><strong>${card[1]}</strong></div>`).join("");

    const exportRows = getExportRows();
    elements.dataSheetSummary.textContent = `총 ${exportRows.length}개 시점 · ${DATA_SHEET_COLUMNS.length}개 공정/품질/출하 항목이 기록되었습니다.`;
    elements.dataSheetTableHead.innerHTML = `<tr>${DATA_SHEET_COLUMNS.map((col) => `<th>${col.label}</th>`).join("")}</tr>`;
    elements.dataSheetTableBody.innerHTML = exportRows
      .map((row) => `<tr>${DATA_SHEET_COLUMNS.map((col) => `<td>${col.format(row[col.key])}</td>`).join("")}</tr>`)
      .join("");

    const events = state.logs.length ? state.logs.slice().reverse() : [{ time: 0, title: "운전 요약", message: "기록된 경고가 없습니다." }];
    elements.reportEvents.innerHTML = events.map((log) => `<li>${String(log.time).padStart(2, "0")} h · ${log.title}: ${log.message}</li>`).join("");

    elements.reportModal.classList.add("open");
    elements.reportModal.setAttribute("aria-hidden", "false");
  }

  function getExportRows() {
    if (state.history.length > 0) return state.history;
    const c = getControlValues();
    const m = state.lastMetrics || calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
    const rel = evaluateQualityAndFormulation(state.totalProduct, m, c);
    const tea = evaluateTechnoEconomics(state.totalFeedKg, m, rel, c, state.elapsed);
    return [{
      t: state.elapsed,
      pidMode: c.pidEnabled ? "PID자동" : "수동",
      feedRate: c.feedRate,
      coolingFlow: c.coolingFlow,
      catalystLoading: c.catalystLoading,
      reactantRatio: c.reactantRatio,
      coolingRate: c.coolingRate,
      filterPressure: c.filterPressure,
      dryerAirTemp: c.dryerAirTemp,
      reactorTempC: m.reactorTempC,
      conversion: m.conversion,
      crystalTempC: m.crystalTempC,
      mszwStatus: m.mszwExceeded ? "이탈" : "적정",
      finesPct: m.finesFraction * 100,
      cakeResistance: m.cakeResistance,
      dryerTempC: m.dryerTempC,
      lodPct: m.moisture,
      freeSaPct: m.freeSalicylicPct,
      sideImpurityPct: m.sideImpurityPct,
      assayPct: m.assayPct,
      yieldPct: m.instantaneousYield,
      eFactor: m.eFactor,
      hardnessKp: rel.formulation.hardnessKp,
      shelfLifeMonths: rel.formulation.shelfLifeMonths,
      unitCostKrw: tea.unitCostKrw,
      cumulativeApiKg: rel.totalProductKg,
      releasableTablets100: rel.tablets100,
      qcStatus: m.qcPassed ? "적합" : "부적합(OOS)",
      activeEvent: state.event ? state.event.label : "없음",
    }];
  }

  function saveCurrentRun() {
    const c = getControlValues();
    const metrics = state.lastMetrics || calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
    const rel = evaluateQualityAndFormulation(state.totalProduct, metrics, c);
    const tea = evaluateTechnoEconomics(state.totalFeedKg, metrics, rel, c, state.elapsed);
    const avgYield = state.tickCount ? state.yieldSum / state.tickCount : metrics.instantaneousYield;
    const presetLabel = state.activePreset && PRESETS[state.activePreset] ? PRESETS[state.activePreset].label : "사용자설정";
    const batchNum = state.savedRuns.length + 1;
    const runRecord = {
      name: `Batch-${batchNum} (${presetLabel})`,
      presetLabel,
      pidMode: c.pidEnabled ? "PID자동" : "수동",
      elapsedH: state.elapsed,
      apiKg: rel.totalProductKg,
      avgYield,
      freeSaPct: metrics.freeSalicylicPct,
      lodPct: metrics.moisture,
      hardnessKp: rel.formulation.hardnessKp,
      shelfLifeMonths: rel.formulation.shelfLifeMonths,
      unitCostKrw: tea.unitCostKrw,
      netProfitMan: tea.netProfitKrw / 10000,
      qcStatus: metrics.qcPassed ? "적합" : "OOS반려",
    };
    state.savedRuns = [...state.savedRuns, runRecord].slice(-8);
    persistSavedRuns(state.savedRuns);
    addLog("배치 비교함 저장", `${runRecord.name} 결과를 로컬 비교함에 추가했습니다.`, "success");
    renderBatchCompare();
  }

  function clearSavedRuns() {
    state.savedRuns = [];
    persistSavedRuns([]);
    renderBatchCompare();
  }

  function downloadBatchComparisonCsv() {
    if (!state.savedRuns.length) return;
    const csvText = buildBatchComparisonCsv(state.savedRuns);
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aspirin-batch-comparison-${state.savedRuns.length}runs.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    addLog("배치 비교 시트 저장", `${state.savedRuns.length}개 배치 비교 CSV를 다운로드했습니다.`, "success");
  }

  function renderBatchCompare() {
    if (!elements.compareTableBody || !elements.compareChartSvg) return;
    const runs = state.savedRuns;
    if (buttons.downloadCompareCsv) buttons.downloadCompareCsv.disabled = runs.length === 0;
    if (buttons.clearRuns) buttons.clearRuns.disabled = runs.length === 0;

    if (!runs.length) {
      elements.compareTableBody.innerHTML = '<tr><td colspan="8">저장된 배치가 없습니다. 운전 후 [현재 운전 비교함에 저장]을 눌러 조건별 A/B 성능을 비교하십시오.</td></tr>';
      elements.compareChartSvg.innerHTML = `<rect width="420" height="190" rx="8" fill="#f9fbfc" stroke="#e2e8ea"/><text x="210" y="98" text-anchor="middle" font-size="11.5" fill="#687a82">배치를 저장하면 수율(%)과 정제당 단가(원/정) 비교 차트가 표시됩니다.</text>`;
      return;
    }

    elements.compareTableBody.innerHTML = runs
      .map((r) => `<tr>
        <td><strong>${r.name}</strong></td>
        <td>${r.pidMode}</td>
        <td>${fmt(r.apiKg, 1)} kg</td>
        <td>${fmt(r.avgYield, 1)}%</td>
        <td>${fmt(r.freeSaPct, 3)}%</td>
        <td>${r.shelfLifeMonths}개월</td>
        <td>${fmt(r.unitCostKrw, 1)}원</td>
        <td><span class="status-pill ${r.qcStatus === "적합" ? "stable" : "danger"}">${r.qcStatus}</span></td>
      </tr>`)
      .join("");

    const W = 420;
    const H = 190;
    const maxCost = Math.max(20, ...runs.map((r) => r.unitCostKrw)) * 1.15;
    const slotW = (W - 60) / runs.length;
    const barW = Math.min(18, slotW * 0.34);

    const bars = runs.map((r, i) => {
      const cx = 42 + slotW * i + slotW * 0.5;
      const yH = clamp(r.avgYield, 0, 100) * 1.15;
      const cH = clamp((r.unitCostKrw / maxCost) * 115, 2, 115);
      return `
        <rect x="${cx - barW - 2}" y="${145 - yH}" width="${barW}" height="${yH}" rx="2" fill="#0d8f8a"/>
        <text x="${cx - barW / 2 - 2}" y="${140 - yH}" text-anchor="middle" font-size="8.5" fill="#086b70">${fmt(r.avgYield, 0)}%</text>
        <rect x="${cx + 2}" y="${145 - cH}" width="${barW}" height="${cH}" rx="2" fill="#d97706"/>
        <text x="${cx + barW / 2 + 2}" y="${140 - cH}" text-anchor="middle" font-size="8.5" fill="#b45309">${fmt(r.unitCostKrw, 1)}</text>
        <text x="${cx}" y="162" text-anchor="middle" font-size="9" fill="#31424a">B${i + 1}</text>
      `;
    }).join("");

    elements.compareChartSvg.innerHTML = `
      <rect width="${W}" height="${H}" rx="8" fill="#ffffff" stroke="#e2e8ea"/>
      <line x1="36" y1="145" x2="${W - 16}" y2="145" stroke="#cbd5d9" stroke-width="1"/>
      <rect x="40" y="12" width="9" height="9" rx="2" fill="#0d8f8a"/><text x="53" y="20" font-size="9.5" fill="#31424a">수율(%)</text>
      <rect x="108" y="12" width="9" height="9" rx="2" fill="#d97706"/><text x="121" y="20" font-size="9.5" fill="#31424a">단가(원/정)</text>
      ${bars}
      <text x="210" y="180" text-anchor="middle" font-size="9" fill="#687a82">B1~B${runs.length}: 로컬 비교함 저장 배치 순번</text>
    `;
  }

  function downloadExperimentCsv() {
    const rows = getExportRows();
    const csvText = buildExperimentDataSheet(rows, ",");
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aspirin-process-log-${state.elapsed}h.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    addLog("실험 데이터 시트 저장", `${rows.length}행 CSV 파일을 다운로드했습니다.`, "success");
  }

  function copyExperimentTsv() {
    const rows = getExportRows();
    const tsvText = buildExperimentDataSheet(rows, "\t");
    if (navigator.clipboard) {
      navigator.clipboard.writeText(tsvText);
    }
    addLog("시트용 복사 완료", `${rows.length}행 TSV 데이터를 클립보드에 복사했습니다 (엑셀·구글시트 바로 붙여넣기 가능).`, "success");
  }

  function bindEvents() {
    const pidAndMetaInputs = new Set([
      controls.simSpeed,
      controls.targetAmount,
      controls.pidEnabled,
      controls.pidSetpoint,
      controls.pidKp,
      controls.pidKi,
      controls.pidKd,
    ]);
    Object.values(controls).forEach((input) => {
      if (!input) return;
      input.addEventListener("input", () => {
        if (!pidAndMetaInputs.has(input)) {
          state.activePreset = null;
          if (elements.presetSelect) elements.presetSelect.value = "";
        }
        const c = getControlValues();
        state.lastMetrics = calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
        if (evaluateEventResolution(state.lastMetrics)) {
          state.lastMetrics = calculateStep(processSnapshot(), c, state.event, state.coolantFlushing);
        }
        if (state.running && input === controls.simSpeed) startSimulation();
        render();
      });
    });

    if (elements.presetSelect) {
      elements.presetSelect.addEventListener("change", () => {
        if (elements.presetSelect.value) {
          applyPreset(elements.presetSelect.value);
        }
      });
    }

    buttons.start.addEventListener("click", startSimulation);
    buttons.pause.addEventListener("click", pauseSimulation);
    buttons.stop.addEventListener("click", finishSimulation);
    buttons.reset.addEventListener("click", resetSimulation);
    buttons.coolant.addEventListener("click", applyEmergencyCoolant);
    buttons.clearLog.addEventListener("click", () => { state.logs = []; renderAlarmLog(); });
    buttons.closeReport.addEventListener("click", () => {
      elements.reportModal.classList.remove("open");
      elements.reportModal.setAttribute("aria-hidden", "true");
    });
    buttons.downloadCsv.addEventListener("click", downloadExperimentCsv);
    buttons.copyTsv.addEventListener("click", copyExperimentTsv);
    buttons.quickDownloadCsv.addEventListener("click", downloadExperimentCsv);
    buttons.saveRun.addEventListener("click", saveCurrentRun);
    buttons.saveRunFromReport.addEventListener("click", saveCurrentRun);
    buttons.downloadCompareCsv.addEventListener("click", downloadBatchComparisonCsv);
    buttons.clearRuns.addEventListener("click", clearSavedRuns);
    if (buttons.downloadPfdSvg) {
      buttons.downloadPfdSvg.addEventListener("click", () => {
        if (!elements.interactivePfdSvg) return;
        const svgMarkup = elements.interactivePfdSvg.outerHTML.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
        const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `aspirin-14step-pfd-${state.elapsed}h.svg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        addLog("공정 흐름도 SVG 저장", "현재 운전 수치가 반영된 14단계 PFD SVG를 저장했습니다.", "success");
      });
    }

    document.querySelectorAll(".tab-btn").forEach((button) => {
      button.addEventListener("click", () => activateTab(button.dataset.tab));
    });

    document.querySelectorAll(".console-tab-btn").forEach((button) => {
      button.addEventListener("click", () => switchConsolePane(button.getAttribute("data-console-pane")));
    });

    document.querySelectorAll("[data-ms-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-ms-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        state.selectedMsMode = btn.getAttribute("data-ms-mode");
        render();
      });
    });

    document.querySelectorAll("[data-mech-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-mech-type]").forEach((b) => b.classList.toggle("active", b === btn));
        state.selectedMechType = btn.getAttribute("data-mech-type");
        state.selectedMechStep = 0;
        renderMechanism();
      });
    });
  }

  bindEvents();
  initStaticScienceTab();
  renderInquiryTab();
  render();
})(typeof window !== "undefined" ? window : globalThis);
