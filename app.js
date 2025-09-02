// ===== APP CONTROLLER MODULE =====
// نقطه شروع و کنترل‌کننده اصلی برنامه.
// مسئول اتصال UI و Store و مدیریت رویدادهای کاربر.

import * as store from './store.js';
import * as ui from './ui.js';
import * as utils from './utils.js';

// --- State Management ---
let state = {
    currentView: 'dashboard',
    currentSupplierId: null,
    tempSalePreview: null,
    onConfirmCallback: null,
    geminiRequestCache: {},
};

// --- Event Handlers ---

function handleChangeView(e) {
    e.preventDefault();
    const view = e.currentTarget.dataset.view;
    if (view) {
        state.currentView = view;
        ui.renderView(state.currentView);
    }
}

function handleAddCustomer(e) {
    e.preventDefault();
    const name = document.getElementById('customer-name').value;
    const phone = document.getElementById('customer-phone').value;
    if (name && phone) {
        store.addCustomer(name, phone);
        ui.renderCustomers(store.getData().customers, store.getData().sales);
        ui.renderSalesForm(store.getData().customers, store.getData().suppliers);
        ui.hideModal('add-customer-modal');
        document.getElementById('add-customer-form').reset();
    }
}

function handleDeleteCustomer(customerId) {
    const hasActiveSales = store.getData().sales.some(s => s.customerId === customerId);
    if (hasActiveSales) {
        alert('امکان حذف این مشتری وجود ندارد زیرا دارای قرارداد فعال می‌باشد.');
        return;
    }
    const customer = store.getCustomerById(customerId);
    ui.showConfirmModal(`آیا از حذف مشتری "${customer.name}" مطمئن هستید؟`, () => {
        store.deleteCustomer(customerId);
        updateFullUI();
    });
}

function handleAddSupplier(e) {
    e.preventDefault();
    const name = document.getElementById('supplier-name').value;
    if (name) {
        store.addSupplier(name);
        ui.renderSuppliers(store.getData().suppliers, store.getData().sales);
        ui.renderSalesForm(store.getData().customers, store.getData().suppliers);
        ui.hideModal('add-supplier-modal');
        document.getElementById('add-supplier-form').reset();
    }
}

function handleDeleteSupplier(supplierId) {
     const hasActiveSales = store.getData().sales.some(s => s.supplierId === supplierId);
    if (hasActiveSales) {
        alert('امکان حذف این تامین‌کننده وجود ندارد زیرا دارای قراردادهای فعال می‌باشد.');
        return;
    }
    const supplier = store.getSupplierById(supplierId);
    ui.showConfirmModal(`آیا از حذف تامین‌کننده "${supplier.name}" مطمئن هستید؟`, () => {
        store.deleteSupplier(supplierId);
        updateFullUI();
    });
}

function handleEditSupplier(e) {
    e.preventDefault();
    const supplierId = document.getElementById('edit-supplier-id').value;
    const name = document.getElementById('edit-supplier-name').value;
    const capital = parseFloat(document.getElementById('edit-supplier-capital').value);

    if (supplierId && name && !isNaN(capital)) {
        store.editSupplier(supplierId, name, capital);
        ui.hideModal('edit-supplier-modal');
        if(state.currentView === 'supplier-details') {
            handleShowSupplierDetails(state.currentSupplierId);
        }
        updateFullUI();
    } else {
        alert('لطفا اطلاعات را به صورت صحیح وارد کنید.');
    }
}


function handleCalculateInstallments() {
    const principal = parseFloat(document.getElementById('sale-principal').value);
    const months = parseInt(document.getElementById('sale-months').value);
    const startDate = utils.toEnglishDigits(document.getElementById('sale-start-date').value);
    const customerId = document.getElementById('sale-customer').value;
    const supplierId = document.getElementById('sale-supplier').value;

    if (!customerId || !supplierId || !principal || !months || !startDate) {
        alert('لطفا تمام فیلدها را پر کنید.');
        return;
    }
    state.tempSalePreview = store.calculateInstallmentPreview({ principal, months, startDate, customerId, supplierId });
    ui.renderSalePreview(state.tempSalePreview);
}

