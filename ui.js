// ===== UI MODULE =====
// مسئول تمام عملیات مربوط به رابط کاربری (رندر کردن، نمایش مودال‌ها).

import * as utils from './utils.js';
import * as store from './store.js';

const SELECTORS = {
    // Views
    mainViews: 'main > div[id$="-view"]',
    // Tables
    customersTableBody: '#customers-table-body',
    suppliersTableBody: '#suppliers-table-body',
    supplierCustomersTableBody: '#supplier-customers-table-body',
    // Forms
    saleCustomerSelect: '#sale-customer',
    saleSupplierSelect: '#sale-supplier',
    newCustomerFields: '#new-customer-fields',
    // Sale Preview
    salePreview: '#sale-preview',
    previewTotalAmount: '#preview-total-amount',
    previewInstallmentAmount: '#preview-installment-amount',
    previewTotalProfit: '#preview-total-profit',
    previewMonths: '#preview-months',
    previewTableContainer: '#preview-table-container',
    // Modals
    allModals: '.modal',
    modalCustomerName: '#modal-customer-name',
    modalCustomerDetails: '#modal-customer-details',
    paymentSaleId: '#payment-sale-id',
    paymentInstallmentIndex: '#payment-installment-index',
    paymentModalInfo: '#payment-modal-info',
    paymentDate: '#payment-date',
    paymentAmount: '#payment-amount',
};

// --- General UI ---

export function renderView(view) {
    document.querySelectorAll(SELECTORS.mainViews).forEach(div => div.classList.add('hidden'));
    const viewEl = document.getElementById(`${view}-view`);
    if (viewEl) viewEl.classList.remove('hidden');

    document.querySelectorAll('.sidebar-icon').forEach(icon => {
        icon.classList.remove('bg-indigo-100', 'text-indigo-600');
        icon.classList.add('text-slate-500', 'hover:bg-indigo-50');
    });
    const activeIcon = document.querySelector(`.sidebar-icon[data-view='${view}']`);
    if (activeIcon) {
        activeIcon.classList.add('bg-indigo-100', 'text-indigo-600');
        activeIcon.classList.remove('text-slate-500', 'hover:bg-indigo-50');
    }
}

export function initDatepickers() {
    const today = new persianDate().format('YYYY/MM/DD');
    $(".persian-datepicker").pDatepicker({
        format: 'YYYY/MM/DD',
        autoClose: true,
        initialValue: false,
        observer: true,
        calendar: { persian: { locale: 'fa' } }
    });
    $('#sale-start-date').val(today);
}

// --- Modals ---
export function showModal(modalId) { document.getElementById(modalId).style.display = 'flex'; }
export function hideModal(modalId) { document.getElementById(modalId).style.display = 'none'; }
export function hideAllModals() {
    document.querySelectorAll(SELECTORS.allModals).forEach(modal => modal.style.display = 'none');
}
export function showConfirmModal(message, onConfirm) {
    document.getElementById('confirm-modal-message').textContent = message;
    window.setOnConfirm(onConfirm);
    showModal('confirm-modal');
}

