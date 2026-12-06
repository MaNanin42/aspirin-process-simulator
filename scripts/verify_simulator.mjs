import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const engine = require("../script.js");

function runScenario(controlsOverride, ticks = 60, eventAtTick = null) {
  let state = engine.createInitialState();
  const controls = { ...engine.DEFAULT_CONTROLS, ...controlsOverride };
  let totalProductG = 0;
  let interlockTriggered = false;
  let lastMetrics = null;

  for (let t = 0; t < ticks; t++) {
    const evt = eventAtTick && t >= eventAtTick.start && t < eventAtTick.end ? eventAtTick.event : null;
    const m = engine.calculateStep(state, controls, evt, false);
    state = { ...state, ...m.nextState };
    totalProductG += m.finalProductKg * 1000;
    lastMetrics = m;
    if (m.loads.reactor > 100 || m.reactorTempC >= 150) {
      interlockTriggered = true;
      break;
    }
  }
  const release = engine.evaluateQualityAndFormulation(totalProductG, lastMetrics);
  return { state, lastMetrics, release, interlockTriggered, totalProductG };
}

// Scenario A: Normal optimal operation -> USP/KP QC PASS & Drug Release Approved
const sA = runScenario({}, 60);
assert.equal(sA.interlockTriggered, false, "Normal run must not trigger interlock");
assert.equal(sA.lastMetrics.qcPassed, true, `Normal run must pass USP QC. Fail reasons: ${sA.release.failReasons.join(", ")}`);
assert.equal(sA.lastMetrics.mszwExceeded, false, "Normal run must stay inside MSZW");
assert.equal(sA.lastMetrics.safe, true, `Normal run loads should be safe (40~70%), got ${JSON.stringify(sA.lastMetrics.loads)}`);
assert.ok(sA.lastMetrics.freeSalicylicPct <= 0.10, `Free SA must be <= 0.10%, got ${sA.lastMetrics.freeSalicylicPct}`);
assert.ok(sA.lastMetrics.moisture <= 0.50, `LOD must be <= 0.50%, got ${sA.lastMetrics.moisture}`);
assert.ok(sA.release.tablets100 > 1000000, `Expected >1M 100mg tablets, got ${sA.release.tablets100}`);
console.log("[PASS] Scenario A (Normal End-to-End):", {
  apiKg: Math.round(sA.release.totalProductKg),
  freeSaPct: Number(sA.lastMetrics.freeSalicylicPct.toFixed(4)),
  lodPct: Number(sA.lastMetrics.moisture.toFixed(3)),
  assayPct: Number(sA.lastMetrics.assayPct.toFixed(2)),
  tablets100mg: sA.release.tablets100,
});

// Scenario B: Moist-heat high-temp drying -> Hydrolysis OOS -> Release Rejected
const sB = runScenario({ filterPressure: 25, dryerAirTemp: 94 }, 60);
assert.equal(sB.lastMetrics.qcPassed, false, "High-temp moist drying must fail QC");
assert.equal(sB.lastMetrics.qcChecks.freeSa, false, `Free SA should exceed 0.10%, got ${sB.lastMetrics.freeSalicylicPct}`);
assert.equal(sB.release.tablets100, 0, "Rejected batch must have 0 releasable tablets");
console.log("[PASS] Scenario B (Moist-Heat Hydrolysis OOS):", {
  freeSaPct: Number(sB.lastMetrics.freeSalicylicPct.toFixed(4)),
  failReasons: sB.release.failReasons,
  releasableTablets: sB.release.tablets100,
});

// Scenario C: Rapid cooling beyond MSZW -> Fines spike -> Filter resistance & Tableting warning
const sC = runScenario({ coolingRate: 95 }, 60);
assert.equal(sC.lastMetrics.mszwExceeded, true, "Rapid cooling 95% must exceed MSZW");
assert.ok(sC.lastMetrics.finesFraction > sA.lastMetrics.finesFraction + 0.15, "Fines fraction must spike");
assert.ok(sC.lastMetrics.cakeResistance > sA.lastMetrics.cakeResistance + 0.3, "Cake resistance must increase");
assert.notEqual(sC.lastMetrics.tabletFlowability, "양호", "Tableting flowability must degrade");
console.log("[PASS] Scenario C (MSZW Breach & Fines Cascade):", {
  mszwExceeded: sC.lastMetrics.mszwExceeded,
  finesFraction: Number(sC.lastMetrics.finesFraction.toFixed(3)),
  cakeResistance: Number(sC.lastMetrics.cakeResistance.toFixed(2)),
  tabletFlowability: sC.lastMetrics.tabletFlowability,
});