function handleSaveSale() {
    if (!state.tempSalePreview) {
        alert('ابتدا اقساط را محاسبه کنید.');
        return;
    }

    if (state.tempSalePreview.customerId === 'new') {
        const newName = document.getElementById('new-customer-name').value;
        const newPhone = document.getElementById('new-customer-phone').value;
        if (!newName || !newPhone) {
            alert('لطفا نام و شماره تماس مشتری جدید را وارد کنید.');
            return;
        }
        const newCustomer = store.addCustomer(newName, newPhone);
        state.tempSalePreview.customerId = newCustomer.id;
    }

    store.saveSale(state.tempSalePreview);
    state.tempSalePreview = null;
    alert('فروش جدید با موفقیت ثبت شد.');
    
    document.getElementById('new-sale-form').reset();
    $('#sale-start-date').val(new persianDate().format('YYYY/MM/DD'));
    ui.hideSalePreview();
    ui.toggleNewCustomerFields();
    
    updateFullUI();
    state.currentView = 'dashboard';
    ui.renderView(state.currentView);
}

function handleShowCustomerDetails(customerId) {
    ui.renderCustomerDetailsModal(
        store.getCustomerById(customerId),
        store.getData().sales.filter(s => s.customerId === customerId),
        store.getData().suppliers
    );
}

function handleProcessPayment(e) {
    e.preventDefault();
    const saleId = document.getElementById('payment-sale-id').value;
    const installmentIndex = parseInt(document.getElementById('payment-installment-index').value);
    const paidDateStr = document.getElementById('payment-date').value;
    const paidAmount = parseFloat(document.getElementById('payment-amount').value);

    if (isNaN(paidAmount) || paidAmount <= 0) {
        alert('لطفا مبلغ پرداختی را به صورت صحیح وارد کنید.');
        return;
    }

    store.processPayment({ saleId, installmentIndex, paidDateStr, paidAmount });
    
    ui.hideModal('payment-modal');
    handleShowCustomerDetails(store.getSaleById(saleId).customerId);
    ui.renderDashboard(store.getData());
}


function handleEarlyPayoff(e) {
    e.preventDefault();
    const saleId = document.getElementById('early-payoff-sale-id').value;
    const payoffDate = document.getElementById('early-payoff-date').value;

    store.processEarlyPayoff(saleId, payoffDate);

    ui.hideModal('early-payoff-modal');
    handleShowCustomerDetails(store.getSaleById(saleId).customerId);
    ui.renderDashboard(store.getData());
}

function handleDeleteSale(saleId) {
    ui.showConfirmModal('آیا از حذف کامل این قرارداد مطمئن هستید؟ این عمل غیرقابل بازگشت است.', () => {
        const customerId = store.getSaleById(saleId).customerId;
        store.deleteSale(saleId);
        handleShowCustomerDetails(customerId);
        ui.renderDashboard(store.getData());
    });
}

function handleProcessSaleEdit(e) {
    e.preventDefault();
    const saleId = document.getElementById('edit-sale-id').value;
    const saleData = {
        principal: parseFloat(document.getElementById('edit-sale-principal').value),
        months: parseInt(document.getElementById('edit-sale-months').value),
        startDate: utils.toEnglishDigits(document.getElementById('edit-sale-start-date').value),
        supplierId: document.getElementById('edit-sale-supplier').value,
    };
    
    store.editSale(saleId, saleData);
    
    ui.hideModal('edit-sale-modal');
    handleShowCustomerDetails(store.getSaleById(saleId).customerId);
    ui.renderDashboard(store.getData());
}

function handleRevertPayment(saleId, installmentIndex) {
     ui.showConfirmModal('آیا از حذف تمام پرداخت های این قسط و بازگرداندن آن به حالت معوق مطمئن هستید؟', () => {
        store.revertPayment(saleId, installmentIndex);
        handleShowCustomerDetails(store.getSaleById(saleId).customerId);
        ui.renderDashboard(store.getData());
    });
}

function handleProcessPaidToSupplier(e) {
    e.preventDefault();
    const saleId = document.getElementById('paid-to-supplier-sale-id').value;
    const installmentIndex = parseInt(document.getElementById('paid-to-supplier-installment-index').value);
    const paymentDate = document.getElementById('paid-to-supplier-date').value;

    store.processPaidToSupplier({saleId, installmentIndex, paymentDate});
    handleShowCustomerDetails(store.getSaleById(saleId).customerId);
    ui.renderDashboard(store.getData());
    ui.hideModal('paid-to-supplier-modal');
}

