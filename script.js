/**
 * script.js - Final Version
 * รองรับ: ลดต้นลดดอก, ดอกเบี้ยคงที่ (รายเดือน/รายปี), คำนวณตามวันที่จริง
 */

// 1. ฟังก์ชันพื้นฐานและการปัดเศษ
const round2 = (num) => Math.round(num * 100) / 100;

function calculatePMT(P, r, n) {
    if (r === 0) return P / n;
    return P * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

function formatDateTH(dateObj) {
    return dateObj.toLocaleDateString('th-TH', { year: '2-digit', month: 'short', day: 'numeric' });
}

/**
 * 2. ฟังก์ชันควบคุม UI (ซ่อน/แสดงช่องกรอกข้อมูล)
 */
function toggleInputs() {
    const interestType = document.getElementById('interestType').value;
    const paymentType = document.getElementById('paymentType').value;
    const calculateType = document.getElementById('calculateType').value;

    const flatRateOptionsGroup = document.getElementById('flatRateOptionsGroup');
    const dateSection = document.getElementById('dateSection');
    const equalOptions = document.getElementById('equalInstallmentOptions');
    const installmentGroup = document.getElementById('maxInstallmentsGroup');
    const userDefinedPaymentGroup = document.getElementById('userDefinedPaymentGroup');

    // จัดการส่วนดอกเบี้ย
    if (interestType === 'FLAT') {
        flatRateOptionsGroup.classList.remove('hidden');
        if (dateSection) dateSection.classList.add('hidden');
    } else {
        flatRateOptionsGroup.classList.add('hidden');
        if (dateSection) dateSection.classList.remove('hidden');
    }

    // จัดการส่วนรูปแบบการผ่อน
    if (paymentType === 'EQUAL_INSTALLMENT') {
        equalOptions.classList.remove('hidden');
        if (calculateType === 'USER_DEFINED') {
            userDefinedPaymentGroup.classList.remove('hidden');
            installmentGroup.classList.add('hidden');
        } else {
            userDefinedPaymentGroup.classList.add('hidden');
            installmentGroup.classList.remove('hidden');
        }
    } else {
        equalOptions.classList.add('hidden');
        installmentGroup.classList.remove('hidden');
        userDefinedPaymentGroup.classList.add('hidden');
    }
}

/**
 * 3. ฟังก์ชันหลักในการคำนวณ
 */
function calculateLoan() {
    // ดึงค่าจากหน้าจอ
    const principal = parseFloat(document.getElementById('principal').value);
    const rateInput = parseFloat(document.getElementById('rate').value);
    const maxInstallmentsInput = document.getElementById('maxInstallments').value;
    const interestType = document.getElementById('interestType').value;
    const flatRatePeriod = document.getElementById('flatRatePeriod').value;
    const paymentType = document.getElementById('paymentType').value;
    const calculateType = document.getElementById('calculateType').value;
    const userDefinedPayment = parseFloat(document.getElementById('userDefinedPayment').value);
    
    const startDateVal = document.getElementById('startDate').value;
    const statementDateVal = document.getElementById('statementDate').value;

    let maxInstallments = parseInt(maxInstallmentsInput);
    const resultsDiv = document.getElementById('results');

    // --- Validation ---
    if (isNaN(principal) || principal <= 0 || isNaN(rateInput) || rateInput < 0) {
        showError("กรุณากรอก ยอดเงินกู้ และ อัตราดอกเบี้ย ให้ถูกต้อง"); return;
    }
    
    let isDateMode = false;
    let currentStartDateStr = startDateVal;
    let currentEndDateStr = statementDateVal;

    if (interestType === 'REDUCING' && startDateVal && statementDateVal) {
        if (new Date(startDateVal) >= new Date(statementDateVal)) {
            showError("วันที่สรุปยอดบัญชี ต้องอยู่หลังจาก วันที่เริ่มต้นกู้"); return;
        }
        isDateMode = true;
    }

    // --- เริ่มการคำนวณตั้งต้น ---
    const rateDecimal = rateInput / 100;
    let balance = principal;
    let payments = [];
    let totalInterest = 0;
    let totalPayment = 0;
    let month = 0;
    let fixedMonthlyPayment = 0;
    let fixedMonthlyInterest = 0;

    if (interestType === 'FLAT') {
        // แบบคงที่: ดอกเบี้ยเท่ากันทุกงวด คิดจากเงินต้นก้อนแรก
        fixedMonthlyInterest = (flatRatePeriod === 'YEARLY') ? round2((principal * rateDecimal) / 12) : round2(principal * rateDecimal);
        
        if (paymentType === 'EQUAL_INSTALLMENT') {
            if (calculateType === 'SYSTEM_CALCULATE') {
                fixedMonthlyPayment = round2((principal + (fixedMonthlyInterest * maxInstallments)) / maxInstallments);
            } else {
                fixedMonthlyPayment = round2(userDefinedPayment);
                maxInstallments = 240; // Limit ไว้ที่ 20 ปีกัน Loop ค้าง
            }
        }
    } else {
        // แบบลดต้นลดดอก
        const monthlyRate = rateDecimal / 12;
        if (paymentType === 'EQUAL_INSTALLMENT') {
            if (calculateType === 'SYSTEM_CALCULATE') {
                fixedMonthlyPayment = round2(calculatePMT(principal, monthlyRate, maxInstallments));
            } else {
                fixedMonthlyPayment = round2(userDefinedPayment);
                maxInstallments = 600; // Limit 50 ปี
            }
        }
    }

    // --- Loop คำนวณตาราง ---
    const maxIterations = (paymentType === 'EQUAL_INSTALLMENT' && calculateType === 'SYSTEM_CALCULATE') ? maxInstallments : 1000;

    while (balance > 0.01 && month < maxIterations) {
        month++;
        let startBalance = balance;
        let interestPayment = 0;
        let dateInfoStr = '';

        // คำนวณดอกเบี้ย
        if (interestType === 'FLAT') {
            interestPayment = fixedMonthlyInterest;
        } else {
            if (isDateMode) {
                let d1 = new Date(currentStartDateStr);
                let d2 = new Date(currentEndDateStr);
                let diffDays = Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24));
                interestPayment = round2(balance * rateDecimal * (diffDays / 365));
                dateInfoStr = `<span class="date-info">(${formatDateTH(d1)} - ${formatDateTH(d2)}: ${diffDays} วัน)</span>`;
                
                // เลื่อนวันที่ไปเดือนถัดไป
                currentStartDateStr = currentEndDateStr;
                let nextD2 = new Date(d2);
                nextD2.setMonth(nextD2.getMonth() + 1);
                currentEndDateStr = nextD2.toISOString().split('T')[0];
            } else {
                interestPayment = round2(balance * (rateDecimal / 12));
            }
        }

        let principalPayment = 0;
        let totalMonthlyPayment = 0;

        if (paymentType === 'PERCENT_BALANCE') {
            principalPayment = round2(balance * 0.10);
            if (principalPayment >= balance || (month === maxInstallments)) principalPayment = balance;
            totalMonthlyPayment = round2(interestPayment + principalPayment);
        } else {
            totalMonthlyPayment = fixedMonthlyPayment;
            principalPayment = round2(totalMonthlyPayment - interestPayment);
            if (principalPayment <= 0) { principalPayment = 0; totalMonthlyPayment = interestPayment; } // จ่ายแต่ดอก
            if (principalPayment >= balance || month === maxIterations) {
                principalPayment = balance;
                totalMonthlyPayment = round2(interestPayment + principalPayment);
            }
        }

        balance = round2(balance - principalPayment);
        payments.push({
            month, startBalance, interest: interestPayment, dateInfoStr, principal: principalPayment, totalPayment: totalMonthlyPayment, endBalance: balance < 0.01 ? 0 : balance
        });

        totalInterest += interestPayment;
        totalPayment += totalMonthlyPayment;
        if (balance <= 0.01) break;

        // Check ถ้าหนี้ไม่ลดเลย
        if (month > 1 && startBalance <= balance && interestType === 'REDUCING' && paymentType === 'EQUAL_INSTALLMENT') {
            showError("ยอดผ่อนชำระน้อยเกินไป ไม่เพียงพอต่อดอกเบี้ย หนี้จะไม่หมด"); return;
        }
    }

    // --- แสดงผลตาราง ---
    renderResults(payments, totalInterest, totalPayment, month, balance, fixedMonthlyPayment, paymentType, calculateType, userDefinedPayment, isDateMode);
}