// Scenario D: Scale-up overheating -> Interlock triggered
const sD = runScenario({ reactorVolumeL: 30000, feedRate: 95, coolingFlow: 15, catalystLoading: 90 }, 60);
assert.equal(sD.interlockTriggered, true, "Extreme overheating must trigger reactor interlock");
console.log("[PASS] Scenario D (Scale-up Thermal Interlock):", {
  interlockTriggered: sD.interlockTriggered,
  reactorTempC: Number(sD.lastMetrics.reactorTempC.toFixed(1)),
  reactorLoad: Math.round(sD.lastMetrics.loads.reactor),
});

console.log("ALL 4 CHEMICAL ENGINEERING SCENARIOS PASSED!");

// Scenario E: Experiment Log Data Sheet (CSV with BOM & TSV) + Removal of Portfolio Sentence
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), "..");
const htmlContent = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
const jsContent = fs.readFileSync(path.join(rootDir, "script.js"), "utf8");
assert.equal(htmlContent.includes("studentRecordText"), false, "index.html must not contain studentRecordText");
assert.equal(htmlContent.includes("포트폴리오 / 세특"), false, "index.html must not contain portfolio sentence section");
assert.equal(jsContent.includes("studentRecordText"), false, "script.js must not contain studentRecordText");

const sampleRows = sA.state ? Array.from({ length: 60 }, (_, idx) => ({
  t: idx + 1,
  pidMode: "수동",
  feedRate: 55,
  coolingFlow: 62,
  catalystLoading: 45,
  reactantRatio: 1.08,
  coolingRate: 58,
  filterPressure: 54,
  dryerAirTemp: 68,
  reactorTempC: sA.lastMetrics.reactorTempC,
  conversion: sA.lastMetrics.conversion,
  crystalTempC: sA.lastMetrics.crystalTempC,
  mszwStatus: sA.lastMetrics.mszwExceeded ? "이탈" : "적정",
  finesPct: sA.lastMetrics.finesFraction * 100,
  cakeResistance: sA.lastMetrics.cakeResistance,
  dryerTempC: sA.lastMetrics.dryerTempC,
  lodPct: sA.lastMetrics.moisture,
  freeSaPct: sA.lastMetrics.freeSalicylicPct,
  sideImpurityPct: sA.lastMetrics.sideImpurityPct,
  assayPct: sA.lastMetrics.assayPct,
  yieldPct: sA.lastMetrics.instantaneousYield,
  eFactor: sA.lastMetrics.eFactor,
  hardnessKp: sA.release.formulation.hardnessKp,
  shelfLifeMonths: sA.release.formulation.shelfLifeMonths,
  unitCostKrw: 12.5,
  cumulativeApiKg: sA.release.totalProductKg,
  releasableTablets100: sA.release.tablets100,
  qcStatus: sA.lastMetrics.qcPassed ? "적합" : "부적합(OOS)",
  activeEvent: "없음",
})) : [];

const expectedCols = engine.DATA_SHEET_COLUMNS.length;
assert.equal(expectedCols, 29, "DATA_SHEET_COLUMNS must have 29 columns");
const csvOut = engine.buildExperimentDataSheet(sampleRows, ",");
assert.ok(csvOut.startsWith("\uFEFF"), "CSV output must start with UTF-8 BOM for Excel");
const csvLines = csvOut.slice(1).trim().split("\n");
assert.equal(csvLines.length, 61, "CSV must have header + 60 rows");
assert.equal(csvLines[0].split(",").length, expectedCols, `CSV header must have ${expectedCols} columns`);
assert.equal(csvLines[1].split(",").length, expectedCols, `CSV row must have ${expectedCols} columns`);
assert.equal(csvOut.includes("NaN") || csvOut.includes("undefined"), false, "CSV must not contain NaN or undefined");

