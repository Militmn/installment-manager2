// ===== DATA STORE MODULE =====
// مسئول تمام عملیات مربوط به داده‌ها (خواندن، نوشتن، محاسبه).

import * as utils from './utils.js';

let data = {};

const defaultData = {
    customers: [],
    suppliers: [],
    sales: [],
    supplierPayments: [],
};

// --- Data Persistence ---

export function loadData() {
    const savedData = localStorage.getItem('installmentManagerData');
    let loadedData = savedData ? JSON.parse(savedData) : defaultData;
    
    // --- MIGRATION LOGIC ---
    if (loadedData.supplier && loadedData.supplier.payments) { // Migration from a very old structure
        if (!loadedData.suppliers) loadedData.suppliers = [];
        if (loadedData.suppliers.length === 0) {
            loadedData.suppliers.push({ id: 'sup_default_migrated', name: 'تامین‌کننده اصلی', totalCapital: loadedData.supplier.totalCapital || 0 });
        }
        const defaultSupplierId = loadedData.suppliers[0].id;
        
        if (!loadedData.supplierPayments) loadedData.supplierPayments = [];
        loadedData.supplier.payments.forEach(p => {
            loadedData.supplierPayments.push({
                id: p.id || ('sp' + Date.now() + Math.random()),
                supplierId: defaultSupplierId,
                amount: p.amount,
                date: p.date
            });
        });
        delete loadedData.supplier;
    }

    if (!loadedData.suppliers) loadedData.suppliers = [];
    if (!loadedData.supplierPayments) loadedData.supplierPayments = [];
    
    loadedData.suppliers.forEach(s => {
        if (typeof s.totalCapital === 'undefined') s.totalCapital = 0;
    });

    if(loadedData.sales) {
        loadedData.sales.forEach(sale => {
            if (sale.installments) {
                sale.installments.forEach(inst => {
                    if (typeof inst.paidToSupplier === 'undefined') inst.paidToSupplier = false;
                });
            }
        });
    } else {
        loadedData.sales = [];
    }


    data = loadedData;
}

export function saveData() {
    localStorage.setItem('installmentManagerData', JSON.stringify(data));
}

export function setData(newData) {
    data = newData;
    saveData();
}

export function getData() {
    return data;
}

// --- Getters ---
export function getCustomerById(id) { return data.customers.find(c => c.id === id); }
export function getSupplierById(id) { return data.suppliers.find(s => s.id === id); }
export function getSaleById(id) { return data.sales.find(s => s.id === id); }


// --- Customer Actions ---
export function addCustomer(name, phone) {
    const newCustomer = { id: 'c' + Date.now(), name, phone };
    data.customers.push(newCustomer);
    saveData();
    return newCustomer;
}

export function deleteCustomer(customerId) {
    data.customers = data.customers.filter(c => c.id !== customerId);
    saveData();
}

// --- Supplier Actions ---
export function addSupplier(name) {
    data.suppliers.push({ id: 'sup' + Date.now(), name: name, totalCapital: 0 });
    saveData();
}

export function deleteSupplier(supplierId) {
    data.suppliers = data.suppliers.filter(s => s.id !== supplierId);
    saveData();
}

export function editSupplier(supplierId, name, capital) {
    const supplier = getSupplierById(supplierId);
    if (supplier) {
        supplier.name = name;
        supplier.totalCapital = capital;
        saveData();
    }
}

// --- Sale and Payment Actions ---

export function calculateInstallmentPreview({ principal, months, startDate, customerId, supplierId }) {
    const interestRate = 0.05;
    const totalProfit = principal * interestRate * months;
    const totalAmount = principal + totalProfit;
    const installmentAmount = totalAmount / months;
    
    const roundedInstallmentAmount = utils.roundToNearestThousand(installmentAmount);
    const roundedTotalAmount = roundedInstallmentAmount * months;
    const roundedTotalProfit = roundedTotalAmount - principal;

    const preview = { 
        customerId, supplierId, principal, months, startDate, 
        totalAmount: roundedTotalAmount, 
        totalProfit: roundedTotalProfit, 
        installmentAmount: roundedInstallmentAmount, 
        installments: [] 
    };
    
    const parts = startDate.split('/');
    const purchasePersianDate = new persianDate([parseInt(parts[0]), parseInt(parts[1]), parseInt(parts[2])]);

    for (let i = 0; i < months; i++) {
        const duePersianDate = purchasePersianDate.clone().add('months', i + 1);
        const dueDate = duePersianDate.toDate();
        preview.installments.push({ 
            dueDate: dueDate.toISOString(), 
            amount: roundedInstallmentAmount, 
            status: 'معوق', 
            paidDate: null, 
            penalty: 0, 
            paidAmount: 0, 
            paidToSupplier: false 
        });
    }
    return preview;
}

