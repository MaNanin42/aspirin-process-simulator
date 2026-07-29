const MOLAR_MASS = {
  salicylicAcid: 138.12,
  aceticAnhydride: 102.09,
  aspirin: 180.16,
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
  productAssay: 0.92,
};

const INITIAL_STATE = {
  running: false,
  pausedByInterlock: false,
  coolantFlushing: false,
  elapsed: 0,
  totalProduct: 0,
  totalTheoretical: 0,
  safeTicks: 0,
  yieldSum: 0,
  tickCount: 0,
  reactorTempK: 343.15,
  crystalTempC: 42,
  dryerTempC: 64,
  moisture: 8,
  cakeResistance: 1,
  fouling: 0,
  event: null,
  eventRecords: [],
  interlockCount: 0,
  controlSamples: 0,
  controlSums: null,
  logs: [],
  lastMetrics: null,
  timer: null,
};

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
};

const ELEMENT_IDS = {
  elapsedTime: "elapsedTime",
  runState: "runState",
  activeEvent: "activeEvent",
  totalProduct: "totalProduct",
  currentYield: "currentYield",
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
  studentRecordText: "studentRecordText",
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
};

const BUTTON_IDS = {
  start: "startBtn",
  pause: "pauseBtn",
  stop: "stopBtn",
  reset: "resetBtn",
  coolant: "coolantBtn",
  clearLog: "clearLogBtn",
  closeReport: "closeReportBtn",
  copyRecord: "copyRecordBtn",
};

const TAB_IDS = {
  simulator: "simulatorTab",
  learning: "learningTab",
  inquiry: "inquiryTab",
  flow: "flowTab",
};

const EVENT_SCHEDULE = {
  12: { type: "heat", label: "반응기 발열 증가", tip: "냉각수 유량을 올리고 원료 유입 속도를 낮추십시오." },
  28: { type: "filter", label: "여과기 막힘", tip: "여과 압력을 조정하고 공급량을 줄여 케이크 저항을 낮추십시오." },
  43: { type: "crystal", label: "결정화 지연", tip: "결정화기 냉각 속도를 55~65% 범위로 맞추십시오." },
};

const UNIT_NAMES = { reactor: "반응기", crystallizer: "결정화기", filter: "여과기", dryer: "건조기", none: "없음" };

const OPERATING_TARGETS = [
  { label: "반응기 부하", key: "reactorLoad", range: "40~70%", check: (m) => inRange(m.loads.reactor, 40, 70), value: (m) => percent(m.loads.reactor) },
  { label: "결정화기 부하", key: "crystalLoad", range: "40~70%", check: (m) => inRange(m.loads.crystallizer, 40, 70), value: (m) => percent(m.loads.crystallizer) },
  { label: "여과기 부하", key: "filterLoad", range: "40~70%", check: (m) => inRange(m.loads.filter, 40, 70), value: (m) => percent(m.loads.filter) },
  { label: "건조기 부하", key: "dryerLoad", range: "40~70%", check: (m) => inRange(m.loads.dryer, 40, 70), value: (m) => percent(m.loads.dryer) },
  { label: "반응기 온도", key: "reactorTemp", range: "60~85℃", check: (m) => inRange(m.reactorTempC, 60, 85), value: (m) => `${fmt(m.reactorTempC)}℃` },
  { label: "잔류 수분", key: "moisture", range: "3~7%", check: (m) => inRange(m.moisture, 3, 7), value: (m) => percent(m.moisture, 1) },
];

const controls = collectElements(CONTROL_IDS);
const elements = collectElements(ELEMENT_IDS);
const buttons = collectElements(BUTTON_IDS);
const tabs = collectElements(TAB_IDS);
const state = createInitialState();

function collectElements(idMap) {
  return Object.fromEntries(Object.entries(idMap).map(([key, id]) => [key, document.getElementById(id)]));
}

function createInitialState() {
  return {
    ...INITIAL_STATE,
    eventRecords: [],
    controlSums: createControlSums(),
    logs: [],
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
  return Number.isFinite(value) ? value.toFixed(digits) : "0.0";
}

function inRange(value, min, max) {
  return value >= min && value <= max;
}

function setText(element, value) {
  element.textContent = value;
}

function setFlow(element, label, value) {
  element.innerHTML = `<small>${label}</small><strong>${kgPerHour(value)}</strong>`;
}

function percent(value, digits = 0) {
  return `${digits > 0 ? fmt(value, digits) : Math.round(value)} %`;
}

function kgPerHour(value) {
  return `${fmt(value)} kg/h`;
}

function averageControlValues() {
  const samples = Math.max(state.controlSamples, 1);
  return Object.fromEntries(Object.entries(state.controlSums).map(([key, sum]) => [key, sum / samples]));
}

function recordControlSnapshot(c) {
  Object.keys(state.controlSums).forEach((key) => {
    state.controlSums[key] += c[key];
  });
  state.controlSamples += 1;
}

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
    scaleFactor: clamp(reactorVolumeL / 5000, 0.2, 8),
  };
}

