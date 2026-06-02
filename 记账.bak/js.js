(() => {
// ======================== 默认数据 ========================
const defaultData = [
    { name: '工资', month: '6', date: '5', many: '收入', category: '工作薪资', price: '5000' },
    { name: '商品A', month: '6', date: '15', many: '支出', category: '电子产品', price: '100' },
    { name: '商品B', month: '6', date: '20', many: '支出', category: '服装', price: '200' },
    { name: '商品C', month: '6', date: '20', many: '支出', category: '食品餐饮', price: '150' },
];

const STORAGE_KEY = 'miniBookData';
const THEME_KEY = 'miniBookTheme';
let productData = [];

const safeClone = (value) => JSON.parse(JSON.stringify(value));

const loadData = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return safeClone(defaultData);

    try {
        return JSON.parse(saved);
    } catch {
        return safeClone(defaultData);
    }
};

const saveData = (data) => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

const getRowspanInfo = (compareFn) => {
    const rowspan = new Array(productData.length).fill(0);
    let idx = 0;
    while (idx < productData.length) {
        let end = idx + 1;
        while (end < productData.length && compareFn(productData[idx], productData[end])) {
            end++;
        }
        rowspan[idx] = end - idx;
        idx = end;
    }
    return rowspan;
};

const getMonthRowspanInfo = () => getRowspanInfo((current, next) => current.month === next.month);
const getDateRowspanInfo = () => getRowspanInfo((current, next) => current.month === next.month && current.date === next.date);

const createEditInput = (value) => {
    const input = document.createElement('input');
    input.className = 'edit-input';
    input.value = value ?? '';
    input.onmousedown = (event) => event.stopPropagation();
    return input;
};

const normalizeMonth = (value, fallback) => {
    const raw = String(value || '').trim();
    const num = parseInt(raw, 10);
    if (!Number.isNaN(num) && num >= 1 && num <= 12) return num.toString();
    const extracted = raw.match(/\d+/);
    return extracted ? extracted[0] : fallback;
};

const normalizeDate = (value, fallback) => {
    const raw = String(value || '').trim();
    const num = parseInt(raw, 10);
    if (!Number.isNaN(num) && num >= 1 && num <= 31) return num.toString();
    const extracted = raw.match(/\d+/);
    return extracted ? extracted[0] : fallback;
};

const normalizePrice = (value) => {
    const cleaned = String(value || '').replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned || '0');
    return Number.isNaN(num) ? '0' : num.toString();
};

const normalizeManyValue = (value) => {
    const trimmed = String(value || '').trim();
    return trimmed === '收入' || trimmed === '支出' ? trimmed : trimmed;
};

const createCell = (row, text = '', className = '') => {
    const cell = row.insertCell();
    cell.textContent = text;
    if (className) cell.className = className;
    return cell;
};

const saveCellValue = (fieldName, rowIndex, newVal, oldValue) => {
    if (!newVal) return;

    switch (fieldName) {
        case 'month':
            productData[rowIndex].month = normalizeMonth(newVal, oldValue);
            break;
        case 'date':
            productData[rowIndex].date = normalizeDate(newVal, oldValue);
            break;
        case 'price':
            productData[rowIndex].price = normalizePrice(newVal);
            break;
        case 'many': {
            const normalized = normalizeManyValue(newVal);
            if (normalized !== '收入' && normalized !== '支出') {
                const keep = confirm(`“${normalized}” 不是标准收支类型，建议使用“收入”或“支出”。\n是否仍然保存？`);
                if (!keep) return;
            }
            productData[rowIndex].many = normalized || oldValue;
            break;
        }
        case 'name':
            productData[rowIndex].name = newVal || '未命名';
            break;
        case 'category':
            productData[rowIndex].category = newVal || '其他';
            break;
        default:
            productData[rowIndex][fieldName] = newVal;
    }
};

