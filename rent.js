// 2027 台灣租屋電費新制分攤檢核＆18 萬租金特別扣除額省稅計算核心
// 法規依據參考：
// 1. 內政部住宅租賃定型化契約電費新制（2024/7/15 起施行）：按度計費每度不得超過電費單當期每度平均電價；未按度計費總收不得超過帳單總額。
// 2. 所得稅法第 17 條房屋租金支出特別扣除額：每申報戶每年上限 NT$180,000（須先減除政府租金補貼），適用排富條款（綜所稅稅率 >= 20% 不適用）。
// 3. 租賃條例第 7 條：押金最高不得超過 2 個月租金。

function nonNeg(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function formatTwd(amount, decimals = 0) {
  return `NT$ ${Number(nonNeg(amount)).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

/**
 * 檢核房東每度電費是否超過台電當期每度平均電價，並計算合理分攤金額與超收差額
 */
export function calculateRentElectricity({
  billTotalTwd = 4200,
  billTotalKwh = 1000,
  myRoomKwh = 280,
  landlordRatePerKwh = 6.0,
  periodsPerYear = 6
} = {}) {
  const totalTwd = nonNeg(billTotalTwd);
  const totalKwh = nonNeg(billTotalKwh);
  const roomKwh = nonNeg(myRoomKwh);
  const chargedRate = nonNeg(landlordRatePerKwh);
  const periods = Math.max(Math.round(nonNeg(periodsPerYear, 6)), 1);

  const avgLegalCapRate = totalKwh > 0 ? totalTwd / totalKwh : 0;
  const fairRoomCost = roomKwh * avgLegalCapRate;
  const landlordRoomCost = roomKwh * chargedRate;
  const overchargePerPeriod = Math.max(landlordRoomCost - fairRoomCost, 0);
  const annualOvercharge = overchargePerPeriod * periods;
  const isOvercharging = totalKwh > 0 && chargedRate > avgLegalCapRate + 0.005;

  return {
    avgLegalCapRate: round2(avgLegalCapRate),
    fairRoomCost: Math.round(fairRoomCost),
    landlordRoomCost: Math.round(landlordRoomCost),
    overchargePerPeriod: Math.round(overchargePerPeriod),
    annualOvercharge: Math.round(annualOvercharge),
    isOvercharging
  };
}

/**
 * 計算台灣房屋租金支出特別扣除額（每年最高 18 萬，先減租金補貼，稅率 >= 20% 觸發排富條款）
 */
export function calculateRentTaxDeduction({
  monthlyRent = 15000,
  monthsRented = 12,
  monthlySubsidy = 0,
  marginalTaxPct = 12
} = {}) {
  const rentMo = nonNeg(monthlyRent);
  const months = Math.min(Math.max(Math.round(nonNeg(monthsRented, 12)), 0), 12);
  const subsidyMo = nonNeg(monthlySubsidy);
  const taxRate = nonNeg(marginalTaxPct);

  const annualRentPaid = rentMo * months;
  const annualSubsidy = subsidyMo * months;
  const netRentAfterSubsidy = Math.max(annualRentPaid - annualSubsidy, 0);
  const hitWealthExclusion = taxRate >= 20;

  const deductibleAmount = hitWealthExclusion ? 0 : Math.min(netRentAfterSubsidy, 180000);
  const estimatedTaxSaved = Math.round(deductibleAmount * (taxRate / 100));
  const legalMaxDeposit = Math.round(rentMo * 2);

  return {
    annualRentPaid: Math.round(annualRentPaid),
    annualSubsidy: Math.round(annualSubsidy),
    netRentAfterSubsidy: Math.round(netRentAfterSubsidy),
    hitWealthExclusion,
    deductibleAmount: Math.round(deductibleAmount),
    estimatedTaxSaved,
    legalMaxDeposit
  };
}

export function buildLandlordElectricityLineMsg({
  landlordTitle = '房東',
  periodLabel = '本期',
  roomKwh = 280,
  elecResult
} = {}) {
  const r = elecResult || calculateRentElectricity();
  return [
    `${landlordTitle}您好，剛看到${periodLabel}電費通知（我這邊分錶用電 ${roomKwh} 度）。`,
    `想先跟您核對一下本期台電帳單的總金額與總度數——依目前住宅租賃電費新制，每度計費上限為台電當期平均每度電價（以本期試算約每度 ${r.avgLegalCapRate.toFixed(2)} 元，${roomKwh} 度分攤金額約 ${formatTwd(r.fairRoomCost)}）。`,
    '方便的話能否拍一下本期台電電費單明細（或於台電查詢專區核對），讓我確認沒問題後馬上匯款給您？謝謝房東！'
  ].join('\n');
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