// --- Dashboard Rendering ---
export function renderDashboard(allData) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    const activeCustomerIds = new Set(allData.sales.filter(s => s.status === 'فعال').map(s => s.customerId));
    document.getElementById('db-active-customers').textContent = activeCustomerIds.size;

    let totalOverdueUnpaid = 0;
    let totalReceipts = 0;
    let dueNextWeekList = [];
    let penaltyWarningList = new Map();

    allData.sales.forEach(sale => {
        const customer = allData.customers.find(c => c.id === sale.customerId);
        if(!customer) return;

        sale.installments.forEach(inst => {
            const dueDate = new Date(inst.dueDate);
            dueDate.setHours(0, 0, 0, 0);
            
            const remaining = utils.getInstallmentRemaining(inst, today);
            if(remaining > 0 && dueDate < today) {
                totalOverdueUnpaid += remaining;
            }
            
            totalReceipts += inst.paidAmount || 0;

            if (inst.status === 'معوق' && dueDate > today && dueDate <= nextWeek) {
                dueNextWeekList.push({ customerId: customer.id, name: customer.name, amount: inst.amount, dueDate: dueDate });
            }

            if (inst.status === 'معوق' && dueDate < today) {
                const delayDays = utils.daysBetween(today, dueDate);
                if (delayDays >= 30 && delayDays <= 37) {
                    if (!penaltyWarningList.has(customer.id)) {
                        penaltyWarningList.set(customer.id, { customerId: customer.id, name: customer.name, count: 0 });
                    }
                    penaltyWarningList.get(customer.id).count++;
                }
            }
        });
    });
    
    const supplierInfo = store.getDueToSupplierInfo();
    const supplierDebtCard = document.getElementById('db-supplier-debt-card');
    const supplierDebtEl = document.getElementById('db-supplier-debt');
    const supplierDebtLabelEl = supplierDebtCard.querySelector('div > p:first-child');
    if(supplierInfo.type === 'debt') {
        supplierDebtLabelEl.textContent = 'بدهی سررسید شده به تامین‌کنندگان';
        supplierDebtEl.textContent = utils.formatCurrency(supplierInfo.balance);
        supplierDebtEl.classList.remove('text-green-600');
        supplierDebtEl.classList.add('text-slate-800');
    } else {
        supplierDebtLabelEl.textContent = 'بستانکاری از تامین‌کنندگان';
        supplierDebtEl.textContent = utils.formatCurrency(supplierInfo.balance);
        supplierDebtEl.classList.remove('text-slate-800');
        supplierDebtEl.classList.add('text-green-600');
    }
    
    document.getElementById('db-total-unpaid-amount').textContent = utils.formatCurrency(totalOverdueUnpaid);
    document.getElementById('db-total-receipts').textContent = utils.formatCurrency(totalReceipts);
    document.getElementById('db-total-supplier-payments').textContent = utils.formatCurrency(allData.supplierPayments.reduce((sum, p) => sum + p.amount, 0));

    const dueNextWeekContainer = document.getElementById('db-due-next-week-list');
    dueNextWeekContainer.innerHTML = dueNextWeekList.length === 0 ? `<p class="text-center text-slate-500 py-4">قسطی در ۷ روز آینده سررسید نمی‌شود.</p>` : 
    dueNextWeekList.map(item => `
        <div onclick="window.app.showCustomerDetails('${item.customerId}')" class="flex items-center justify-between p-2 bg-slate-50 rounded-lg cursor-pointer hover:bg-indigo-50">
            <div><p class="font-semibold text-sm text-slate-800">${item.name}</p><p class="text-xs text-slate-500">${utils.formatCurrency(item.amount)}</p></div>
            <span class="text-xs font-bold text-blue-600">${utils.formatDate(item.dueDate)}</span>
        </div>`).join('');
    
    let penaltyHtml = '';
    penaltyWarningList.forEach(item => {
        penaltyHtml += `
            <div onclick="window.app.showCustomerDetails('${item.customerId}')" class="flex items-center justify-between p-2 bg-orange-50 rounded-lg cursor-pointer hover:bg-orange-100">
                <p class="font-semibold text-sm text-orange-800">${item.name}</p>
                <span class="text-xs font-bold text-orange-600">${item.count} قسط</span>
            </div>`;
    });
    document.getElementById('db-penalty-warning-list').innerHTML = penaltyHtml || `<p class="text-center text-slate-500 py-4">مشتری در آستانه جریمه سنگین وجود ندارد.</p>`;
}


// --- Customer & Supplier Rendering ---
export function renderCustomers(customers, allSales) {
    const tableBody = document.getElementById(SELECTORS.customersTableBody);
    tableBody.innerHTML = customers.length === 0 ? `<tr><td colspan="5" class="text-center p-8 text-slate-500">مشتری ثبت نشده است.</td></tr>` : 
    customers.map(customer => {
        const activeSales = allSales.filter(s => s.customerId === customer.id && s.status === 'فعال').length;
        const status = utils.calculateCustomerStatus(customer.id, allSales);
        const statusClass = status === 'خوش‌حساب' ? 'bg-green-100 text-green-700' : status === 'بدحساب' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700';
        return `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
                <td class="p-4 font-semibold text-slate-800">${customer.name}</td>
                <td class="p-4 text-slate-600">${customer.phone}</td>
                <td class="p-4"><span class="px-3 py-1 text-xs font-semibold rounded-full ${statusClass}">${status}</span></td>
                <td class="p-4 text-slate-600">${activeSales}</td>
                <td class="p-4 flex items-center space-x-4 space-x-reverse">
                    <button onclick="window.app.showCustomerDetails('${customer.id}')" class="text-indigo-600 hover:text-indigo-800 font-semibold">جزئیات</button>
                    <button onclick="window.app.deleteCustomer('${customer.id}')" title="حذف مشتری" class="text-red-500 hover:text-red-700"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg></button>
                </td>
            </tr>`;
    }).join('');
}