function makeEditable(cell, rowIndex, fieldName) {
    cell.style.cursor = 'pointer';
    cell.title = '双击编辑内容，回车保存';
    cell.ondblclick = (event) => {
        event.stopPropagation();
        const oldValue = productData[rowIndex][fieldName] ?? '';
        const input = createEditInput(oldValue);
        cell.textContent = '';
        cell.appendChild(input);
        input.focus();

        const saveEdit = () => {
            const value = input.value.trim();
            if (!value) {
                renderTable();
                return;
            }
            saveCellValue(fieldName, rowIndex, value, oldValue);
            saveData(productData);
            renderTable();
        };

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveEdit();
            }
        });
        input.addEventListener('blur', () => setTimeout(saveEdit, 150));
    };
}

// ===== 每月分类支出汇总渲染 =====
const getSummaryCategories = () => {
    const table = document.getElementById('summaryTable');
    if (!table) return [];
    const headers = Array.from(table.querySelectorAll('thead th'));
    // 第一列是月份标题，后面的列为类别
    return headers.slice(1).map(h => h.textContent.trim());
};

const getMonthsSorted = () => {
    const months = Array.from(new Set(productData.map(i => (i.month || '').toString()))).filter(Boolean);
    // 按数字排序
    months.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    return months;
};

function renderSummary() {
    const tbody = document.getElementById('summaryBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const categories = getSummaryCategories();
    const months = getMonthsSorted();

    months.forEach((m) => {
        const tr = document.createElement('tr');
        const tdMonth = document.createElement('td');
        tdMonth.style.textAlign = 'center';
        tdMonth.textContent = `${m}月`;
        tr.appendChild(tdMonth);

        categories.forEach((cat) => {
            const sum = productData.reduce((acc, item) => {
                if ((item.month || '').toString() === m && (item.category || '') === cat && item.many === '支出') {
                    const v = parseFloat(item.price);
                    return acc + (Number.isNaN(v) ? 0 : v);
                }
                return acc;
            }, 0);
            const td = document.createElement('td');
            td.textContent = sum ? sum.toFixed(2) : '';
            tr.appendChild(td);
        });

        tbody.appendChild(tr);
    });

    // 最后一行：总体合计（仅支出）
    if (months.length > 0) {
        const trTotal = document.createElement('tr');
        const tdLabel = document.createElement('td');
        tdLabel.style.textAlign = 'center';
        tdLabel.textContent = '合计';
        trTotal.appendChild(tdLabel);

        categories.forEach((cat) => {
            const sum = productData.reduce((acc, item) => {
                if ((item.category || '') === cat && item.many === '支出') {
                    const v = parseFloat(item.price);
                    return acc + (Number.isNaN(v) ? 0 : v);
                }
                return acc;
            }, 0);
            const td = document.createElement('td');
            td.textContent = sum ? sum.toFixed(2) : '';
            trTotal.appendChild(td);
        });

        tbody.appendChild(trTotal);
    }
}


function renderTable() {
    const tbody = document.getElementById('tableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const monthRowspanMap = getMonthRowspanInfo();
    const dateRowspanMap = getDateRowspanInfo();

    productData.forEach((item, index) => {
        const row = tbody.insertRow();
        createCell(row, index + 1, 'row-number-style');

        const cellName = createCell(row, item.name || '');
        makeEditable(cellName, index, 'name');

        if (monthRowspanMap[index] > 0) {
            const cellMonth = createCell(row, `${item.month}月`, 'merged-month-cell');
            cellMonth.rowSpan = monthRowspanMap[index];
            makeEditable(cellMonth, index, 'month');
        }

        if (dateRowspanMap[index] > 0) {
            const cellDate = createCell(row, `${item.date}日`, 'merged-date-cell');
            cellDate.rowSpan = dateRowspanMap[index];
            makeEditable(cellDate, index, 'date');
        }

        const cellMany = createCell(row, item.many || '支出');
        makeEditable(cellMany, index, 'many');

        const cellCategory = createCell(row, item.category || '其他');
        makeEditable(cellCategory, index, 'category');

        const priceNum = parseFloat(item.price);
        const priceText = Number.isNaN(priceNum) ? (item.price || '0') : priceNum.toFixed(2);
        const cellPrice = createCell(row, priceText);
        makeEditable(cellPrice, index, 'price');
    });

    // 确保在表格渲染后同步更新汇总表（编辑保存时也会触发）
    if (typeof renderSummary === 'function') renderSummary();
}

const saveAndRender = () => {
    saveData(productData);
    renderTable();
    renderSummary();
};

const addRow = () => {
    productData.push({
        name: '新项目',
        month: '12',
        date: '1',
        many: '支出',
        category: '其他',
        price: '0',
    });
    saveAndRender();
};

const deleteLastRow = () => {
    if (!productData.length) return alert('表格已无数据可删');
    productData.pop();
    saveAndRender();
};

const calculateTotal = () => {
    const totals = productData.reduce(
        (acc, item) => {
            const priceVal = parseFloat(item.price);
            if (Number.isNaN(priceVal)) return acc;
            if (item.many === '收入') acc.income += priceVal;
            else if (item.many === '支出') acc.expense += priceVal;
            return acc;
        },
        { income: 0, expense: 0 }
    );

    const balanceInput = document.getElementById('balanceInput');
    const balance = totals.income - totals.expense;
    balanceInput.value = balance >= 0
        ? `💰 余额: ${balance.toFixed(2)} 元`
        : `⚠️ 负债: ${balance.toFixed(2)} 元`;
};

const deleteSpecifyRow = () => {
    if (!productData.length) return alert('表格为空');

    const rawNum = prompt(`共 ${productData.length} 行，输入要删除的行号 (1-${productData.length})`);
    if (!rawNum) return;

    const rowNum = parseInt(rawNum, 10);
    if (Number.isNaN(rowNum) || rowNum < 1 || rowNum > productData.length) {
        alert(`无效行号，请输入1-${productData.length}之间的数字`);
        return;
    }

    productData.splice(rowNum - 1, 1);
    saveAndRender();
    alert(`已删除第 ${rowNum} 行`);
};

const resetToDefault = () => {
    if (!confirm('⚠️ 重置将清空所有修改，恢复初始数据。确定吗？')) return;
    productData = safeClone(defaultData);
    saveAndRender();
    document.getElementById('balanceInput').value = '';
};

const updateThemeButtonOpacity = (themeName) => {
    document.querySelectorAll('.theme-btn[data-theme]').forEach((btn) => {
        btn.style.opacity = btn.dataset.theme === themeName ? '1' : '0.6';
    });
};

const setTheme = (themeName) => {
    document.body.classList.remove('theme-mint', 'theme-coffee', 'theme-ocean', 'theme-lavender');
    if (themeName !== 'default') document.body.classList.add(`theme-${themeName}`);
    localStorage.setItem(THEME_KEY, themeName);
    updateThemeButtonOpacity(themeName);
};

const loadTheme = () => {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'default';
    setTheme(savedTheme);
};

const bindThemeButtons = () => {
    document.querySelectorAll('.theme-btn[data-theme]').forEach((btn) => {
        btn.addEventListener('click', () => setTheme(btn.dataset.theme));
    });
};

productData = loadData();
renderTable();
loadTheme();
bindThemeButtons();

// ===== 汇总刷新控件（手动刷新 + 自动刷新） =====
let _summaryAutoTimer = null;
let _summaryAutoInterval = 2000; // 毫秒

function bindControls() {
    document.getElementById('addRowBtn')?.addEventListener('click', addRow);
    document.getElementById('deleteSpecifyRowBtn')?.addEventListener('click', deleteSpecifyRow);
    document.getElementById('calculateTotalBtn')?.addEventListener('click', calculateTotal);
    document.getElementById('deleteLastRowBtn')?.addEventListener('click', deleteLastRow);
    document.getElementById('exportBtn')?.addEventListener('click', exportData);
    document.getElementById('importFileInput')?.addEventListener('change', handleFileImport);
    document.getElementById('closeModalBtn')?.addEventListener('click', closeModal);
}

function setupSummaryControls() {
    const refreshBtn = document.getElementById('summaryRefreshBtn');
    const autoToggle = document.getElementById('summaryAutoToggle');
    if (refreshBtn) refreshBtn.addEventListener('click', () => renderSummary());
    if (!autoToggle) return;

    const enableAuto = () => {
        if (_summaryAutoTimer) clearInterval(_summaryAutoTimer);
        _summaryAutoTimer = setInterval(() => {
            renderSummary();
        }, _summaryAutoInterval);
        autoToggle.textContent = '自动刷新：开';
        autoToggle.style.opacity = '1';
    };

    const disableAuto = () => {
        if (_summaryAutoTimer) {
            clearInterval(_summaryAutoTimer);
            _summaryAutoTimer = null;
        }
        autoToggle.textContent = '自动刷新：关';
        autoToggle.style.opacity = '0.8';
    };

    autoToggle.addEventListener('click', () => {
        if (_summaryAutoTimer) disableAuto();
        else enableAuto();
    });
}

// 页面加载时显示弹窗
window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('customModal').style.display = 'flex';
    bindControls();
});