function renderResults(payments, totalInterest, totalPayment, month, balance, fixedMonthlyPayment, paymentType, calculateType, userDefinedPayment, isDateMode) {
    let html = `<div class="summary"><h3>สรุปผลการคำนวณ</h3>`;
    
    if (paymentType === 'EQUAL_INSTALLMENT') {
        let pmtShow = (calculateType === 'SYSTEM_CALCULATE') ? fixedMonthlyPayment : userDefinedPayment;
        html += `<p><strong>ยอดผ่อนชำระต่อเดือน:</strong> ${pmtShow.toLocaleString()} บาท</p>`;
    }
    
    html += `<p><strong>จำนวนงวดทั้งหมด:</strong> ${month} งวด</p>`;
    html += `<p><strong>ดอกเบี้ยรวม:</strong> ${round2(totalInterest).toLocaleString()} บาท</p>`;
    html += `<p><strong>รวมยอดจ่ายทั้งหมด:</strong> ${round2(totalPayment).toLocaleString()} บาท</p>`;
    if (balance > 0.01) html += `<p class="warning">เงินต้นคงเหลือ: ${balance.toLocaleString()} บาท</p>`;
    html += `</div>`;

    html += `<table><thead><tr><th>งวด</th><th>ยอดเริ่มต้น</th><th>ดอกเบี้ย${isDateMode ? ' (วัน)' : ''}</th><th>เงินต้น</th><th>รวมจ่าย</th><th>คงเหลือ</th></tr></thead><tbody>`;
    
    payments.forEach(p => {
        html += `<tr>
            <td style="text-align:center">${p.month}</td>
            <td>${p.startBalance.toLocaleString(undefined,{minimumFractionDigits:2})}</td>
            <td style="background:#f9f9f9">${p.interest.toLocaleString(undefined,{minimumFractionDigits:2})}${p.dateInfoStr}</td>
            <td>${p.principal.toLocaleString(undefined,{minimumFractionDigits:2})}</td>
            <td>${p.totalPayment.toLocaleString(undefined,{minimumFractionDigits:2})}</td>
            <td style="font-weight:bold">${p.endBalance.toLocaleString(undefined,{minimumFractionDigits:2})}</td>
        </tr>`;
    });
    html += `</tbody></table>`;
    document.getElementById('results').innerHTML = html;
}

function showError(msg) {
    document.getElementById('results').innerHTML = `<div class="warning">${msg}</div>`;
}

// ผูก Event และรันครั้งแรก
document.addEventListener('DOMContentLoaded', () => {
    toggleInputs();
});