export function renderSuppliers(suppliers, allSales) {
    const tableBody = document.getElementById(SELECTORS.suppliersTableBody);
    tableBody.innerHTML = suppliers.length === 0 ? `<tr><td colspan="4" class="text-center p-8 text-slate-500">تامین‌کننده‌ای ثبت نشده است.</td></tr>` :
    suppliers.map(supplier => {
        const contractCount = allSales.filter(s => s.supplierId === supplier.id).length;
        return `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
                <td class="p-4 font-semibold text-slate-800">${supplier.name}</td>
                <td class="p-4 text-slate-600">${utils.formatCurrency(supplier.totalCapital)}</td>
                <td class="p-4 text-slate-600">${contractCount}</td>
                <td class="p-4 flex items-center space-x-2 space-x-reverse">
                    <button onclick="window.app.changeView('supplier-details', '${supplier.id}')" class="text-indigo-600 hover:text-indigo-800 font-semibold">جزئیات</button>
                    <button onclick="window.app.deleteSupplier('${supplier.id}')" title="حذف تامین‌کننده" class="text-red-500 hover:text-red-700"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg></button>
                </td>
            </tr>`;
    }).join('');
}

export function renderSupplierDetailsPage(supplier, allSales, allCustomers) {
    if (!supplier) return;
    
    document.getElementById('supplier-details-name').textContent = `جزئیات: ${supplier.name}`;
    document.getElementById('edit-supplier-btn-details').onclick = () => showEditSupplierModal(supplier);
    
    const sortValue = document.getElementById('supplier-customer-sort').value;
    const supplierSales = allSales.filter(s => s.supplierId === supplier.id);
    const customerIds = [...new Set(supplierSales.map(s => s.customerId))];
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const customerMetrics = customerIds.map(customerId => {
        const customer = allCustomers.find(c => c.id === customerId);
        if(!customer) return null;
        const salesForThisCustomer = supplierSales.filter(s => s.customerId === customerId);
        let totalAmount = 0, totalPaid = 0, isSettled = true, nextDueDate = new Date('2999-12-31'), totalOverdue = 0;

        salesForThisCustomer.forEach(sale => {
            totalAmount += sale.totalAmount;
            if(sale.status !== 'تسویه شده') isSettled = false;
            sale.installments.forEach(inst => {
                totalPaid += inst.paidAmount || 0;
                const dueDate = new Date(inst.dueDate);
                if(inst.status !== 'پرداخت شده' && dueDate < nextDueDate) nextDueDate = dueDate;
                const remaining = utils.getInstallmentRemaining(inst, today);
                if (dueDate < today && remaining > 0) totalOverdue += remaining;
            });
        });
        return { customer, totalAmount, totalPaid, totalRemaining: totalAmount - totalPaid, isSettled, nextDueDate, totalOverdue };
    }).filter(Boolean);

    customerMetrics.sort((a, b) => {
        if (a.isSettled !== b.isSettled) return a.isSettled ? 1 : -1;
        switch (sortValue) {
            case 'dueDate': return a.nextDueDate - b.nextDueDate;
            case 'balance': return b.totalRemaining - a.totalRemaining;
            case 'overdue': return b.totalOverdue - a.totalOverdue;
            default: return a.customer.name.localeCompare(b.customer.name, 'fa');
        }
    });

    const totalCollected = supplierSales.reduce((sum, sale) => sum + sale.installments.reduce((instSum, inst) => instSum + (inst.paidAmount || 0), 0), 0);
    document.getElementById('sd-total-customers').textContent = customerIds.length;
    document.getElementById('sd-active-customers').textContent = customerMetrics.filter(m => !m.isSettled).length;
    document.getElementById('sd-settled-customers').textContent = customerMetrics.filter(m => m.isSettled).length;
    document.getElementById('sd-total-collected').textContent = utils.formatCurrency(totalCollected);

    const tableBody = document.getElementById(SELECTORS.supplierCustomersTableBody);
    tableBody.innerHTML = customerMetrics.length === 0 ? `<tr><td colspan="6" class="text-center p-8 text-slate-500">مشتری برای این تامین‌کننده ثبت نشده است.</td></tr>` :
    customerMetrics.map(metric => {
        const statusClass = metric.isSettled ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700';
        return `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
                <td class="p-4 font-semibold text-slate-800">${metric.customer.name}</td>
                <td class="p-4">${utils.formatCurrency(metric.totalAmount)}</td>
                <td class="p-4">${utils.formatCurrency(metric.totalPaid)}</td>
                <td class="p-4 font-bold">${utils.formatCurrency(metric.totalRemaining)}</td>
                <td class="p-4"><span class="px-3 py-1 text-xs font-semibold rounded-full ${statusClass}">${metric.isSettled ? 'تسویه شده' : 'فعال'}</span></td>
                <td class="p-4"><button onclick="window.app.showCustomerDetails('${metric.customer.id}')" class="text-indigo-600 hover:text-indigo-800 font-semibold">مشاهده قراردادها</button></td>
            </tr>`;
    }).join('');
}