function closeModal() {
    document.getElementById('customModal').style.display = 'none';
}

// ===== 导出数据（备份） =====
const exportData = () => {
    try {
        // 获取当前数据
        const dataStr = JSON.stringify(productData, null, 2);
        // 创建 Blob 对象
        const blob = new Blob([dataStr], { type: 'application/json' });
        // 创建下载链接
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        
        // 设置文件名（包含当前日期）
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
        link.download = `记账本备份_${dateStr}.json`;
        
        // 触发下载
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // 释放 URL 对象
        URL.revokeObjectURL(url);
        
        alert('✅ 数据已导出！文件保存在你的下载文件夹中。');
    } catch (error) {
        console.error('导出失败:', error);
        alert('❌ 导出失败，请重试');
    }
};

// ===== 导入数据（恢复备份） =====
const handleFileImport = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const importedData = JSON.parse(e.target.result);
            
            // 验证数据格式（检查是否是数组，且包含必要字段）
            if (!Array.isArray(importedData)) {
                alert('❌ 文件格式错误：不是有效的数组格式');
                return;
            }
            
            const validatedData = importedData.map((item) => ({
                name: String(item.name || item.title || '').trim(),
                month: String(item.month || item.月份 || '').trim(),
                date: String(item.date || item.日期 || '').trim(),
                many: String(item.many || item.transactionType || '').trim(),
                category: String(item.category || item.类别 || '其他').trim(),
                price: String(item.price ?? item.金额 ?? '0'),
            }));

            const invalidItem = validatedData.find((item) => !item.name || !item.month || !item.date || !item.many);
            if (invalidItem) {
                alert('⚠️ 导入文件中包含不完整的记录，请检查备份文件格式。');
                return;
            }
            
            // 确认导入
            const confirmImport = confirm(`⚠️ 导入将覆盖当前所有数据！\n\n当前有 ${productData.length} 条记录\n备份文件有 ${validatedData.length} 条记录\n\n确定要导入吗？`);
            if (!confirmImport) return;
            
            // 替换数据并保存
            productData = validatedData;
            saveData(productData);
            renderTable();
            renderSummary();
            alert(`✅ 导入成功！共导入 ${validatedData.length} 条记录`);
            
            // 清空文件选择，以便下次选择同一个文件也能触发
            document.getElementById('importFileInput').value = '';
        } catch (error) {
            console.error('导入失败:', error);
            alert('❌ 导入失败：文件不是有效的 JSON 格式');
        }
    };
    
    reader.onerror = () => {
        alert('❌ 读取文件失败，请重试');
    };
    
    reader.readAsText(file);
};

setupSummaryControls();
})();
