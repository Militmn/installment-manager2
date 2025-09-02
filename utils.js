// ===== UTILS MODULE =====
// شامل توابع کمکی خالص (Pure Functions) که در همه جا استفاده می‌شوند.

export function formatCurrency(amount) {
    return new Intl.NumberFormat('fa-IR').format(Math.round(amount)) + ' تومان';
}

export function roundToNearestThousand(amount) {
    return Math.round(amount / 1000) * 1000;
}

export function jalaliToGregorian(jalaliStr) {
    if (!jalaliStr) return null;
    const parts = toEnglishDigits(jalaliStr).split('/');
    return new persianDate([parseInt(parts[0]), parseInt(parts[1]), parseInt(parts[2])]).toDate();
}

export function gregorianToJalaliString(dateObj) {
    if (!dateObj) return '';
    return new persianDate(dateObj).format('YYYY/MM/DD');
}

export function formatDate(date, options = { year: 'numeric', month: 'long', day: 'numeric' }) {
    if (!(date instanceof Date)) date = new Date(date);
    return new Intl.DateTimeFormat('fa-IR', options).format(date);
}

export function daysBetween(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    const oneDay = 1000 * 60 * 60 * 24;
    return Math.floor((utc1 - utc2) / oneDay);
}

export function toEnglishDigits(str) {
    if (!str) return str;
    const persian = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
    const arabic = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
    const english = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    let result = str.toString();
    for (let i = 0; i < 10; i++) {
        result = result.replace(new RegExp(persian[i], "g"), english[i]);
        result = result.replace(new RegExp(arabic[i], "g"), english[i]);
    }
    return result;
}

export function calculatePenalty(baseAmount, delayDays) {
    if (delayDays <= 7) return 0;
    let penaltyAmount = 0;
    if (delayDays <= 19) penaltyAmount = baseAmount * 0.025;
    else if (delayDays <= 37) penaltyAmount = baseAmount * 0.05;
    else if (delayDays <= 47) penaltyAmount = baseAmount * 0.15;
    else if (delayDays <= 65) penaltyAmount = baseAmount * 0.20;
    else {
        let compoundedAmount = baseAmount;
        const monthsDelayed = Math.floor(delayDays / 30);
        for (let i = 0; i < monthsDelayed; i++) {
            compoundedAmount *= 1.10;
        }
        penaltyAmount = compoundedAmount - baseAmount;
    }
    return roundToNearestThousand(penaltyAmount);
}

export function getInstallmentRemaining(installment, today) {
    const dueDate = new Date(installment.dueDate);
    dueDate.setHours(0, 0, 0, 0);
    const paidAmount = installment.paidAmount || 0;
    
    if (installment.status === 'پرداخت شده') return 0;
    
    if (dueDate < today) {
        if (installment.status === 'پرداخت ناقص') {
            return (installment.amount + (installment.penalty || 0)) - paidAmount;
        } else if (installment.status === 'معوق') {
            const penalty = calculatePenalty(installment.amount, daysBetween(today, dueDate));
            return (installment.amount + penalty) - paidAmount;
        }
    }
    // If due date is in the future and it's not fully paid
    return installment.amount - paidAmount;
}


export function calculateCustomerStatus(customerId, allSales) {
    const customerSales = allSales.filter(s => s.customerId === customerId);
    if (customerSales.length === 0) return 'عادی';

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let maxDelay = 0;

    for (const sale of customerSales) {
        for (const inst of sale.installments) {
            const dueDate = new Date(inst.dueDate);
            dueDate.setHours(0, 0, 0, 0);
            let currentDelay = 0;

            if (inst.status === 'پرداخت شده' || inst.status === 'پرداخت ناقص') {
                const paidDate = jalaliToGregorian(inst.paidDate);
                if (paidDate) {
                   paidDate.setHours(0, 0, 0, 0);
                   if (paidDate > dueDate) currentDelay = daysBetween(paidDate, dueDate);
                }
            } else if (today > dueDate) {
                currentDelay = daysBetween(today, dueDate);
            }
            
            if (currentDelay > maxDelay) maxDelay = currentDelay;
        }
    }

    if (maxDelay > 15) return 'بدحساب';
    if (maxDelay > 0) return 'عادی';
    return 'خوش‌حساب';
}


export function importData(callback) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = e => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = readerEvent => {
            try {
                const importedData = JSON.parse(readerEvent.target.result);
                if (importedData && typeof importedData.customers !== 'undefined' && typeof importedData.sales !== 'undefined' && typeof importedData.suppliers !== 'undefined') {
                    callback(importedData);
                } else {
                    alert('فایل انتخاب شده معتبر نیست یا فرمت درستی ندارد.');
                }
            } catch (error) {
                console.error("Error importing data:", error);
                alert('خطا در هنگام خواندن فایل.');
            }
        };
        reader.readAsText(file);
    };
    input.click();
}