// --- Sales & Details ---

export function renderSalesForm(customers, suppliers) {
    const customerSelect = document.getElementById(SELECTORS.saleCustomerSelect);
    customerSelect.innerHTML = '<option value="">یک مشتری انتخاب کنید</option>' +
        customers.map(c => `<option value="${c.id}">${c.name}</option>`).join('') +
        '<option value="new">-- مشتری جدید --</option>';

    const supplierSelect = document.getElementById(SELECTORS.saleSupplierSelect);
    supplierSelect.innerHTML = '<option value="">یک تامین‌کننده انتخاب کنید</option>' +
        suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
}

export function toggleNewCustomerFields() {
    const customerSelect = document.getElementById(SELECTORS.saleCustomerSelect);
    document.getElementById(SELECTORS.newCustomerFields).classList.toggle('hidden', customerSelect.value !== 'new');
}

export function renderSalePreview(previewData) {
    document.getElementById(SELECTORS.previewTotalAmount).textContent = utils.formatCurrency(previewData.totalAmount);
    document.getElementById(SELECTORS.previewInstallmentAmount).textContent = utils.formatCurrency(previewData.installmentAmount);
    document.getElementById(SELECTORS.previewTotalProfit).textContent = utils.formatCurrency(previewData.totalProfit);
    document.getElementById(SELECTORS.previewMonths).textContent = previewData.months + ' ماه';
    document.getElementById(SELECTORS.previewTableContainer).innerHTML = generateInstallmentTable(previewData.installments, false);
    document.getElementById(SELECTORS.salePreview).classList.remove('hidden');
}

export function hideSalePreview(){
    document.getElementById(SELECTORS.salePreview).classList.add('hidden');
}

export function renderCustomerDetailsModal(customer, customerSales, allSuppliers) {
    document.getElementById(SELECTORS.modalCustomerName).textContent = customer.name;
    const status = utils.calculateCustomerStatus(customer.id, customerSales);
    const statusClass = status === 'خوش‌حساب' ? 'bg-green-100 text-green-700' : status === 'بدحساب' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700';
    const detailsContainer = document.getElementById(SELECTORS.modalCustomerDetails);
    
    detailsContainer.innerHTML = `
        <div class="flex items-center space-x-6 space-x-reverse mb-6 pb-6 border-b">
            <p><strong class="text-slate-500">شماره تماس:</strong> ${customer.phone}</p>
            <div><strong class="text-slate-500">وضعیت:</strong><span class="px-3 py-1 text-sm font-semibold rounded-full ${statusClass}">${status}</span></div>
        </div>
        <h3 class="text-xl font-bold mb-4">قراردادها</h3>
        <div class="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
            ${customerSales.length > 0 ? customerSales.map(sale => generateSaleDetailHTML(sale, allSuppliers)).join('') : '<p class="text-slate-500">این مشتری قراردادی ندارد.</p>'}
        </div>`;
    showModal('customer-details-modal');
}

function generateSaleDetailHTML(sale, allSuppliers) {
    const isSettled = sale.status === 'تسویه شده';
    const supplier = allSuppliers.find(s => s.id === sale.supplierId);
    return `
        <div class="bg-slate-50 rounded-xl p-5">
            <div class="flex justify-between items-start">
                <div>
                    <p class="text-lg font-bold">قرارداد #${sale.id.slice(-6)}</p>
                    <p class="text-sm text-slate-500">مبلغ کل: ${utils.formatCurrency(sale.totalAmount)} - ${sale.months} ماهه</p>
                    <p class="text-sm text-slate-500 mt-1">تامین‌کننده: <span class="font-semibold">${supplier ? supplier.name : 'نامشخص'}</span></p>
                </div>
                <div class="flex items-center space-x-2 space-x-reverse">
                    <span class="px-3 py-1 text-xs font-semibold rounded-full ${isSettled ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}">${sale.status}</span>
                    <button onclick="window.app.printContract('${sale.id}')" title="چاپ قرارداد" class="text-slate-500 hover:text-indigo-600"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5 4v3H4a2 2 0 00-2 2v6a2 2 0 002 2h12a2 2 0 002-2V9a2 2 0 00-2-2h-1V4a2 2 0 00-2-2H7a2 2 0 00-2 2zm8 0H7v3h6V4zm0 8H7v4h6v-4z" clip-rule="evenodd" /></svg></button>
                    <button onclick="window.app.showEditSaleModal('${sale.id}')" title="ویرایش قرارداد" class="text-slate-500 hover:text-indigo-600"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg></button>
                    <button onclick="window.app.deleteSale('${sale.id}')" title="حذف قرارداد" class="text-slate-500 hover:text-red-600"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg></button>
                    ${!isSettled ? `<button onclick="window.app.showEarlyPayoffModal('${sale.id}')" class="bg-indigo-600 text-white px-3 py-1 rounded-md text-sm font-semibold">تسویه زودتر</button>` : ''}
                </div>
            </div>
            <div class="mt-4">${generateInstallmentTable(sale.installments, true, sale.id)}</div>
        </div>`;
}