export function saveSale(salePreview) {
    data.sales.push({ id: 's' + Date.now(), ...salePreview, status: 'فعال' });
    saveData();
}

export function processPayment({ saleId, installmentIndex, paidDateStr, paidAmount }) {
    const sale = getSaleById(saleId);
    const installment = sale.installments[installmentIndex];
    
    const paymentDateObj = utils.jalaliToGregorian(paidDateStr);
    const dueDate = new Date(installment.dueDate);
    const delayDays = paymentDateObj > dueDate ? utils.daysBetween(paymentDateObj, dueDate) : 0;
    
    installment.penalty = utils.calculatePenalty(installment.amount, delayDays);
    const totalDue = installment.amount + installment.penalty;
    
    installment.paidAmount = (installment.paidAmount || 0) + paidAmount;
    installment.paidDate = paidDateStr;

    if (installment.paidAmount >= totalDue) {
        installment.status = 'پرداخت شده';
    } else {
        installment.status = 'پرداخت ناقص';
    }

    if (sale.installments.every(inst => inst.status === 'پرداخت شده')) {
        sale.status = 'تسویه شده';
    } else {
        sale.status = 'فعال';
    }
    saveData();
}

export function revertPayment(saleId, installmentIndex) {
    const sale = getSaleById(saleId);
    const installment = sale.installments[installmentIndex];
    installment.status = 'معوق';
    installment.paidDate = null;
    installment.penalty = 0;
    installment.paidAmount = 0;
    if (sale.status === 'تسویه شده') {
        sale.status = 'فعال';
    }
    saveData();
}

export function processEarlyPayoff(saleId, payoffDate) {
    const sale = getSaleById(saleId);
    sale.status = 'تسویه شده';
    sale.installments.forEach(inst => {
        if (inst.status === 'معوق' || inst.status === 'پرداخت ناقص') {
            inst.status = 'پرداخت شده';
            inst.paidDate = payoffDate;
        }
    });
    saveData();
}

export function editSale(saleId, saleData) {
    const sale = getSaleById(saleId);
    if (!sale) return;

    const oldInstallments = [...sale.installments];
    
    const { principal, months, startDate, supplierId } = saleData;
    const interestRate = 0.05;

    sale.principal = principal;
    sale.months = months;
    sale.startDate = startDate;
    sale.supplierId = supplierId;
    
    const originalTotalProfit = principal * interestRate * months;
    const originalTotalAmount = principal + originalTotalProfit;
    const originalInstallmentAmount = originalTotalAmount / months;
    
    sale.installmentAmount = utils.roundToNearestThousand(originalInstallmentAmount);
    sale.totalAmount = sale.installmentAmount * months;
    sale.totalProfit = sale.totalAmount - principal;
    
    const newInstallments = [];
    const parts = startDate.split('/');
    const purchasePersianDate = new persianDate([parseInt(parts[0]), parseInt(parts[1]), parseInt(parts[2])]);

    for (let i = 0; i < months; i++) {
        const duePersianDate = purchasePersianDate.clone().add('months', i + 1);
        const dueDate = duePersianDate.toDate();
        
        const newInstallment = { 
            dueDate: dueDate.toISOString(), amount: sale.installmentAmount, status: 'معوق', 
            paidDate: null, penalty: 0, paidAmount: 0, paidToSupplier: false 
        };

        if (oldInstallments[i]) {
            Object.assign(newInstallment, oldInstallments[i]);
            newInstallment.dueDate = dueDate.toISOString();
            newInstallment.amount = sale.installmentAmount;
        }
        newInstallments.push(newInstallment);
    }
    sale.installments = newInstallments;
    saveData();
}


export function deleteSale(saleId) {
    data.sales = data.sales.filter(s => s.id !== saleId);
    saveData();
}