function processSnapshot() {
  return {
    reactorTempK: state.reactorTempK,
    crystalTempC: state.crystalTempC,
    dryerTempC: state.dryerTempC,
    moisture: state.moisture,
    cakeResistance: state.cakeResistance,
    fouling: state.fouling,
  };
}

function applyProcessState(nextState) {
  Object.assign(state, nextState);
}

function calculateStep(snapshot = processSnapshot()) {
  const c = getControlValues();
  const eventFactor = getEventFactor();
  const scaleHeatPenalty = Math.pow(c.scaleFactor, 0.22);
  const heatTransferDeficit = clamp(0.78 + Math.pow(c.scaleFactor, 0.28) * 0.22, 0.82, 1.42);
  const effectiveVolume = (c.reactorVolumeL / 1000) * Math.pow(c.scaleFactor, -0.12);
  const feedKgPerH = c.feedRate * Math.pow(c.scaleFactor, 0.35);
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

  const coolantBoost = state.coolantFlushing ? 2.8 : 1;
  const heatGenerated = reactedMol * Math.abs(BASE.reactionEnthalpy) * eventFactor.heat * catalystHeatFactor * 0.11 * scaleHeatPenalty;
  const coolingCoefficient = BASE.uaBase * (0.18 + c.coolingFlow / 72) * coolantBoost / heatTransferDeficit;
  const heatRemoved = coolingCoefficient * Math.max(snapshot.reactorTempK - BASE.coolantTemp, 0);
  const heatLoss = 2.6 * Math.max(snapshot.reactorTempK - BASE.ambientTemp, 0) / heatTransferDeficit;
  const normalizedHeatBalance = heatGenerated - heatRemoved - heatLoss;
  const tempDelta = normalizedHeatBalance / (BASE.reactorHeatCapacity * Math.pow(c.scaleFactor, 0.18));
  const nextReactorTempK = clamp(snapshot.reactorTempK + tempDelta, 298.15, 430.15);

  const reactorTempC = nextReactorTempK - 273.15;
  const sideReactionPenalty = (reactorTempC > 92 ? clamp((reactorTempC - 92) / 52, 0, 0.24) : 0) + catalystPenalty + excessAnhydridePenalty;
  const thermalStress = clamp((reactorTempC - 65) / 58, 0, 1);
  const scaleLoad = clamp((c.scaleFactor - 1) * 4, 0, 24);
  const reactorLoad = clamp(feedKgPerH * 0.72 + thermalStress * 42 + eventFactor.backPressure * 14 + c.catalystLoading * 0.07 + ratioImbalance * 10 - c.coolingFlow * 0.07 + 5 + scaleLoad, 0, 125);

  const targetCrystalTemp = clamp(64 - c.coolingRate * 0.62 + eventFactor.crystalDelay * 12 + scaleLoad * 0.15, 4, 66);
  const nextCrystalTempC = snapshot.crystalTempC + (targetCrystalTemp - snapshot.crystalTempC) * 0.36;
  const saturationConcentration = clamp(0.12 + 0.0105 * nextCrystalTempC, 0.12, 0.82);
  const productConcentration = clamp(reactorOutputKg / Math.max(feedKgPerH * 0.62, 1), 0.05, 1.25);
  const supersaturationRatio = clamp(productConcentration / saturationConcentration, 0.2, 3.2);
  const supersaturation = clamp((supersaturationRatio - 1) / 2.2, 0.05, 0.95);
  const coolingImbalance = Math.abs(c.coolingRate - 56) / 56;
  const crystalEfficiency = clamp(0.48 + supersaturation * 0.54 - coolingImbalance * 0.18 - ratioImbalance * 0.08 - eventFactor.crystalDelay * 0.12, 0.25, 0.94);
  const crystalOutputKg = reactorOutputKg * crystalEfficiency * (1 - sideReactionPenalty);
  const motherLiquorKg = Math.max(
    reactionLiquorKg - crystalOutputKg,
    reactorOutputKg * (0.35 + coolingImbalance * 0.24 + ratioImbalance * 0.12),
  );
  const slurryFlowKg = crystalOutputKg + motherLiquorKg;
  const crystalLoad = clamp(reactorOutputKg * 1.12 + coolingImbalance * 24 + ratioImbalance * 14 + eventFactor.crystalDelay * 35 + eventFactor.backPressure * 10 + 8 + scaleLoad * 0.55, 0, 125);

  const pressureKpa = 18 + c.filterPressure * 1.35;
  const nextCakeResistance = clamp(snapshot.cakeResistance + crystalOutputKg * 0.006 + ratioImbalance * 0.012 + eventFactor.filterClog * 0.09 - c.filterPressure * 0.0028, 0.75, 3.8);
  const nextFouling = clamp(snapshot.fouling + crystalOutputKg * 0.004 + excessAnhydridePenalty * 0.04 + eventFactor.filterClog * 0.14 - c.filterPressure * 0.003, 0, 2.4);
  const filtrationFlux = pressureKpa / (45 * nextCakeResistance + 34 * nextFouling);
  const filterCapacityKg = clamp(filtrationFlux * 62 * Math.pow(c.scaleFactor, 0.2), 10, 110);
  const filterOutputKg = Math.min(crystalOutputKg, filterCapacityKg);
  const filterLoad = clamp((crystalOutputKg / Math.max(filterCapacityKg, 1)) * 88 + nextFouling * 10 + 19 + scaleLoad * 0.35, 0, 125);
  const cakeMoistureFraction = clamp(0.18 - c.filterPressure * 0.001 + nextFouling * 0.025 + filterLoad * 0.0008, 0.08, 0.28);
  const wetCakeFlowKg = filterOutputKg / Math.max(1 - cakeMoistureFraction, 0.65);

  const backPressure = filterLoad > 95 ? clamp((filterLoad - 95) / 25, 0, 1) : 0;
  eventFactor.backPressure = Math.max(eventFactor.backPressure, backPressure);

  const dryerInletMoisture = clamp(18 - c.coolingRate * 0.06 + filterLoad * 0.035 + ratioImbalance * 1.4, 5, 22);
  const inletAdjustedMoisture = snapshot.moisture + (dryerInletMoisture - snapshot.moisture) * 0.2;
  const dryerTargetTemp = clamp(c.dryerAirTemp + filterOutputKg * 0.08 + scaleLoad * 0.12, 40, 106);
  const nextDryerTempC = snapshot.dryerTempC + (dryerTargetTemp - snapshot.dryerTempC) * 0.24;
  const dryingRate = clamp(0.1 + (nextDryerTempC - 40) / 150, 0.06, 0.5);
  const nextMoisture = clamp(inletAdjustedMoisture * (1 - dryingRate), 0.8, 18);
  const drynessFactor = clamp(1 - nextMoisture / 28, 0.35, 0.97);
  const overheatingPenalty = nextDryerTempC > 82 ? clamp((nextDryerTempC - 82) / 42, 0, 0.16) : 0;
  const overDryingPenalty = nextMoisture < 3 ? clamp((3 - nextMoisture) / 8, 0, 0.12) : 0;
  const dryerQualityPenalty = clamp(overheatingPenalty + overDryingPenalty, 0, 0.24);
  const dryerLoad = clamp(wetCakeFlowKg * 0.82 + nextMoisture * 2.4 + dryerQualityPenalty * 52 + scaleLoad * 0.22, 0, 116);
  const finalProductKg = filterOutputKg * drynessFactor * BASE.productAssay * (1 - dryerQualityPenalty) * (1 - ratioImbalance * 0.04);

  const instantaneousYield = theoreticalAspirinKg > 0 ? clamp((finalProductKg / theoreticalAspirinKg) * 100, 0, 98) : 0;
  const loads = { reactor: reactorLoad, crystallizer: crystalLoad, filter: filterLoad, dryer: dryerLoad };

  if (eventFactor.backPressure > 0.2) {
    loads.reactor = clamp(loads.reactor + eventFactor.backPressure * 12, 0, 125);
    loads.crystallizer = clamp(loads.crystallizer + eventFactor.backPressure * 18, 0, 125);
  }

  const bottleneck = Object.entries(loads).sort((a, b) => b[1] - a[1])[0];
  const safe = Object.values(loads).every((load) => load >= 40 && load <= 70);

  return {
    reactorTempC,
    conversion: conversion * 100,
    crystalTempC: nextCrystalTempC,
    crystalEfficiency: crystalEfficiency * 100,
    pressureKpa,
    cakeResistance: nextCakeResistance,
    dryerTempC: nextDryerTempC,
    moisture: nextMoisture,
    flows: [reactionLiquorKg, slurryFlowKg, wetCakeFlowKg],
    loads,
    finalProductKg,
    theoreticalAspirinKg,
    instantaneousYield,
    bottleneck: bottleneck[1] >= 78 ? bottleneck[0] : "none",
    safe,
    scaleFactor: c.scaleFactor,
    heatTransferDeficit,
    supersaturationRatio,
    normalizedHeatBalance,
    dryerQualityPenalty: dryerQualityPenalty * 100,
    nextState: {
      reactorTempK: nextReactorTempK,
      crystalTempC: nextCrystalTempC,
      dryerTempC: nextDryerTempC,
      moisture: nextMoisture,
      cakeResistance: nextCakeResistance,
      fouling: nextFouling,
    },
  };
}