const tsvOut = engine.buildExperimentDataSheet(sampleRows, "\t");
const tsvLines = tsvOut.trim().split("\n");
assert.equal(tsvLines.length, 61, "TSV must have header + 60 rows");
assert.equal(tsvLines[0].split("\t").length, expectedCols, `TSV header must have ${expectedCols} columns`);
console.log("[PASS] Scenario E (Experiment Log Data Sheet CSV/TSV & Portfolio Removal):", {
  columns: expectedCols,
  rows: sampleRows.length,
  csvBytes: Buffer.byteLength(csvOut, "utf8"),
});

// Scenario F: Reactor PID Auto-Control vs Manual Unattended under Heat Disturbance (12h~30h)
const heatDisturbance = {
  id: "heat",
  type: "heat",
  label: "반응기 열폭주 징후",
  desc: "발열 반응 급증",
};
function simulatePidComparison(usePid) {
  let st = engine.createInitialState();
  const baseCtrl = { ...engine.DEFAULT_CONTROLS, pidEnabled: usePid, pidSetpoint: 75, pidKp: 4.0, pidKi: 0.8, pidKd: 1.0 };
  let peakTempC = 0;
  let peakFlow = baseCtrl.coolingFlow;
  for (let t = 0; t < 45; t++) {
    const evt = t >= 12 && t < 30 ? heatDisturbance : null;
    const stepCtrl = { ...baseCtrl };
    if (usePid) {
      const pidRes = engine.computePidCooling(st.reactorTempK - 273.15, st.pidState, stepCtrl, engine.DEFAULT_CONTROLS.coolingFlow);
      stepCtrl.coolingFlow = pidRes.coolingFlow;
      if (pidRes.coolingFlow > peakFlow) peakFlow = pidRes.coolingFlow;
      st.pidState = pidRes.nextPidState;
    }
    const m = engine.calculateStep(st, stepCtrl, evt, false);
    st = { ...st, ...m.nextState, pidState: st.pidState };
    if (m.reactorTempC > peakTempC) peakTempC = m.reactorTempC;
  }
  return { peakTempC, peakFlow };
}
const manualHeat = simulatePidComparison(false);
const pidHeat = simulatePidComparison(true);
assert.ok(pidHeat.peakTempC < manualHeat.peakTempC, `PID peak temp (${pidHeat.peakTempC.toFixed(1)}℃) must be lower than manual (${manualHeat.peakTempC.toFixed(1)}℃)`);
assert.ok(pidHeat.peakFlow > 62, `PID must increase cooling flow under heat disturbance, got ${pidHeat.peakFlow.toFixed(1)}%`);
console.log("[PASS] Scenario F (PID Auto-Control vs Manual Heat Rejection):", {
  manualPeakC: Number(manualHeat.peakTempC.toFixed(2)),
  pidPeakC: Number(pidHeat.peakTempC.toFixed(2)),
  pidPeakCoolingPct: Number(pidHeat.peakFlow.toFixed(1)),
});

// Scenario G: Downstream Tableting & Arrhenius Accelerated Shelf-Life Stability
const stabAlu25 = engine.evaluateFormulationAndStability(sA.lastMetrics, { tabletForce: 14, packagingType: "alu_alu", storageTemp: 25 });
const stabPvc40 = engine.evaluateFormulationAndStability(sA.lastMetrics, { tabletForce: 14, packagingType: "pvc", storageTemp: 40 });
const stabWeakForce = engine.evaluateFormulationAndStability(sA.lastMetrics, { tabletForce: 6, packagingType: "alu_alu", storageTemp: 25 });
assert.ok(stabAlu25.shelfLifeMonths >= 24, `Alu-Alu 25℃ shelf life must be >= 24 months, got ${stabAlu25.shelfLifeMonths}`);
assert.ok(stabPvc40.shelfLifeMonths <= 10, `PVC 40℃ accelerated shelf life must be <= 10 months, got ${stabPvc40.shelfLifeMonths}`);
assert.equal(stabWeakForce.tabletSpecOk, false, "Minimum tabletForce=6 kN must fail tablet hardness spec (< 6 kp)");
assert.ok(stabWeakForce.adjustedFormYield < stabAlu25.adjustedFormYield, "Weak tablet force must penalize formulation yield");
console.log("[PASS] Scenario G (Tableting & Arrhenius Shelf-Life):", {
  alu25Months: stabAlu25.shelfLifeMonths,
  pvc40Months: stabPvc40.shelfLifeMonths,
  weakHardnessKp: stabWeakForce.hardnessKp,
  weakFormYield: stabWeakForce.adjustedFormYield,
});