function generateInstallmentTable(installments, showActions = false, saleId = null) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let tableHTML = `<table class="w-full text-sm"><thead class="border-b"><tr>
        <th class="text-right p-2 font-semibold">#</th><th class="text-right p-2 font-semibold">تاریخ سررسید</th>
        <th class="text-right p-2 font-semibold">مبلغ قسط</th><th class="text-right p-2 font-semibold">جریمه</th>
        <th class="text-right p-2 font-semibold">پرداختی</th><th class="text-right p-2 font-semibold">مانده</th>
        <th class="text-right p-2 font-semibold">وضعیت</th>
        ${showActions ? '<th class="text-center p-2 font-semibold">به تامین‌کننده</th><th class="text-center p-2 font-semibold">عملیات</th>' : ''}
        </tr></thead><tbody>`;
        
    installments.forEach((inst, index) => {
        const dueDate = new Date(inst.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        
        const remaining = utils.getInstallmentRemaining(inst, today);
        const { statusText, statusClass, penalty } = getInstallmentStatus(inst, today, dueDate);
        
        tableHTML += `
            <tr class="border-b border-slate-200 last:border-0">
                <td class="p-2">${index + 1}</td>
                <td class="p-2">${utils.formatDate(dueDate)}</td>
                <td class="p-2">${utils.formatCurrency(inst.amount)}</td>
                <td class="p-2 text-red-600">${utils.formatCurrency(penalty)}</td>
                <td class="p-2 text-green-600">${utils.formatCurrency(inst.paidAmount || 0)}</td>
                <td class="p-2 font-bold">${utils.formatCurrency(remaining)}</td>
                <td class="p-2"><span class="px-2 py-1 text-xs rounded-md ${statusClass}">${statusText}</span></td>
                ${showActions ? `
                    <td class="p-2 text-center">${getSupplierPaymentStatusHTML(inst, saleId, index)}</td>
                    <td class="p-2 text-center flex items-center justify-center">${getInstallmentActionsHTML(inst, saleId, index)}</td>
                ` : ''}
            </tr>`;
    });
    return tableHTML + '</tbody></table>';
}

function getInstallmentStatus(inst, today, dueDate) {
    let statusText = '', statusClass = '', penalty = 0;
    if (inst.status === 'پرداخت شده' || inst.status === 'پرداخت ناقص') {
        penalty = inst.penalty || 0;
        statusText = inst.status === 'پرداخت شده' ? `پرداخت در ${utils.formatDate(utils.jalaliToGregorian(inst.paidDate))}` : 'پرداخت ناقص';
        statusClass = inst.status === 'پرداخت شده' ? 'status-paid' : 'status-due';
    } else { // 'معوق'
        if (today > dueDate) {
            const delayDays = utils.daysBetween(today, dueDate);
            penalty = utils.calculatePenalty(inst.amount, delayDays);
            statusText = `${delayDays} روز تاخیر`;
            statusClass = 'status-overdue';
        }
    }
    return { statusText, statusClass, penalty };
}

function getSupplierPaymentStatusHTML(inst, saleId, index) {
    if (inst.paidToSupplier) {
        return `<div class="flex items-center justify-center text-green-600"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" /></svg><button onclick="window.app.revertPaidToSupplier('${saleId}', ${index})" class="text-gray-400 hover:text-red-500 ml-1" title="لغو پرداخت به تامین‌کننده"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" /></svg></button></div>`;
    }
    return `<button onclick="window.app.showPaidToSupplierModal('${saleId}', ${index})" class="bg-blue-100 text-blue-700 px-3 py-1 rounded-md text-xs font-semibold hover:bg-blue-200">ثبت پرداخت</button>`;
}