function handleRevertPaidToSupplier(saleId, installmentIndex) {
    ui.showConfirmModal('آیا مطمئن هستید که این قسط را به عنوان پرداخت نشده به تامین‌کننده علامت‌گذاری می‌کنید؟', () => {
        store.revertPaidToSupplier(saleId, installmentIndex);
        handleShowCustomerDetails(store.getSaleById(saleId).customerId);
        ui.renderDashboard(store.getData());
    });
}


function handleShowSupplierDetails(supplierId) {
    state.currentSupplierId = supplierId;
    state.currentView = 'supplier-details';
    ui.renderView(state.currentView);
    ui.renderSupplierDetailsPage(
        store.getSupplierById(supplierId),
        store.getData().sales,
        store.getData().customers
    );
}

function handleSupplierCustomerSort() {
    ui.renderSupplierDetailsPage(
        store.getSupplierById(state.currentSupplierId),
        store.getData().sales,
        store.getData().customers
    );
}


async function handleShowGeminiModal(saleId, installmentIndex) {
    state.geminiRequestCache = { saleId, installmentIndex };
    ui.showGeminiModal();
    const responseText = await store.generateGeminiSms(saleId, installmentIndex);
    ui.renderGeminiResponse(responseText);
}

async function handleRegenerateGeminiResponse() {
    ui.showGeminiLoading();
    const { saleId, installmentIndex } = state.geminiRequestCache;
    const responseText = await store.generateGeminiSms(saleId, installmentIndex, true);
    ui.renderGeminiResponse(responseText);
}

function handleCleanData() {
    ui.showConfirmModal('این عملیات داده‌های اضافی (مانند قراردادهای متصل به مشتریان حذف شده) را پاک می‌کند. آیا مطمئن هستید؟', () => {
        const stats = store.cleanData();
        alert(`پاکسازی کامل شد. ${stats.removedSalesCount} قرارداد و ${stats.removedPaymentsCount} پرداخت اضافی حذف گردید.`);
        updateFullUI();
    });
}