function getEventFactor() {
  const factor = { heat: 1, filterClog: 0, crystalDelay: 0, backPressure: 0 };
  if (!state.event) return factor;
  if (state.event.type === "heat") factor.heat = 1.42;
  if (state.event.type === "filter") factor.filterClog = 1;
  if (state.event.type === "crystal") factor.crystalDelay = 1;
  return factor;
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
  }

  if (state.event.type === "filter") {
    resolved = c.feedRate <= 58 && c.filterPressure >= 62 && c.filterPressure <= 86 && metrics.cakeResistance < 2.15 && metrics.loads.filter < 78;
    message = "여과 압력과 공급량 조정으로 필터 케이크 저항과 여과 부하가 안정화되었습니다.";
  }

  if (state.event.type === "crystal") {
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
  const metrics = calculateStep();
  applyProcessState(metrics.nextState);
  const controlsSnapshot = getControlValues();
  state.elapsed += 1;
  state.totalProduct += metrics.finalProductKg * 1000;
  state.totalTheoretical += metrics.theoreticalAspirinKg * 1000;
  state.yieldSum += metrics.instantaneousYield;
  state.tickCount += 1;
  recordControlSnapshot(controlsSnapshot);
  if (metrics.safe) state.safeTicks += 1;
  state.lastMetrics = metrics;
  if (evaluateEventResolution(metrics)) state.lastMetrics = calculateStep();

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
  const metrics = state.lastMetrics || calculateStep();
  setText(elements.elapsedTime, `${String(state.elapsed).padStart(2, "0")} h`);
  setText(elements.totalProduct, `${Math.round(state.totalProduct).toLocaleString("ko-KR")} g`);
  setText(elements.currentYield, percent(metrics.instantaneousYield, 1));
  setText(elements.safeRatio, percent((state.safeTicks / Math.max(state.tickCount, 1)) * 100));
  setText(elements.bottleneck, unitName(metrics.bottleneck));

  renderUnitReadouts(metrics);

  setUnitStatus("reactor", metrics.loads.reactor);
  setUnitStatus("crystallizer", metrics.loads.crystallizer);
  setUnitStatus("filter", metrics.loads.filter);
  setUnitStatus("dryer", metrics.loads.dryer);
  updateRunState();
  renderTargets(metrics);
  renderEventChecklist(metrics);
  renderAlarmLog();
}