// Scenario H: Techno-Economic Analysis (TEA) & Multi-Batch Comparison CSV
const teaOptimal = engine.evaluateTechnoEconomics(55 * 60, sA.lastMetrics, sA.release, engine.DEFAULT_CONTROLS, 60);
const teaZero = engine.evaluateTechnoEconomics(0, sA.lastMetrics, engine.evaluateQualityAndFormulation(0, sA.lastMetrics), engine.DEFAULT_CONTROLS, 0);
const teaOos = engine.evaluateTechnoEconomics(55 * 60, sB.lastMetrics, sB.release, { ...engine.DEFAULT_CONTROLS, filterPressure: 25, dryerAirTemp: 94 }, 60);
assert.ok(teaZero.unitCostKrw > 0 && teaZero.unitCostKrw < 18, `t=0h TEA preview unit cost must be in (0, 18), got ${teaZero.unitCostKrw}`);
assert.ok(teaZero.netProfitKrw > 0, `t=0h TEA preview net profit must be positive, got ${teaZero.netProfitKrw}`);
assert.ok(teaOptimal.netProfitKrw > 0, `Optimal batch must be profitable, got ${teaOptimal.netProfitKrw}`);
assert.ok(teaOptimal.unitCostKrw < 18, `Optimal unit cost must be < 18 KRW/tablet, got ${teaOptimal.unitCostKrw}`);
assert.ok(teaOos.netProfitKrw < 0, `OOS rejected batch must incur net loss, got ${teaOos.netProfitKrw}`);
assert.ok(teaOos.reworkCostKrw > 0, "OOS batch must include rework/disposal cost");

const compareCsv = engine.buildBatchComparisonCsv([
  {
    name: "Batch-1 (표준 최적 운전)",
    presetLabel: "표준 최적 운전",
    pidMode: "수동",
    elapsedH: 60,
    apiKg: sA.release.totalProductKg,
    avgYield: sA.lastMetrics.instantaneousYield,
    freeSaPct: sA.lastMetrics.freeSalicylicPct,
    lodPct: sA.lastMetrics.moisture,
    hardnessKp: stabAlu25.hardnessKp,
    shelfLifeMonths: stabAlu25.shelfLifeMonths,
    unitCostKrw: teaOptimal.unitCostKrw,
    netProfitMan: teaOptimal.netProfitKrw / 10000,
    qcStatus: "적합",
  },
]);
assert.ok(compareCsv.startsWith("\uFEFF"), "Batch comparison CSV must start with UTF-8 BOM");
assert.equal(compareCsv.trim().split("\n").length, 2, "Batch comparison CSV must have header + 1 run");
console.log("[PASS] Scenario H (TEA Economics & A/B Comparison CSV):", {
  optimalUnitCostKrw: Number(teaOptimal.unitCostKrw.toFixed(2)),
  optimalProfitMan: Math.round(teaOptimal.netProfitKrw / 10000),
  oosLossMan: Math.round(teaOos.netProfitKrw / 10000),
});

