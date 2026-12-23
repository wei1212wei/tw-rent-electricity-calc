import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRentElectricity,
  calculateRentTaxDeduction,
  buildLandlordElectricityLineMsg,
  formatTwd
} from './rent.js';

test('calculateRentElectricity accurately detects overcharge vs Taipower average rate cap', () => {
  const res = calculateRentElectricity({
    billTotalTwd: 4200,
    billTotalKwh: 1000,
    myRoomKwh: 300,
    landlordRatePerKwh: 6.0,
    periodsPerYear: 6
  });
  // avg = 4.20/kWh, fair = 1260, landlord = 1800, overcharge = 540/period, annual = 3240
  assert.equal(res.avgLegalCapRate, 4.2);
  assert.equal(res.fairRoomCost, 1260);
  assert.equal(res.landlordRoomCost, 1800);
  assert.equal(res.overchargePerPeriod, 540);
  assert.equal(res.annualOvercharge, 3240);
  assert.equal(res.isOvercharging, true);
  assert.equal(formatTwd(res.annualOvercharge), 'NT$ 3,240');
});

test('calculateRentElectricity shows zero overcharge when landlord charges at or below average rate', () => {
  const ok = calculateRentElectricity({
    billTotalTwd: 5000,
    billTotalKwh: 1000,
    myRoomKwh: 200,
    landlordRatePerKwh: 5.0
  });
  assert.equal(ok.isOvercharging, false);
  assert.equal(ok.overchargePerPeriod, 0);
});

test('calculateRentTaxDeduction subtracts subsidy, caps at 180k, and enforces 20% wealth exclusion', () => {
  const normal = calculateRentTaxDeduction({
    monthlyRent: 18000,
    monthsRented: 12,
    monthlySubsidy: 3000,
    marginalTaxPct: 12
  });
  // annual rent = 216,000; subsidy = 36,000; net = 180,000 -> cap 180,000 -> 12% saved = 21,600
  assert.equal(normal.annualRentPaid, 216000);
  assert.equal(normal.annualSubsidy, 36000);
  assert.equal(normal.deductibleAmount, 180000);
  assert.equal(normal.estimatedTaxSaved, 21600);
  assert.equal(normal.hitWealthExclusion, false);
  assert.equal(normal.legalMaxDeposit, 36000);

  const highTax = calculateRentTaxDeduction({
    monthlyRent: 20000,
    monthsRented: 12,
    monthlySubsidy: 0,
    marginalTaxPct: 20
  });
  assert.equal(highTax.hitWealthExclusion, true);
  assert.equal(highTax.deductibleAmount, 0);
  assert.equal(highTax.estimatedTaxSaved, 0);
});

test('buildLandlordElectricityLineMsg generates polite Taiwan LINE verification message', () => {
  const r = calculateRentElectricity({ billTotalTwd: 4200, billTotalKwh: 1000, myRoomKwh: 280, landlordRatePerKwh: 6 });
  const msg = buildLandlordElectricityLineMsg({ landlordTitle: '陳房東', periodLabel: '11-12月', roomKwh: 280, elecResult: r });
  assert.ok(msg.includes('陳房東您好'));
  assert.ok(msg.includes('4.20'));
  assert.ok(msg.includes('NT$ 1,176'));
});