function renderUnitReadouts(metrics) {
  setText(elements.reactorTemp, `${fmt(metrics.reactorTempC)} ℃`);
  setText(elements.reactorLoad, percent(metrics.loads.reactor));
  setText(elements.conversion, percent(metrics.conversion, 1));
  setText(elements.crystalTemp, `${fmt(metrics.crystalTempC)} ℃`);
  setText(elements.crystalLoad, percent(metrics.loads.crystallizer));
  setText(elements.crystalYield, percent(metrics.crystalEfficiency, 1));
  setText(elements.filterPressure, `${Math.round(metrics.pressureKpa)} kPa`);
  setText(elements.filterLoad, percent(metrics.loads.filter));
  setText(elements.cakeResistance, fmt(metrics.cakeResistance, 2));
  setText(elements.dryerTemp, `${fmt(metrics.dryerTempC)} ℃`);
  setText(elements.dryerLoad, percent(metrics.loads.dryer));
  setText(elements.moisture, percent(metrics.moisture, 1));
  setFlow(elements.flow1, "반응 혼합물", metrics.flows[0]);
  setFlow(elements.flow2, "결정 섞인 액체", metrics.flows[1]);
  setFlow(elements.flow3, "물기 있는 결정", metrics.flows[2]);
}

function setUnitStatus(unit, load) {
  const card = document.getElementById(`unit-${unit}`);
  const badge = document.querySelector(`[data-unit-status="${unit}"]`);
  const gaugeId = unit === "crystallizer" ? "crystalGauge" : `${unit}Gauge`;
  const gauge = document.getElementById(gaugeId);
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

function renderTargets(metrics) {
  elements.targetList.innerHTML = OPERATING_TARGETS.map((target) => {
    const ok = target.check(metrics);
    return `<li class="${ok ? "ok" : "warn"}"><span>${target.label} <small>${target.range}</small></span><strong>${target.value(metrics)}</strong></li>`;
  }).join("");
}

function getEventResolutionChecks(metrics) {
  if (!state.event) return [];
  const c = getControlValues();
  const checks = {
    heat: [
      { label: "원료 유입 <= 50 kg/h", ok: c.feedRate <= 50, value: `${Math.round(c.feedRate)} kg/h` },
      { label: "냉각수 유량 >= 72%", ok: c.coolingFlow >= 72, value: percent(c.coolingFlow) },
      { label: "촉매 투입량 <= 55%", ok: c.catalystLoading <= 55, value: percent(c.catalystLoading) },
      { label: "반응기 온도 < 86℃", ok: metrics.reactorTempC < 86, value: `${fmt(metrics.reactorTempC)}℃` },
      { label: "반응기 부하 < 78%", ok: metrics.loads.reactor < 78, value: percent(metrics.loads.reactor) },
    ],
    filter: [
      { label: "원료 유입 <= 58 kg/h", ok: c.feedRate <= 58, value: `${Math.round(c.feedRate)} kg/h` },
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
  return checks[state.event.type] || [];
}

function renderEventChecklist(metrics) {
  if (!state.event) {
    elements.eventChecklist.innerHTML = '<p class="checklist-empty">활성 이벤트가 없습니다.</p>';
    return;
  }
  const items = getEventResolutionChecks(metrics)
    .map((item) => `<li class="${item.ok ? "ok" : "warn"}"><span>${item.label}</span><strong>${item.value}</strong></li>`)
    .join("");
  elements.eventChecklist.innerHTML = `<p class="checklist-title">${state.event.label} 해결 조건</p><ul>${items}</ul>`;
}

function updateControlLabels() {
  setText(elements.feedRateValue, `${controls.feedRate.value} kg/h`);
  setText(elements.coolingFlowValue, `${controls.coolingFlow.value} %`);
  setText(elements.catalystLoadingValue, `${controls.catalystLoading.value} %`);
  setText(elements.reactantRatioValue, `${fmt(Number(controls.reactantRatio.value) / 100, 2)} eq`);
  setText(elements.coolingRateValue, `${controls.coolingRate.value} %`);
  setText(elements.filterPressureValue, `${controls.filterPressureControl.value} %`);
  setText(elements.dryerAirTempValue, `${controls.dryerAirTemp.value} ℃`);
}

function addLog(title, message, level = "warn") {
  state.logs.unshift({ time: state.elapsed, title, message, level });
  if (state.logs.length > 12) state.logs.pop();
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

function resetSimulation() {
  clearInterval(state.timer);
  Object.assign(state, createInitialState());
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
    state.lastMetrics = calculateStep();
    render();
  }, 900);
  render();
}

function showReport() {
  const c = getControlValues();
  const averageYield = state.tickCount ? state.yieldSum / state.tickCount : 0;
  const safetyScore = Math.round((state.safeTicks / Math.max(state.tickCount, 1)) * 100);
  const targetProgress = Math.round(clamp((state.totalProduct / 1000 / c.targetAmountKg) * 100, 0, 999));
  const productScore = clamp(targetProgress, 0, 100);
  const efficiencyScore = Math.round(clamp(averageYield * 0.52 + safetyScore * 0.34 + productScore * 0.14, 0, 100));
  const maxProductKg = Math.round(state.totalProduct / 1000);
  const metrics = state.lastMetrics || calculateStep();
  const cards = [
    ["최종 생산량", `${maxProductKg.toLocaleString("ko-KR")} kg`],
    ["목표 달성률", `${targetProgress} %`],
    ["평균 공정 수율", `${fmt(averageYield)} %`],
    ["최적화 효율", `${efficiencyScore} 점`],
  ];
  elements.reportGrid.innerHTML = cards.map((card) => `<div class="report-card"><span>${card[0]}</span><strong>${card[1]}</strong></div>`).join("");
  elements.reportSummary.textContent =
    efficiencyScore >= 82
      ? "반응열 제거, 결정화 병목, 여과 저항, 건조 품질 손실을 균형 있게 제어했습니다. 연속 공정 운전 조건이 우수합니다."
      : efficiencyScore >= 65
        ? "기본 생산은 가능하지만 일부 장치 부하가 높아지는 구간이 있습니다. 공급량과 냉각 조건의 추가 최적화가 필요합니다."
        : "반응기 또는 하류 공정 병목이 자주 발생했습니다. 생산량보다 안전 운전 범위를 먼저 확보해야 합니다.";
  elements.reportCauseList.innerHTML = buildCauseFeedback(c, metrics, averageYield, safetyScore, targetProgress)
    .map((item) => `<li>${item}</li>`)
    .join("");
  elements.conceptFeedback.innerHTML = buildConceptFeedback(c, metrics, averageYield)
    .map((item) => `<article><h4>${item.title}</h4><ul>${item.points.map((point) => `<li>${point}</li>`).join("")}</ul></article>`)
    .join("");
  elements.operationRecord.innerHTML = buildOperationRecord(c)
    .map((card) => `<div class="record-card"><span>${card[0]}</span><strong>${card[1]}</strong></div>`)
    .join("");
  elements.eventEvaluation.innerHTML = buildEventEvaluation()
    .map((card) => `<div class="record-card"><span>${card[0]}</span><strong>${card[1]}</strong></div>`)
    .join("");

  elements.studentRecordText.textContent = `아스피린 합성 반응을 ${c.reactorVolumeL.toLocaleString("ko-KR")} L급 연속 공정으로 스케일업하는 시뮬레이터를 설계하고, Arrhenius 반응속도식, 발열 열수지, 결정화 과포화, Darcy 여과 저항, 건조 속도식을 통합해 공정 변수를 제어함. 평균 수율 ${fmt(averageYield)}%, 최고 병목 장치 ${unitName(metrics.bottleneck)}, 안전 운전 비율 ${safetyScore}%를 근거로 반응기 냉각과 하류 병목 제어의 중요성을 분석함.`;

  const events = state.logs.length ? state.logs.slice().reverse() : [{ time: 0, title: "이벤트 없음", message: "운전 중 기록된 경고가 없습니다." }];
  elements.reportEvents.innerHTML = events.map((log) => `<li>${String(log.time).padStart(2, "0")} h · ${log.title}: ${log.message}</li>`).join("");
  elements.reportModal.classList.add("open");
  elements.reportModal.setAttribute("aria-hidden", "false");
}

function buildOperationRecord(c) {
  const avg = averageControlValues();
  return [
    ["평균 원료 유입", state.controlSamples ? `${fmt(avg.feedRate)} kg/h` : "기록 없음"],
    ["평균 냉각수 유량", state.controlSamples ? percent(avg.coolingFlow, 1) : "기록 없음"],
    ["평균 촉매 투입", state.controlSamples ? percent(avg.catalystLoading, 1) : "기록 없음"],
    ["최종 투입비", `${fmt(c.reactantRatio, 2)} eq`],
    ["평균 결정화 냉각", state.controlSamples ? percent(avg.coolingRate, 1) : "기록 없음"],
    ["평균 여과 압력", state.controlSamples ? percent(avg.filterPressure, 1) : "기록 없음"],
    ["평균 건조 열풍", state.controlSamples ? `${fmt(avg.dryerAirTemp)} ℃` : "기록 없음"],
    ["인터록 발생", `${state.interlockCount} 회`],
  ];
}

function buildEventEvaluation() {
  const total = state.eventRecords.length;
  const resolved = state.eventRecords.filter((event) => event.resolved).length;
  const unresolved = total - resolved;
  const durations = state.eventRecords.filter((event) => event.resolved && Number.isFinite(event.duration)).map((event) => event.duration);
  const averageDuration = durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : 0;
  const latestUnresolved = state.eventRecords.filter((event) => !event.resolved).map((event) => event.label).join(", ") || "없음";

  return [
    ["발생 이벤트", `${total} 건`],
    ["해결 이벤트", `${resolved} 건`],
    ["미해결 이벤트", `${unresolved} 건`],
    ["평균 해결 시간", durations.length ? `${fmt(averageDuration)} h` : "해결 기록 없음"],
    ["미해결 항목", latestUnresolved],
    ["평가", unresolved === 0 && total > 0 ? "외란 대응 완료" : total === 0 ? "외란 없음" : "추가 제어 필요"],
  ];
}

function buildCauseFeedback(c, metrics, averageYield, safetyScore, targetProgress) {
  const feedback = [];
  if (c.feedRate >= 72) {
    feedback.push(`원료 유입 속도 ${Math.round(c.feedRate)} kg/h는 처리량을 높였지만 반응기 체류시간을 줄이고 하류 장치 부하를 키웠습니다. 연속 공정에서는 생산량 증가가 곧바로 안정 운전으로 이어지지 않습니다.`);
  } else if (c.feedRate <= 38) {
    feedback.push(`원료 유입 속도 ${Math.round(c.feedRate)} kg/h는 장치 부하를 낮추는 데 유리했지만, 목표 달성률 ${targetProgress}%처럼 생산량 확보에는 불리할 수 있습니다.`);
  } else {
    feedback.push(`원료 유입 속도 ${Math.round(c.feedRate)} kg/h는 생산량과 체류시간 사이의 균형을 비교적 안정적으로 유지한 조건입니다.`);
  }

  if (c.catalystLoading > 70 || metrics.reactorTempC > 90) {
    feedback.push(`촉매 투입량 ${Math.round(c.catalystLoading)}%와 반응기 온도 ${fmt(metrics.reactorTempC)}℃ 조건은 반응속도 증가와 함께 반응열·부반응 위험을 키웠습니다.`);
  } else if (c.coolingFlow >= 65 && metrics.loads.reactor < 78) {
    feedback.push(`냉각수 유량 ${Math.round(c.coolingFlow)}% 조건에서 반응기 부하가 ${Math.round(metrics.loads.reactor)}%로 관리되어 발열 반응의 열수지가 안정적으로 유지되었습니다.`);
  }

  if (c.reactantRatio < 0.95 || c.reactantRatio > 1.2) {
    feedback.push(`아세트산무수물 투입비 ${fmt(c.reactantRatio, 2)} eq는 1:1 반응식에서 벗어나 제한 반응물 또는 잔류 물질 문제를 만들 수 있어 평균 수율 ${fmt(averageYield)}%에 영향을 줍니다.`);
  }

  if (metrics.loads.filter >= 80 || metrics.cakeResistance >= 2.2) {
    feedback.push(`여과기 부하 ${Math.round(metrics.loads.filter)}%, 케이크 저항 ${fmt(metrics.cakeResistance, 2)} 조건은 결정층 축적으로 여과 플럭스가 감소한 상태입니다. 이 경우 상류 공정에도 역압성 부담이 전달됩니다.`);
  }

  if (metrics.moisture > 7 || metrics.moisture < 3 || metrics.dryerTempC > 82) {
    const moistureState = metrics.moisture < 3 ? "과건조" : metrics.moisture > 7 ? "건조 부족" : "온도 과부하";
    feedback.push(`건조기 온도 ${fmt(metrics.dryerTempC)}℃, 잔류 수분 ${fmt(metrics.moisture)}% 조건은 ${moistureState} 위험을 보여줍니다. 최종 제품은 수분이 많아도 문제지만, 너무 낮아도 과건조로 결정 품질과 취급성이 떨어질 수 있습니다.`);
  }

  if (safetyScore < 70) {
    feedback.push(`안전 운전 비율 ${safetyScore}%는 여러 장치가 정상 부하 범위(40~70%)를 벗어난 시간이 길었다는 뜻입니다. 생산량보다 병목 장치의 부하 제어가 우선입니다.`);
  }

  return feedback.slice(0, 6);
}

function buildConceptFeedback(c, metrics, averageYield) {
  return [
    {
      title: "반응속도와 전환율",
      points: [
        `이번 운전의 최종 전환율은 <strong>${fmt(metrics.conversion)}%</strong>입니다. 전환율은 투입된 반응물 중 실제로 아스피린 생성 반응에 참여한 비율입니다.`,
        `촉매 투입량 <strong>${Math.round(c.catalystLoading)}%</strong>와 반응기 온도 <strong>${fmt(metrics.reactorTempC)}℃</strong>가 높아지면 Arrhenius 식에서 반응속도상수 k가 커져 반응은 빨라집니다.`,
        `하지만 반응이 빨라질수록 발열도 커지므로, 고온 상태가 오래 유지되면 부반응과 수율 손실이 생깁니다. 따라서 “빠른 반응”보다 “제어 가능한 반응속도”가 더 중요합니다.`,
      ],
    },
    {
      title: "열수지",
      points: [
        `아스피린 합성은 발열 반응으로 보았기 때문에 반응기에서는 <strong>생성되는 열(Q반응)</strong>과 <strong>냉각으로 제거되는 열(Q냉각)</strong>의 균형이 핵심입니다.`,
        `냉각수 유량은 <strong>${Math.round(c.coolingFlow)}%</strong>였고, 최종 반응기 온도는 <strong>${fmt(metrics.reactorTempC)}℃</strong>입니다. 냉각이 부족하면 온도가 올라가고, 온도가 올라가면 다시 반응속도가 빨라지는 악순환이 생길 수 있습니다.`,
        `이것이 대량생산에서 냉각 설계가 중요한 이유입니다. 실험실에서는 플라스크를 식히면 되지만, 큰 반응기에서는 내부 열을 밖으로 빼내는 속도가 제한됩니다.`,
      ],
    },
    {
      title: "물질수지와 수율",
      points: [
        `아세트산무수물 투입비는 <strong>${fmt(c.reactantRatio, 2)} eq</strong>입니다. eq는 살리실산 1 mol에 대해 아세트산무수물을 몇 mol 넣었는지 나타내는 값입니다.`,
        `반응식은 1:1 관계이므로 한쪽이 부족하면 그 물질이 제한 반응물이 됩니다. 제한 반응물이 정해지면 이론적으로 만들 수 있는 아스피린 최대량도 함께 정해집니다.`,
        `평균 공정 수율 <strong>${fmt(averageYield)}%</strong>는 반응기에서의 전환율뿐 아니라 결정화 손실, 여과 손실, 건조 중 품질 손실까지 합쳐진 결과입니다. 그래서 전환율이 높아도 최종 수율은 낮아질 수 있습니다.`,
      ],
    },
    {
      title: "결정화",
      points: [
        `결정화기 냉각 속도는 <strong>${Math.round(c.coolingRate)}%</strong>, 최종 결정화 효율은 <strong>${fmt(metrics.crystalEfficiency)}%</strong>입니다.`,
        `온도를 낮추면 아스피린의 용해도가 감소하여 용액 속에 녹아 있던 물질이 결정으로 나오기 쉬워집니다. 이 상태를 과포화라고 볼 수 있습니다.`,
        `다만 냉각을 무조건 세게 하는 것이 좋은 것은 아닙니다. 너무 빠른 냉각은 작은 결정이 많이 생기게 하여 여과가 어려워질 수 있고, 너무 약한 냉각은 결정 생성이 부족해 다음 단계 생산량이 줄어듭니다.`,
      ],
    },
    {
      title: "여과와 건조",
      points: [
        `여과 압력은 <strong>${Math.round(c.filterPressure)}%</strong>, 케이크 저항은 <strong>${fmt(metrics.cakeResistance, 2)}</strong>입니다. 여과 압력을 높이면 액체를 밀어내는 힘은 커지지만, 결정층이 쌓이면 흐름을 방해하는 저항도 커집니다.`,
        `Darcy 법칙 관점에서는 흐름이 압력차에 비례하고 저항에 반비례합니다. 즉, 압력을 올려도 케이크 저항이 너무 커지면 실제 처리량은 기대만큼 증가하지 않을 수 있습니다.`,
        `건조기 열풍 온도는 <strong>${Math.round(c.dryerAirTemp)}℃</strong>, 최종 잔류 수분은 <strong>${fmt(metrics.moisture)}%</strong>입니다. 온도를 높이면 수분 제거는 빨라지지만, 과열되거나 잔류 수분이 3% 미만으로 낮아지면 과건조로 결정 품질과 취급성이 떨어질 수 있습니다.`,
      ],
    },
  ];
}

function closeReport() {
  elements.reportModal.classList.remove("open");
  elements.reportModal.setAttribute("aria-hidden", "true");
}

function unitName(key) {
  return UNIT_NAMES[key] || UNIT_NAMES.none;
}

function handleControlInput(input) {
  state.lastMetrics = calculateStep();
  if (evaluateEventResolution(state.lastMetrics)) state.lastMetrics = calculateStep();
  if (state.running && input === controls.simSpeed) startSimulation();
  render();
}

function clearLog() {
  state.logs = [];
  renderAlarmLog();
}

function copyPortfolioSentence() {
  navigator.clipboard.writeText(elements.studentRecordText.textContent || "");
  addLog("리포트 문장 복사", "포트폴리오 기록 문장을 클립보드에 복사했습니다.", "success");
}

function switchTab(tab, activeButton) {
  document.querySelectorAll(".tab-btn").forEach((button) => button.classList.toggle("active", button === activeButton));
  Object.entries(tabs).forEach(([key, panel]) => panel.classList.toggle("active", key === tab));
}

function bindEvents() {
  Object.values(controls).forEach((input) => {
    input.addEventListener("input", () => handleControlInput(input));
  });

  buttons.start.addEventListener("click", startSimulation);
  buttons.pause.addEventListener("click", pauseSimulation);
  buttons.stop.addEventListener("click", finishSimulation);
  buttons.reset.addEventListener("click", resetSimulation);
  buttons.coolant.addEventListener("click", applyEmergencyCoolant);
  buttons.clearLog.addEventListener("click", clearLog);
  buttons.closeReport.addEventListener("click", closeReport);
  buttons.copyRecord.addEventListener("click", copyPortfolioSentence);

  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab, button));
  });
}

function initApp() {
  bindEvents();
  render();
}

initApp();