function getInstallmentActionsHTML(inst, saleId, index) {
    const payBtn = inst.status !== 'پرداخت شده' ? `<button onclick="window.app.showPaymentModal('${saleId}', ${index})" class="bg-green-100 text-green-700 px-3 py-1 rounded-md text-xs font-semibold hover:bg-green-200">پرداخت</button>` : '';
    const revertBtn = (inst.paidAmount || 0) > 0 ? `<button onclick="window.app.revertPayment('${saleId}', ${index})" title="لغو پرداخت" class="text-gray-500 hover:text-red-700 ml-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" /></svg></button>` : '';
    const geminiBtn = `<button onclick="window.app.showGeminiModal('${saleId}', ${index})" title="تولید پیامک هوشمند" class="text-indigo-500 hover:text-indigo-700 ml-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12.965 2.138a.75.75 0 00-1.033.918l1.021 3.828-3.828-1.021a.75.75 0 00-.918 1.033L12 10.75V12c0 .69.56 1.25 1.25 1.25h1.25l3.862 3.862a.75.75 0 00.918-1.033l-1.021-3.828 3.828 1.021a.75.75 0 001.033-.918L13.25 12h-1.25a.25.25 0 01-.25-.25v-1.138l1.215-3.644zM4.035 13.035a.75.75 0 00-1.07-1.07l-2.83 2.83a.75.75 0 000 1.07l2.83 2.83a.75.75 0 101.07-1.07L2.17 16.5l1.865-1.865z"/></svg></button>`;
    return `${payBtn}${revertBtn}${geminiBtn}`;
}

// --- Modals Content ---

export function showEditSupplierModal(supplier) {
    if (supplier) {
        document.getElementById('edit-supplier-id').value = supplier.id;
        document.getElementById('edit-supplier-name').value = supplier.name;
        document.getElementById('edit-supplier-capital').value = supplier.totalCapital;
        showModal('edit-supplier-modal');
    }
}

export function showPaymentModal(sale, installmentIndex) {
    const customer = store.getCustomerById(sale.customerId);
    document.getElementById(SELECTORS.paymentSaleId).value = sale.id;
    document.getElementById(SELECTORS.paymentInstallmentIndex).value = installmentIndex;
    document.getElementById(SELECTORS.paymentModalInfo).textContent = `قسط ${installmentIndex + 1} برای ${customer.name}`;
    $('#' + SELECTORS.paymentDate.slice(1)).val(new persianDate().format('YYYY/MM/DD')).trigger('change');
    showModal('payment-modal');
}

export function updatePaymentAmountSuggestion(sale, installmentIndex, paymentDateStr) {
    if(!sale || installmentIndex === null || !paymentDateStr) return;
    const installment = sale.installments[installmentIndex];
    const remainingToPay = utils.getInstallmentRemaining(installment, utils.jalaliToGregorian(paymentDateStr));
    document.getElementById(SELECTORS.paymentAmount).value = utils.roundToNearestThousand(remainingToPay);
}


export function showEarlyPayoffModal(sale) {
    const paidInstallments = sale.installments.filter(i => i.status === 'پرداخت شده');
    const principalPerInstallment = sale.principal / sale.months;
    const remainingPrincipal = sale.principal - (paidInstallments.length * principalPerInstallment);
    document.getElementById('early-payoff-sale-id').value = sale.id;
    document.getElementById('early-payoff-amount').textContent = utils.formatCurrency(utils.roundToNearestThousand(remainingPrincipal));
    $('#early-payoff-date').val(new persianDate().format('YYYY/MM/DD'));
    showModal('early-payoff-modal');
}


export function showEditSaleModal(sale, allSuppliers) {
    const supplierSelect = document.getElementById('edit-sale-supplier');
    supplierSelect.innerHTML = allSuppliers.map(s => `<option value="${s.id}" ${sale.supplierId === s.id ? 'selected' : ''}>${s.name}</option>`).join('');
    document.getElementById('edit-sale-id').value = sale.id;
    document.getElementById('edit-sale-principal').value = sale.principal;
    document.getElementById('edit-sale-months').value = sale.months;
    $('#edit-sale-start-date').val(sale.startDate);
    showModal('edit-sale-modal');
}


