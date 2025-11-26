
        // Function to round to 2 decimal places for financial calculations
        const round2 = (num) => Math.round(num * 100) / 100;
        
        // ฟังก์ชันคำนวณยอดผ่อนชำระคงที่ (PMT formula)
        function calculatePMT(P, r, n) {
            if (r === 0) {
                return P / n;
            }
            // สูตร PMT = P [r(1+r)^n] / [(1+r)^n – 1]
            return P * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
        }

        // ฟังก์ชันควบคุมการซ่อน/แสดงช่องป้อนข้อมูลหลัก
        function toggleInputs() {
            const paymentType = document.getElementById('paymentType').value;
            const installmentGroup = document.getElementById('maxInstallmentsGroup');
            const equalOptions = document.getElementById('equalInstallmentOptions');

            if (paymentType === 'EQUAL_INSTALLMENT') {
                equalOptions.classList.remove('hidden');
                installmentGroup.classList.remove('hidden');
                // เรียกฟังก์ชันย่อยเพื่อกำหนดการแสดงผลของยอดผ่อนชำระคงที่
                toggleFixedPaymentInput(); 
            } else {
                equalOptions.classList.add('hidden');
                installmentGroup.classList.remove('hidden'); // จำนวนงวดใช้ได้ทั้งสองโหมด
            }
        }

        // ฟังก์ชันควบคุมการซ่อน/แสดงช่องป้อนยอดผ่อนชำระเอง
        function toggleFixedPaymentInput() {
            const calculateType = document.getElementById('calculateType').value;
            const userDefinedPaymentGroup = document.getElementById('userDefinedPaymentGroup');
            const installmentGroup = document.getElementById('maxInstallmentsGroup');

            if (calculateType === 'USER_DEFINED') {
                userDefinedPaymentGroup.classList.remove('hidden');
                installmentGroup.classList.add('hidden'); // ซ่อนจำนวนงวดเมื่อกำหนดเอง
            } else {
                userDefinedPaymentGroup.classList.add('hidden');
                installmentGroup.classList.remove('hidden'); // แสดงจำนวนงวดเมื่อให้ระบบคำนวณ
            }
        }

        // ฟังก์ชันหลักในการคำนวณสินเชื่อ
        function calculateLoan() {
            const principal = parseFloat(document.getElementById('principal').value);
            const annualRate = parseFloat(document.getElementById('rate').value);
            const maxInstallmentsInput = document.getElementById('maxInstallments').value;
            const paymentType = document.getElementById('paymentType').value;
            const calculateType = document.getElementById('calculateType').value;
            const userDefinedPayment = parseFloat(document.getElementById('userDefinedPayment').value);

            let maxInstallments = parseInt(maxInstallmentsInput);
            
            // --- การตรวจสอบข้อมูลนำเข้า ---
            if (isNaN(principal) || principal <= 0 || isNaN(annualRate) || annualRate < 0) {
                document.getElementById('results').innerHTML = '<p class="warning">กรุณากรอก ยอดเงินกู้ และ อัตราดอกเบี้ย ให้ถูกต้อง</p>';
                return;
            }

            if (paymentType === 'EQUAL_INSTALLMENT' && calculateType === 'SYSTEM_CALCULATE' && (isNaN(maxInstallments) || maxInstallments <= 0)) {
                document.getElementById('results').innerHTML = '<p class="warning">กรุณาระบุ จำนวนงวดที่ต้องการชำระ</p>';
                return;
            }
            if (paymentType === 'EQUAL_INSTALLMENT' && calculateType === 'USER_DEFINED' && (isNaN(userDefinedPayment) || userDefinedPayment <= 0)) {
                document.getElementById('results').innerHTML = '<p class="warning">กรุณาระบุ ยอดผ่อนชำระต่อเดือน</p>';
                return;
            }
            if (paymentType === 'PERCENT_BALANCE' && (isNaN(maxInstallments) || maxInstallments <= 0)) {
                 // ตั้งค่า Max Iteration เป็นค่า default สูงสุดเผื่อไว้ ถ้าผู้ใช้ไม่ระบุในโหมด 10%
                 maxInstallments = parseInt(maxInstallmentsInput) > 0 ? parseInt(maxInstallmentsInput) : 1000;
            }

            // --- การตั้งค่าเริ่มต้น ---
            const monthlyRate = annualRate / 100 / 12; 
            const paymentPercent = 0.10; 
            
            let balance = principal;
            let payments = [];
            let totalInterest = 0;
            let totalPayment = 0;
            let month = 0;
            let fixedMonthlyPayment = 0;

            if (paymentType === 'EQUAL_INSTALLMENT') {
                if (calculateType === 'SYSTEM_CALCULATE') {
                    // ให้ระบบคำนวณ: ใช้ PMT
                    fixedMonthlyPayment = round2(calculatePMT(principal, monthlyRate, maxInstallments));
                } else {
                    // กำหนดเอง: ใช้ยอดที่ผู้ใช้ป้อน
                    fixedMonthlyPayment = round2(userDefinedPayment);
                    maxInstallments = 1000; // ตั้งค่าสูงสุดเพื่อวนลูปจนกว่าจะหมดหนี้
                }
            }
            
            // --- Loop การคำนวณ ---
            // ตั้งค่า maxIterations ให้สูงพอในโหมดที่ต้องรอให้หนี้หมด (User Defined Payment หรือ 10% Balance)
            const maxIterations = (paymentType === 'EQUAL_INSTALLMENT' && calculateType === 'SYSTEM_CALCULATE') ? maxInstallments : 1000;
            
            while (balance > 0.01 && month < maxIterations) { 
                month++;
                
                let startBalance = balance;
                let interestPayment = round2(balance * monthlyRate);
                let principalPayment = 0;
                let totalMonthlyPayment = 0;

                if (paymentType === 'PERCENT_BALANCE') {
                    // เงื่อนไข A: 10% จากยอดคงเหลือ
                    principalPayment = round2(balance * paymentPercent);
                    
                    // --- เงื่อนไขที่ 2: ปรับงวดสุดท้ายให้เป็น 0.00 ---
                    // 1. ถ้า 10% ของยอดคงเหลือมันมากกว่ายอดคงเหลือจริง (หนี้จะหมด)
                    // 2. ถ้าถึงงวดสุดท้ายที่ผู้ใช้กำหนด (และหนี้จะหมดด้วยการจ่ายยอดคงเหลือ)
                    if (principalPayment >= balance || (month === maxInstallments && principalPayment < balance)) {
                        principalPayment = balance; // จ่ายเงินต้นคงเหลือทั้งหมด
                    }
                    
                    totalMonthlyPayment = round2(interestPayment + principalPayment);

                    // ถ้าถึงงวดที่กำหนดแล้ว แต่หนี้ยังไม่หมดจากการจ่าย 10% 
                    if (month === maxInstallments && balance > 0.01 && principalPayment < balance) {
                         // ในโหมด 10% เราหยุดคำนวณที่งวดนี้ แต่ไม่จ่ายเงินต้นเกิน 10% (ยกเว้นงวดสุดท้ายที่หนี้หมด)
                    }


                } else if (paymentType === 'EQUAL_INSTALLMENT') {
                    // เงื่อนไข B: ยอดผ่อนคงที่
                    totalMonthlyPayment = fixedMonthlyPayment;
                    principalPayment = round2(totalMonthlyPayment - interestPayment);
                    
                    if (principalPayment <= 0 && balance > 0) {
                        // ดอกเบี้ยสูงกว่ายอดผ่อนชำระ หรือดอกเบี้ยกินยอดผ่อนทั้งหมด
                        principalPayment = 0;
                        balance = startBalance; // ยอดคงเหลือไม่ลด (หรือเพิ่ม)
                    }

                    // --- เงื่อนไขที่ 2: ปรับงวดสุดท้ายให้เป็น 0.00 ---
                    if (principalPayment >= balance || month === maxIterations) {
                        principalPayment = balance;
                        totalMonthlyPayment = round2(interestPayment + principalPayment);
                    }
                }
                
                // 5. ปรับยอดคงเหลือใหม่
                balance = round2(balance - principalPayment);
                
                // 6. บันทึกผลลัพธ์
                payments.push({
                    month: month,
                    startBalance: startBalance,
                    interest: interestPayment,
                    principal: principalPayment,
                    totalPayment: totalMonthlyPayment,
                    endBalance: balance < 0.01 ? 0.00 : balance
                });

                totalInterest += interestPayment;
                totalPayment += totalMonthlyPayment;
                
                if (balance <= 0.01) {
                    break;
                }
                
                // กรณีที่ยอดผ่อนคงที่ที่ผู้ใช้กำหนดไม่พอจ่ายดอกเบี้ย
                if (paymentType === 'EQUAL_INSTALLMENT' && calculateType === 'USER_DEFINED' && principalPayment <= 0 && balance === startBalance) {
                     document.getElementById('results').innerHTML = '<p class="warning">**ยอดผ่อนชำระต่อเดือนไม่เพียงพอสำหรับจ่ายดอกเบี้ย!** กรุณาเพิ่มยอดผ่อน</p>';
                     return;
                }
            }

            // ***************** สร้างตารางผลลัพธ์ *****************
            let html = '<div class="summary">' +
                       '<h3>สรุปผลการคำนวณ</h3>';

            if (paymentType === 'EQUAL_INSTALLMENT') {
                const calculatedPayment = (calculateType === 'SYSTEM_CALCULATE') ? fixedMonthlyPayment : 'กำหนดเอง';
                 html += '<p><strong>ยอดผ่อนชำระต่อเดือน:</strong> ' + (typeof calculatedPayment === 'number' ? calculatedPayment.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' บาท' : 'กำหนดเอง (' + userDefinedPayment.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' บาท)') + '</p>';
            }
            
            if (balance > 0.01) {
                 html += `<p class="warning">**การชำระสิ้นสุดที่งวดที่ ${month} เนื่องจากครบจำนวนงวดสูงสุด (${maxInstallments}) หรือถึงจำนวนวนซ้ำสูงสุด</p>` +
                         '<p><strong>ยอดเงินต้นคงเหลือสุดท้าย:</strong> ' + balance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' บาท</p>';
            } else {
                html += '<p><strong>จำนวนงวดที่ใช้ในการชำระ:</strong> ' + month + ' งวด</p>';
            }
            
            html += '<p><strong>ดอกเบี้ยรวมที่ต้องจ่าย:</strong> ' + round2(totalInterest).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' บาท</p>' +
                    '<p><strong>ยอดชำระรวมทั้งหมด:</strong> ' + round2(totalPayment).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' บาท</p>' +
                    '</div>';

            html += '<h3>ตารางรายละเอียดการชำระคืน</h3>';
            html += '<table>' +
                    '<thead><tr>' +
                    '<th>งวดที่</th>' +
                    '<th>ยอดคงเหลือเริ่มต้น</th>' +
                    '<th>ดอกเบี้ย</th>' +
                    '<th>เงินต้นที่ชำระ</th>' +
                    '<th>ยอดชำระรวม</th>' +
                    '<th>ยอดคงเหลือสิ้นงวด</th>' +
                    '</tr></thead>' +
                    '<tbody>';

            payments.forEach(p => {
                html += '<tr>' +
                        '<td>' + p.month + '</td>' +
                        '<td>' + p.startBalance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '</td>' +
                        '<td>' + p.interest.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '</td>' +
                        '<td>' + p.principal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '</td>' +
                        '<td>' + p.totalPayment.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '</td>' +
                        '<td style="font-weight: ' + (p.endBalance === 0 ? 'bold' : 'normal') + '">' + p.endBalance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '</td>' +
                        '</tr>';
            });

            html += '</tbody></table>';

            document.getElementById('results').innerHTML = html;
        }

        // เรียกใช้เมื่อโหลดหน้าเว็บ
        toggleInputs(); 
    