// --- Attach Event Listeners ---
function attachEventListeners() {
    // Main navigation
    document.querySelectorAll('.sidebar-icon').forEach(icon => {
        icon.addEventListener('click', handleChangeView);
    });

    // Modals & Forms
    document.getElementById('add-customer-form').addEventListener('submit', handleAddCustomer);
    document.getElementById('add-supplier-form').addEventListener('submit', handleAddSupplier);
    document.getElementById('edit-supplier-form').addEventListener('submit', handleEditSupplier);
    document.getElementById('new-sale-form').addEventListener('submit', (e) => e.preventDefault());
    document.getElementById('calculate-installments-btn').addEventListener('click', handleCalculateInstallments);
    document.getElementById('save-sale-btn').addEventListener('click', handleSaveSale);
    document.getElementById('payment-form').addEventListener('submit', handleProcessPayment);
    document.getElementById('early-payoff-form').addEventListener('submit', handleEarlyPayoff);
    document.getElementById('edit-sale-form').addEventListener('submit', handleProcessSaleEdit);
    document.getElementById('paid-to-supplier-form').addEventListener('submit', handleProcessPaidToSupplier);


    // Buttons
    document.getElementById('add-customer-btn').addEventListener('click', () => ui.showModal('add-customer-modal'));
    document.getElementById('add-supplier-btn').addEventListener('click', () => ui.showModal('add-supplier-modal'));
    document.getElementById('export-data-btn').addEventListener('click', store.exportData);
    document.getElementById('import-data-btn').addEventListener('click', handleImportData);
    document.getElementById('clean-data-btn').addEventListener('click', handleCleanData);
    document.getElementById('copy-gemini-btn').addEventListener('click', ui.copyGeminiResponse);
    document.getElementById('regenerate-gemini-btn').addEventListener('click', handleRegenerateGeminiResponse);
    document.getElementById('back-to-suppliers-btn').addEventListener('click', (e) => {
        e.preventDefault();
        state.currentView = 'suppliers';
        ui.renderView('suppliers');
    });

    // Dynamic select for new customer
    document.getElementById('sale-customer').addEventListener('change', ui.toggleNewCustomerFields);
    
    // Sort dropdown in supplier details
    document.getElementById('supplier-customer-sort').addEventListener('change', handleSupplierCustomerSort);
    
    // Suggest payment amount on date change
    $('#payment-date').on('change', () => {
        const saleId = document.getElementById('payment-sale-id').value;
        const installmentIndex = document.getElementById('payment-installment-index').value;
        const paymentDate = document.getElementById('payment-date').value;
        ui.updatePaymentAmountSuggestion(store.getSaleById(saleId), installmentIndex, paymentDate);
    });

    // Modal close buttons
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => ui.hideModal(btn.dataset.closeModal));
    });
    
    // Confirmation modal
    document.getElementById('confirm-modal-no').addEventListener('click', () => ui.hideModal('confirm-modal'));
    document.getElementById('confirm-modal-yes').addEventListener('click', () => {
        if (state.onConfirmCallback) state.onConfirmCallback();
        ui.hideModal('confirm-modal');
    });

    // Dashboard card clicks
    document.getElementById('db-active-customers-card').addEventListener('click', () => ui.showListModal('active-customers-modal', 'مشتریان فعال', store.getActiveCustomers()));
    document.getElementById('db-supplier-debt-card').addEventListener('click', () => ui.showDueToSupplierModal(store.getDueToSupplierInfo()));
    document.getElementById('db-total-unpaid-amount-card').addEventListener('click', () => ui.showListModal('overdue-customers-modal', 'مشتریان با قسط معوق', store.getOverdueCustomers()));
    document.getElementById('db-total-receipts-card').addEventListener('click', () => ui.showListModal('total-receipts-modal', 'کل دریافتی‌ها', store.getTotalReceipts()));
    document.getElementById('db-total-supplier-payments-card').addEventListener('click', () => ui.showListModal('total-supplier-payments-modal', 'کل پرداختی‌ها به تامین‌کنندگان', store.getTotalSupplierPayments()));


    // Expose handlers to global scope for inline onclicks in dynamically generated HTML
    window.app = {
        deleteCustomer: handleDeleteCustomer,
        showCustomerDetails: handleShowCustomerDetails,
        deleteSupplier: handleDeleteSupplier,
        showEditSupplierModal: (supplierId) => ui.showEditSupplierModal(store.getSupplierById(supplierId)),
        changeView: (view, id) => {
            state.currentView = view;
            if (view === 'supplier-details') {
                handleShowSupplierDetails(id);
            } else {
                 ui.renderView(view);
            }
        },
        deleteSale: handleDeleteSale,
        showEditSaleModal: (saleId) => ui.showEditSaleModal(store.getSaleById(saleId), store.getData().suppliers),
        showPaymentModal: (saleId, index) => ui.showPaymentModal(store.getSaleById(saleId), index),
        showEarlyPayoffModal: (saleId) => ui.showEarlyPayoffModal(store.getSaleById(saleId)),
        revertPayment: handleRevertPayment,
        showPaidToSupplierModal: (saleId, index) => ui.showPaidToSupplierModal(store.getSaleById(saleId), index),
        revertPaidToSupplier: handleRevertPaidToSupplier,
        showGeminiModal: handleShowGeminiModal,
        printContract: (saleId) => ui.printContract(store.getSaleById(saleId), store.getCustomerById(store.getSaleById(saleId).customerId)),
        viewCustomerFromList: (customerId) => {
            ui.hideAllModals();
            handleShowCustomerDetails(customerId);
        }
    };
    
    // For confirmation modal
    window.setOnConfirm = (callback) => { state.onConfirmCallback = callback; };
}

function handleImportData() {
    utils.importData((importedData) => {
        ui.showConfirmModal('آیا مطمئن هستید؟ با این کار تمام اطلاعات فعلی پاک شده و اطلاعات جدید جایگزین می‌شود. پیشنهاد می‌شود ابتدا یک نسخه پشتیبان تهیه کنید.', () => {
            store.setData(importedData);
            alert('اطلاعات با موفقیت بازیابی شد.');
            location.reload();
        });
    });
}


// --- Initialization ---

function updateFullUI() {
    const allData = store.getData();
    ui.renderDashboard(allData);
    ui.renderCustomers(allData.customers, allData.sales);
    ui.renderSuppliers(allData.suppliers, allData.sales);
    ui.renderSalesForm(allData.customers, allData.suppliers);
}


function init() {
    store.loadData();
    attachEventListeners();
    ui.initDatepickers();
    updateFullUI();
    ui.renderView(state.currentView);
}

// Start the application
document.addEventListener('DOMContentLoaded', init);