export function showPaidToSupplierModal(sale, installmentIndex) {
    const installment = sale.installments[installmentIndex];
    const customer = store.getCustomerById(sale.customerId);
    const supplier = store.getSupplierById(sale.supplierId);
    document.getElementById('paid-to-supplier-sale-id').value = sale.id;
    document.getElementById('paid-to-supplier-installment-index').value = installmentIndex;
    document.getElementById('paid-to-supplier-modal-info').innerHTML = `
        <p>قسط ${installmentIndex + 1} برای <span class="font-bold">${customer.name}</span></p>
        <p>مبلغ: <span class="font-bold">${utils.formatCurrency(installment.amount)}</span></p>
        <p>به تامین‌کننده: <span class="font-bold">${supplier.name}</span></p>`;
    const dueDate = new Date(installment.dueDate);
    $('#paid-to-supplier-date').val(utils.gregorianToJalaliString(dueDate));
    showModal('paid-to-supplier-modal');
}


// --- List Modals ---

export function showListModal(modalId, title, items) {
    const modal = document.getElementById(modalId);
    modal.querySelector('h2').textContent = title;
    const container = modal.querySelector('[id$="-list-container"]');
    
    if (items.length === 0) {
        container.innerHTML = `<p class="text-center text-slate-500 py-8">موردی برای نمایش وجود ندارد.</p>`;
    } else {
        container.innerHTML = items.map(item => {
            switch(item.type) {
                case 'customer':
                    return `<div onclick="window.app.viewCustomerFromList('${item.id}')" class="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-indigo-50 cursor-pointer"><p class="font-bold text-slate-800">${item.title}</p><p class="text-sm text-slate-500">${item.subtitle}</p></div>`;
                case 'overdue':
                     return `<div onclick="window.app.viewCustomerFromList('${item.id}')" class="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-indigo-50 cursor-pointer"><div><p class="font-bold text-slate-800">${item.title}</p><p class="text-sm text-slate-500">${item.subtitle}</p></div><div class="text-left"><p class="font-semibold text-red-600">${utils.formatCurrency(item.amount)}</p><p class="text-xs text-red-500">${item.detail}</p></div></div>`;
                case 'receipt':
                    return `<div class="flex justify-between items-center p-3 bg-slate-50 rounded-lg"><div><p class="font-semibold">${item.title}</p><p class="text-sm text-slate-500">${item.subtitle}</p></div><span class="font-bold text-green-600">${utils.formatCurrency(item.amount)}</span></div>`;
                case 'supplierPayment':
                    return `<div class="flex justify-between items-center p-3 bg-slate-50 rounded-lg"><div><p class="font-semibold">${item.title}</p><p class="text-sm text-slate-500">${item.subtitle}</p></div><span class="font-bold text-purple-600">${utils.formatCurrency(item.amount)}</span></div>`;
                default: return '';
            }
        }).join('');
    }
    showModal(modalId);
}


export function showDueToSupplierModal(info) {
    const modal = document.getElementById('due-to-supplier-modal');
    const titleEl = modal.querySelector('h2');
    const container = document.getElementById('due-to-supplier-list-container');
    
    if (info.type === 'debt') {
        titleEl.textContent = 'لیست بدهی‌های سررسید شده به تامین‌کنندگان';
        if (Object.keys(info.details).length === 0) {
            container.innerHTML = `<p class="text-center text-slate-500 py-8">بدهی سررسید شده‌ای وجود ندارد.</p>`;
        } else {
            let html = '';
            for (const supplierId in info.details) {
                const data = info.details[supplierId];
                let installmentsHTML = data.installments.map(inst => `
                    <div class="flex justify-between items-center p-2 bg-slate-50 rounded-md"><span>${inst.customerName} - (${utils.formatDate(new Date(inst.dueDate))})</span><span class="font-semibold">${utils.formatCurrency(inst.amount)}</span></div>`).join('');
                html += `<div class="border rounded-lg p-4"><div class="flex justify-between items-center font-bold mb-2"><h3 class="text-lg">${data.name}</h3><span class="text-red-600">${utils.formatCurrency(data.total)}</span></div><div class="space-y-2">${installmentsHTML}</div></div>`;
            }
            container.innerHTML = html;
        }
    } else { // Credit
        titleEl.textContent = 'جزئیات بستانکاری از تامین‌کنندگان';
        container.innerHTML = `
            <div class="bg-slate-100 p-4 rounded-lg mb-4 text-center">
                <p class="text-slate-600">کل پرداختی شما: <span class="font-bold">${utils.formatCurrency(info.totalPayments)}</span></p>
                <p class="text-slate-600">کل بدهی سررسید شده شما: <span class="font-bold">${utils.formatCurrency(info.totalDueLiability)}</span></p><hr class="my-2">
                <p class="text-green-600 font-bold">مبلغ بستانکاری شما: <span class="text-xl">${utils.formatCurrency(info.balance)}</span></p>
            </div>
            <h3 class="text-lg font-bold mb-2">لیست کل پرداخت‌ها</h3>
            ${info.details.length === 0 ? `<p class="text-center text-slate-500 py-8">هیچ پرداختی ثبت نشده است.</p>` : info.details.map(p => `
                 <div class="flex justify-between items-center p-3 bg-slate-50 rounded-lg"><div><p class="font-semibold">${p.supplierName}</p><p class="text-sm text-slate-500">${utils.formatDate(utils.jalaliToGregorian(p.date))}</p></div><span class="font-bold text-purple-600">${utils.formatCurrency(p.amount)}</span></div>`
            ).join('')}`;
    }
    showModal('due-to-supplier-modal');
}