// Scenario I: Optimal Preset Full 60h Run WITH Scheduled Process Disturbances (must pass QC & stay profitable)
const eventScheduleI = {
  12: { type: "heat", label: "반응기 발열 증가" },
  28: { type: "filter", label: "여과기 막힘" },
  43: { type: "crystal", label: "결정화 지연" },
};
function runPresetWithSchedule(presetKey) {
  let st = engine.createInitialState();
  const baseCtrl = { ...engine.DEFAULT_CONTROLS, ...engine.PRESETS[presetKey] };
  let activeEvt = null;
  let totalG = 0;
  let totalFeed = 0;
  let interlock = false;
  let alwaysQcPassed = true;
  let anyMszw = false;
  let lastM = null;
  for (let t = 0; t < 60; t++) {
    if (!activeEvt && eventScheduleI[t]) activeEvt = eventScheduleI[t];
    const stepCtrl = { ...baseCtrl };
    if (stepCtrl.pidEnabled) {
      const pr = engine.computePidCooling(st.reactorTempK - 273.15, st.pidState, stepCtrl, engine.DEFAULT_CONTROLS.coolingFlow);
      stepCtrl.coolingFlow = pr.coolingFlow;
      st.pidState = pr.nextPidState;
    }
    const m = engine.calculateStep(st, stepCtrl, activeEvt, false);
    st = { ...st, ...m.nextState, pidState: st.pidState };
    totalG += m.finalProductKg * 1000;
    totalFeed += m.feedKgPerH;
    lastM = m;
    if (!m.qcPassed) alwaysQcPassed = false;
    if (m.mszwExceeded) anyMszw = true;
    if (m.loads.reactor > 100 || m.reactorTempC >= 150) {
      interlock = true;
      break;
    }
  }
  const rel = engine.evaluateQualityAndFormulation(totalG, lastM, baseCtrl);
  const tea = engine.evaluateTechnoEconomics(totalFeed, lastM, rel, baseCtrl, 60);
  return { interlock, alwaysQcPassed, anyMszw, lastM, rel, tea };
}

const presetOpt = runPresetWithSchedule("optimal");
assert.equal(engine.PRESETS.optimal.pidEnabled, true, "Optimal preset must enable PID by default");
assert.equal(presetOpt.interlock, false, "Optimal preset must never trigger interlock across 60h events");
assert.equal(presetOpt.alwaysQcPassed, true, `Optimal preset must pass QC across all 60h events (final fails: ${presetOpt.rel.failReasons.join(", ")})`);
assert.ok(presetOpt.rel.tablets100 > 10000000, `Optimal preset must ship >10M tablets, got ${presetOpt.rel.tablets100}`);
assert.ok(presetOpt.tea.netProfitKrw > 0, `Optimal preset must remain profitable, got ${presetOpt.tea.netProfitKrw}`);

const presetMszw = runPresetWithSchedule("mszw");
assert.equal(presetMszw.anyMszw, true, "MSZW preset must trigger MSZW breach");
assert.ok(presetMszw.lastM.reactorTempC < 100, `MSZW preset with PID must isolate MSZW breach without thermal runaway (${presetMszw.lastM.reactorTempC.toFixed(1)}℃)`);

const presetHydro = runPresetWithSchedule("hydrolysis");
assert.equal(presetHydro.lastM.qcChecks.freeSa, false, "Hydrolysis preset must fail Free SA QC check");

console.log("[PASS] Scenario I (Preset Phenomena Isolation & Optimal 60h Disturbance Survival):", {
  optimalTablets100mg: presetOpt.rel.tablets100,
  optimalProfitMan: Math.round(presetOpt.tea.netProfitKrw / 10000),
  mszwReactorTempC: Number(presetMszw.lastM.reactorTempC.toFixed(1)),
  hydroFreeSaPct: Number(presetHydro.lastM.freeSalicylicPct.toFixed(3)),
});

// Scenario J: 2022 Revised Curriculum 10 Inquiry Tasks Integrity & Preset Mapping
assert.equal(engine.INQUIRY_TASKS.length, 10, "INQUIRY_TASKS must contain 10 tasks");
const subjectCounts = engine.INQUIRY_TASKS.reduce((acc, t) => {
  acc[t.subject] = (acc[t.subject] || 0) + 1;
  if (t.preset) assert.ok(engine.PRESETS[t.preset], `Invalid preset reference ${t.preset} in ${t.id}`);
  assert.ok(t.curriculumCode && t.targetTab && t.actionLabel, `Missing metadata in ${t.id}`);
  return acc;
}, {});
assert.equal(subjectCounts["화학"], 3, "Expected 3 '화학' inquiry tasks");
assert.equal(subjectCounts["물질과 에너지"], 4, "Expected 4 '물질과 에너지' inquiry tasks");
assert.equal(subjectCounts["화학 반응의 세계"], 3, "Expected 3 '화학 반응의 세계' inquiry tasks");
console.log("[PASS] Scenario J (2022 Curriculum 10 Inquiry Tasks):", subjectCounts);