export function processPaidToSupplier({saleId, installmentIndex, paymentDate}) {
    const sale = getSaleById(saleId);
    const installment = sale.installments[installmentIndex];
    if (installment && paymentDate) {
        installment.paidToSupplier = true;
        
        const paymentId = `sp_inst_${sale.id}_${installmentIndex}`;
        data.supplierPayments = data.supplierPayments.filter(p => p.id !== paymentId);
        data.supplierPayments.push({
            id: paymentId,
            supplierId: sale.supplierId,
            amount: installment.amount,
            date: paymentDate,
            type: 'installment',
            ref: `${sale.id}-${installmentIndex}`
        });
        saveData();
    }
}

export function revertPaidToSupplier(saleId, installmentIndex) {
    const sale = getSaleById(saleId);
    const installment = sale.installments[installmentIndex];
    if (installment) {
        installment.paidToSupplier = false;
        const paymentIdToRemove = `sp_inst_${sale.id}_${installmentIndex}`;
        data.supplierPayments = data.supplierPayments.filter(p => p.id !== paymentIdToRemove);
        saveData();
    }
}

// --- Data Export/Import/Clean ---

export function exportData() {
    try {
        const dataStr = JSON.stringify(data, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const today = new persianDate().format('YYYY-MM-DD');
        a.download = `installments-backup-${today}.json`;
        a.href = url;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (error) {
        console.error("Error exporting data:", error);
        alert("خطا در هنگام ذخیره اطلاعات.");
    }
}

export function cleanData() {
    const initialSalesCount = data.sales.length;
    const initialSupplierPaymentsCount = data.supplierPayments.length;
    
    const customerIds = new Set(data.customers.map(c => c.id));
    const supplierIds = new Set(data.suppliers.map(s => s.id));

    data.sales = data.sales.filter(sale => customerIds.has(sale.customerId) && supplierIds.has(sale.supplierId));
    
    const saleIds = new Set(data.sales.map(s => s.id));
    
    data.supplierPayments = data.supplierPayments.filter(p => {
        if (!supplierIds.has(p.supplierId)) return false;
        if (p.type === 'installment' && p.ref) {
            const saleId = p.ref.split('-')[0];
            return saleIds.has(saleId);
        }
        return true;
    });

    const removedSalesCount = initialSalesCount - data.sales.length;
    const removedPaymentsCount = initialSupplierPaymentsCount - data.supplierPayments.length;

    saveData();
    return { removedSalesCount, removedPaymentsCount };
}


// --- Gemini API ---

async function generateGeminiResponse(prompt) {
    const apiKey = ""; // This will be handled by the execution environment
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
    
    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        if (!response.ok) throw new Error(`API call failed with status: ${response.status}`);
        const result = await response.json();
        const candidate = result.candidates?.[0];
        if (candidate && candidate.content?.parts?.[0]?.text) {
            return candidate.content.parts[0].text;
        } else {
            throw new Error("Invalid response structure from Gemini API.");
        }
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        return null;
    }
}

export async function generateGeminiSms(saleId, installmentIndex, isRegenerate = false) {
    const sale = getSaleById(saleId);
    const inst = sale.installments[installmentIndex];
    const customer = getCustomerById(sale.customerId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(inst.dueDate);
    dueDate.setHours(0, 0, 0, 0);

    let situation = '';
    if(inst.status === 'پرداخت شده' || (inst.status === 'پرداخت ناقص' && inst.paidAmount > 0)){
         situation = "تشکر بابت پرداخت";
    } else if (today > dueDate) {
        const delayDays = utils.daysBetween(today, dueDate);
        situation = `پیگیری دیرکرد ${delayDays} روزه`;
    } else {
         situation = "یادآوری قبل از سررسید";
    }

    const prompt = `You are an assistant for an installment sales store. Generate a very polite and professional SMS message in Persian. The message should be concise (max 2-3 short sentences). Details: Customer Name: ${customer.name}, Installment Number: ${installmentIndex + 1}, Due Date: ${utils.gregorianToJalaliString(dueDate)}, Installment Amount: ${utils.formatCurrency(inst.amount)}, Situation: ${situation}. Tone: Friendly but professional. Do not use informal language. Start with the customer's name. Do not include your store name. ${isRegenerate ? 'Provide a different variation of the previous message.' : ''} Generate only the SMS text.`;
    
    return await generateGeminiResponse(prompt);
}

// --- Dashboard & Modal Data Logic ---

export function getActiveCustomers() {
    const activeCustomerIds = new Set(data.sales.filter(s => s.status === 'فعال').map(s => s.customerId));
    const result = [];
    activeCustomerIds.forEach(id => {
        const customer = getCustomerById(id);
        if (customer) {
            result.push({
                type: 'customer', id: customer.id,
                title: customer.name, subtitle: customer.phone,
            });
        }
    });
    return result;
}

export function getOverdueCustomers() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdueCustomers = new Map();
    data.sales.forEach(sale => {
        let totalOverdueForCustomer = 0;
        let overdueCount = 0;
        const customer = getCustomerById(sale.customerId);
        if (!customer) return;

        sale.installments.forEach(inst => {
            const remaining = utils.getInstallmentRemaining(inst, today);
            if (remaining > 0 && new Date(inst.dueDate) < today) {
                totalOverdueForCustomer += remaining;
                overdueCount++;
            }
        });

        if (totalOverdueForCustomer > 0) {
            if (!overdueCustomers.has(customer.id)) {
                overdueCustomers.set(customer.id, { customer, count: 0, totalOverdueAmount: 0 });
            }
            const entry = overdueCustomers.get(customer.id);
            entry.count += overdueCount;
            entry.totalOverdueAmount += totalOverdueForCustomer;
        }
    });
    
    const result = [];
    overdueCustomers.forEach(item => {
        result.push({
            type: 'overdue', id: item.customer.id,
            title: item.customer.name, subtitle: item.customer.phone,
            amount: item.totalOverdueAmount, detail: `${item.count} قسط معوق`
        });
    });
    return result;
}

export function getDueToSupplierInfo() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let totalDueLiability = 0;
    data.sales.forEach(sale => {
        sale.installments.forEach(inst => {
            if (new Date(inst.dueDate) <= today) {
                totalDueLiability += inst.amount;
            }
        });
    });
    
    const totalPayments = data.supplierPayments.reduce((sum, p) => sum + p.amount, 0);
    const balance = totalDueLiability - totalPayments;
    
    if (balance >= 0) {
        const dueBySupplier = {};
        data.sales.forEach(sale => {
            sale.installments.forEach(inst => {
                if (new Date(inst.dueDate) <= today && !inst.paidToSupplier) {
                    const supplier = getSupplierById(sale.supplierId);
                    if (!supplier) return;
                    if (!dueBySupplier[sale.supplierId]) {
                        dueBySupplier[sale.supplierId] = { name: supplier.name, installments: [], total: 0 };
                    }
                    const customer = getCustomerById(sale.customerId);
                    if (customer) {
                        dueBySupplier[sale.supplierId].installments.push({
                            customerName: customer.name,
                            amount: inst.amount,
                            dueDate: inst.dueDate,
                        });
                        dueBySupplier[sale.supplierId].total += inst.amount;
                    }
                }
            });
        });
        return { type: 'debt', balance, details: dueBySupplier };
    } else {
        const sortedPayments = [...data.supplierPayments].sort((a, b) => utils.jalaliToGregorian(b.date) - utils.jalaliToGregorian(a.date));
        return { type: 'credit', balance: Math.abs(balance), totalPayments, totalDueLiability, details: sortedPayments.map(p => {
            const supplier = getSupplierById(p.supplierId);
            return {...p, supplierName: supplier ? supplier.name : 'نامشخص'}
        }) };
    }
}

export function getTotalReceipts() {
    let allReceipts = [];
    data.sales.forEach(sale => {
        const customer = getCustomerById(sale.customerId);
        if (!customer) return;
        sale.installments.forEach(inst => {
            if(inst.paidAmount > 0 && inst.paidDate) {
                allReceipts.push({
                    type: 'receipt', id: customer.id,
                    title: customer.name, date: utils.jalaliToGregorian(inst.paidDate),
                    amount: inst.paidAmount
                });
            }
        });
    });
    allReceipts.sort((a, b) => b.date - a.date);
    return allReceipts.map(r => ({...r, subtitle: utils.formatDate(r.date)}));
}

export function getTotalSupplierPayments() {
    const allPayments = [...data.supplierPayments].sort((a, b) => utils.jalaliToGregorian(b.date) - utils.jalaliToGregorian(a.date));
    return allPayments.map(p => {
        const supplier = getSupplierById(p.supplierId);
        return {
            type: 'supplierPayment', id: supplier ? supplier.id : 'unknown',
            title: supplier ? supplier.name : 'نامشخص', 
            subtitle: utils.formatDate(utils.jalaliToGregorian(p.date)),
            amount: p.amount
        }
    });
}