// --- Gemini Modal ---
export function showGeminiModal() {
    document.getElementById('gemini-content').classList.add('hidden');
    document.getElementById('gemini-loader').classList.remove('hidden');
    document.getElementById('gemini-error').classList.add('hidden');
    showModal('gemini-modal');
}

export function showGeminiLoading() {
    document.getElementById('gemini-content').classList.add('hidden');
    document.getElementById('gemini-loader').classList.remove('hidden');
    document.getElementById('gemini-error').classList.add('hidden');
}

export function renderGeminiResponse(responseText) {
    const content = document.getElementById('gemini-content');
    const loader = document.getElementById('gemini-loader');
    const error = document.getElementById('gemini-error');
    
    loader.classList.add('hidden');
    content.classList.remove('hidden');

    if (responseText) {
        document.getElementById('gemini-response-text').value = responseText;
        error.classList.add('hidden');
    } else {
        document.getElementById('gemini-response-text').value = '';
        error.textContent = 'خطا در ارتباط با سرویس هوش مصنوعی. لطفا دوباره تلاش کنید.';
        error.classList.remove('hidden');
    }
}

export function copyGeminiResponse() {
    const textArea = document.getElementById('gemini-response-text');
    textArea.select();
    document.execCommand('copy');
    alert('متن پیامک کپی شد.');
}

// --- Print ---
export function printContract(sale, customer) {
    const printArea = document.getElementById('print-area');
    const todayJalali = new persianDate().format('YYYY/MM/DD');
    let installmentsHTML = sale.installments.map((inst, index) => `
        <tr>
            <td style="border: 1px solid #ddd; padding: 8px;">${index + 1}</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${utils.formatCurrency(inst.amount)}</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${utils.gregorianToJalaliString(new Date(inst.dueDate))}</td>
        </tr>`).join('');

    printArea.innerHTML = `
        <div style="font-family: 'Vazirmatn', sans-serif; direction: rtl; padding: 20px;">
            <h2 style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px;">قرارداد فروش اقساطی</h2>
            <div style="display: flex; justify-content: space-between; margin-top: 20px;">
                <span>شماره قرارداد: ${sale.id.slice(-6)}</span>
                <span>تاریخ: ${todayJalali}</span>
            </div>
            <div style="margin-top: 20px;">
                <p><strong>خریدار:</strong> ${customer.name}</p>
                <p><strong>شماره تماس:</strong> ${customer.phone}</p>
            </div>
            <div style="margin-top: 20px; border-top: 1px solid #ccc; padding-top: 15px;">
                <p><strong>مبلغ کل قرارداد:</strong> ${utils.formatCurrency(sale.totalAmount)}</p>
                <p><strong>تعداد اقساط:</strong> ${sale.months} ماه</p>
                <p><strong>تاریخ شروع:</strong> ${sale.startDate}</p>
            </div>
            <h3 style="margin-top: 30px; text-align: center;">جدول اقساط</h3>
            <table style="width: 100%; border-collapse: collapse; margin-top: 10px; text-align: right;">
                <thead>
                    <tr>
                        <th style="border: 1px solid #ddd; padding: 8px; background-color: #f2f2f2;">#</th>
                        <th style="border: 1px solid #ddd; padding: 8px; background-color: #f2f2f2;">مبلغ قسط</th>
                        <th style="border: 1px solid #ddd; padding: 8px; background-color: #f2f2f2;">تاریخ سررسید</th>
                    </tr>
                </thead>
                <tbody>${installmentsHTML}</tbody>
            </table>
            <div style="margin-top: 50px; display: flex; justify-content: space-between;">
                <div><p><strong>امضاء فروشنده</strong></p><br/><br/><p>........................</p></div>
                <div><p><strong>امضاء خریدار</strong></p><br/><br/><p>........................</p></div>
            </div>
        </div>
    `;
    window.print();
}

