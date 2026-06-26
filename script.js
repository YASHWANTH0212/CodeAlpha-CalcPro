/**
 * CalcPro - Modern Responsive Calculator
 * Main Logical Script
 */

// ==========================================================================
// Application State & Configuration
// ==========================================================================
const state = {
  currentValue: '0',       // The active number/input shown on screen
  expression: '',          // The built-up formula expression
  lastAnswer: null,        // Stores the previous calculation's result
  isEvaluated: false,      // Flag to track if the current state is an output of '='
  memory: 0                // Memory register (MC, MR, M+, M-)
};

const settings = {
  theme: 'dark',           // 'dark' or 'light'
  soundEnabled: true,      // Sound click toggle
  vibrateEnabled: true,    // Haptic vibe toggle (mobile)
  scientificMode: false,   // Scientific options toggle
  historyOpen: false       // Drawer status
};

let historyLog = [];       // Holds calculation history array

// Audio Context for synthesized sound feedback
let audioCtx = null;

// DOM Elements Cache
const elements = {
  html: document.documentElement,
  displayCurrent: document.getElementById('display-current'),
  displayPrevious: document.getElementById('display-previous'),
  indicatorMemory: document.getElementById('indicator-memory'),
  indicatorSci: document.getElementById('indicator-sci'),
  exprStatus: document.getElementById('expr-status'),
  copyBtn: document.getElementById('copy-btn'),
  
  // Header controls
  soundBtn: document.getElementById('sound-btn'),
  vibeBtn: document.getElementById('vibe-btn'),
  sciToggleBtn: document.getElementById('sci-toggle-btn'),
  themeBtn: document.getElementById('theme-btn'),
  historyToggleBtn: document.getElementById('history-toggle-btn'),
  
  // Panels
  scientificPanel: document.getElementById('scientific-panel'),
  historyDrawer: document.getElementById('history-drawer'),
  historyCloseBtn: document.getElementById('history-close-btn'),
  historyContent: document.getElementById('history-content'),
  clearHistoryBtn: document.getElementById('clear-history-btn'),
  downloadHistoryBtn: document.getElementById('download-history-btn'),
  
  // Buttons
  buttons: document.querySelectorAll('.btn, .header-btn'),
  toastContainer: document.getElementById('toast-container')
};

// ==========================================================================
// Initialization & Local Storage Sync
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  loadHistory();
  setupEventListeners();
  updateDisplay();
  checkScroll();
});

// Load config preferences from local storage
function loadSettings() {
  // Theme Setup
  const savedTheme = localStorage.getItem('calcpro_theme');
  if (savedTheme) {
    settings.theme = savedTheme;
  }
  elements.html.setAttribute('data-theme', settings.theme);
  updateThemeIcon();

  // Sound Config
  const savedSound = localStorage.getItem('calcpro_sound');
  if (savedSound !== null) {
    settings.soundEnabled = savedSound === 'true';
  }
  updateControlState(elements.soundBtn, settings.soundEnabled, 'fa-volume-high', 'fa-volume-xmark');

  // Vibration Config
  const savedVibe = localStorage.getItem('calcpro_vibe');
  if (savedVibe !== null) {
    settings.vibrateEnabled = savedVibe === 'true';
  }
  updateControlState(elements.vibeBtn, settings.vibrateEnabled, 'fa-mobile-screen-button', 'fa-mobile-retro');

  // Scientific Mode Config
  const savedSci = localStorage.getItem('calcpro_sci');
  if (savedSci !== null) {
    settings.scientificMode = savedSci === 'true';
  }
  if (settings.scientificMode) {
    elements.scientificPanel.classList.remove('collapsed');
    elements.sciToggleBtn.classList.add('active');
    elements.indicatorSci.classList.remove('hidden');
  } else {
    elements.scientificPanel.classList.add('collapsed');
    elements.sciToggleBtn.classList.remove('active');
    elements.indicatorSci.classList.add('hidden');
  }

  // Memory Status Setup
  const savedMemory = localStorage.getItem('calcpro_memory');
  if (savedMemory) {
    state.memory = parseFloat(savedMemory) || 0;
    toggleMemoryIndicator();
  }
}

// Load calculation history log from local storage
function loadHistory() {
  const savedHistory = localStorage.getItem('calcpro_history');
  if (savedHistory) {
    try {
      historyLog = JSON.parse(savedHistory);
      renderHistory();
    } catch (e) {
      historyLog = [];
    }
  }
}

// Write history items to local storage
function saveHistory() {
  localStorage.setItem('calcpro_history', JSON.stringify(historyLog));
  renderHistory();
}

// ==========================================================================
// Sound Synthesis & Vibration Feedback
// ==========================================================================
function playClickSound(type) {
  if (!settings.soundEnabled) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    // Customize frequency per key category for sensory differences
    if (type === 'number') {
      osc.frequency.setValueAtTime(620, audioCtx.currentTime); // Quick treble click
      gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime);
    } else if (type === 'operator') {
      osc.frequency.setValueAtTime(460, audioCtx.currentTime); // Midrange click
      gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
    } else if (type === 'equals') {
      osc.frequency.setValueAtTime(320, audioCtx.currentTime); // Deeper tone
      gainNode.gain.setValueAtTime(0.06, audioCtx.currentTime);
    } else {
      osc.frequency.setValueAtTime(520, audioCtx.currentTime); // Standard
      gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime);
    }
    
    osc.type = 'sine';
    // Very fast logarithmic decay
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.08);
  } catch (e) {
    console.warn("Dynamic sound could not play:", e);
  }
}

function triggerVibration() {
  if (!settings.vibrateEnabled) return;
  if ('vibrate' in navigator) {
    navigator.vibrate(10); // Standard brief 10ms haptic tap
  }
}

// ==========================================================================
// Expression Evaluation Engine (No eval())
// ==========================================================================

// Tokenize standard arithmetic string
function tokenize(str) {
  // Translate visual multipliers to evaluator symbols
  str = str.replace(/×/g, '*').replace(/÷/g, '/').replace(/mod/i, '%');
  const tokens = [];
  let i = 0;
  
  while (i < str.length) {
    let char = str[i];
    
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    
    // Identify Float and Int numbers
    if (/[0-9.]/.test(char)) {
      let numberStr = '';
      while (i < str.length && /[0-9.]/.test(str[i])) {
        numberStr += str[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: parseFloat(numberStr) });
      continue;
    }
    
    // Operators list
    if (['+', '-', '*', '/', '%', '^'].includes(char)) {
      // Unary sign check (negative values e.g. -5 + -3)
      if (char === '-') {
        const prevToken = tokens[tokens.length - 1];
        // If minus is the first character or follows another operator, it is a unary negative prefix
        if (!prevToken || prevToken.type === 'OPERATOR') {
          let j = i + 1;
          while (j < str.length && /\s/.test(str[j])) {
            j++;
          }
          if (j < str.length && /[0-9.]/.test(str[j])) {
            let numberStr = '-';
            i = j;
            while (i < str.length && /[0-9.]/.test(str[i])) {
              numberStr += str[i];
              i++;
            }
            tokens.push({ type: 'NUMBER', value: parseFloat(numberStr) });
            continue;
          }
        }
      }
      
      tokens.push({ type: 'OPERATOR', value: char });
      i++;
      continue;
    }
    
    throw new Error('Invalid character: ' + char);
  }
  return tokens;
}

// Evaluate visual expressions via Shunting-Yard parser
function evaluateExpression(exprString) {
  try {
    const tokens = tokenize(exprString);
    if (tokens.length === 0) return 0;
    
    // BODMAS operators priority
    const precedence = {
      '+': 1,
      '-': 1,
      '*': 2,
      '/': 2,
      '%': 2,
      '^': 3
    };
    
    const associativity = {
      '+': 'L',
      '-': 'L',
      '*': 'L',
      '/': 'L',
      '%': 'L',
      '^': 'R' // Right associative for power calculations
    };
    
    const outputQueue = [];
    const operatorStack = [];
    
    for (const token of tokens) {
      if (token.type === 'NUMBER') {
        outputQueue.push(token);
      } else if (token.type === 'OPERATOR') {
        const o1 = token.value;
        let o2 = operatorStack[operatorStack.length - 1];
        
        while (
          o2 && 
          o2.type === 'OPERATOR' &&
          (
            (associativity[o1] === 'L' && precedence[o1] <= precedence[o2.value]) ||
            (associativity[o1] === 'R' && precedence[o1] < precedence[o2.value])
          )
        ) {
          outputQueue.push(operatorStack.pop());
          o2 = operatorStack[operatorStack.length - 1];
        }
        operatorStack.push(token);
      }
    }
    
    while (operatorStack.length > 0) {
      outputQueue.push(operatorStack.pop());
    }
    
    // Evaluate generated postfix tokens
    const evalStack = [];
    for (const token of outputQueue) {
      if (token.type === 'NUMBER') {
        evalStack.push(token.value);
      } else if (token.type === 'OPERATOR') {
        if (evalStack.length < 2) {
          throw new Error('Malformed expression syntax');
        }
        const b = evalStack.pop();
        const a = evalStack.pop();
        let res;
        switch (token.value) {
          case '+': res = a + b; break;
          case '-': res = a - b; break;
          case '*': res = a * b; break;
          case '/': 
            if (b === 0) throw new Error('DivideByZero');
            res = a / b; 
            break;
          case '%': res = a % b; break;
          case '^': res = Math.pow(a, b); break;
          default: throw new Error('Unknown operator type');
        }
        evalStack.push(res);
      }
    }
    
    if (evalStack.length !== 1) {
      throw new Error('Calculation unresolved');
    }
    
    return evalStack[0];
  } catch (err) {
    if (err.message === 'DivideByZero') {
      return 'Cannot divide by zero';
    }
    return 'Invalid Format';
  }
}

// Float precision trimmer
function formatResult(value) {
  if (typeof value === 'string') return value; // Already holds error description
  if (isNaN(value) || !isFinite(value)) {
    return 'Error';
  }
  
  // Resolve floating point quirks (e.g. 0.1 + 0.2)
  let result = parseFloat(value.toFixed(10));
  
  // Force scientific display notation for limits
  if (Math.abs(result) > 1e12 || (Math.abs(result) < 1e-7 && result !== 0)) {
    return result.toExponential(6);
  }
  
  return result.toString();
}

// ==========================================================================
// Calculator Core Logic Actions
// ==========================================================================

function handleNumber(num) {
  playClickSound('number');
  triggerVibration();

  if (state.isEvaluated) {
    state.currentValue = num === '.' ? '0.' : num;
    state.isEvaluated = false;
  } else {
    if (state.currentValue === '0' && num !== '.') {
      state.currentValue = num;
    } else {
      // Limit numeric character input length
      if (state.currentValue.replace(/[^0-9]/g, '').length >= 16) {
        showToast('Maximum digit length reached', 'warning');
        return;
      }
      if (num === '.' && state.currentValue.includes('.')) return;
      state.currentValue += num;
    }
  }
  
  updateDisplay();
  elements.exprStatus.textContent = 'Typing...';
}

function handleOperator(op) {
  playClickSound('operator');
  triggerVibration();

  let opVisual = '';
  switch (op) {
    case 'add': opVisual = '+'; break;
    case 'subtract': opVisual = '−'; break;
    case 'multiply': opVisual = '×'; break;
    case 'divide': opVisual = '÷'; break;
    case 'power': opVisual = '^'; break;
    case 'mod': opVisual = ' mod '; break;
  }

  // If there's an error on the screen, clear before setting operator
  if (state.currentValue.includes('Error') || state.currentValue.includes('zero') || state.currentValue.includes('Format')) {
    handleClear();
    return;
  }

  if (state.isEvaluated) {
    state.expression = state.currentValue + ' ' + opVisual + ' ';
    state.isEvaluated = false;
    state.currentValue = '0';
  } else {
    // Replace last operator if user typed another without typing a number
    if (state.currentValue === '0' && state.expression.trim() !== '') {
      const trimmed = state.expression.trim();
      const lastChar = trimmed[trimmed.length - 1];
      
      if (['+', '−', '×', '÷', '^', 'd'].includes(lastChar)) {
        // Remove old operator and append new
        let endIdx = state.expression.length - 2;
        if (state.expression.endsWith(' mod ')) {
          endIdx = state.expression.length - 5;
        }
        state.expression = state.expression.substring(0, Math.max(0, endIdx)) + opVisual + ' ';
      } else {
        state.expression += state.currentValue + ' ' + opVisual + ' ';
      }
    } else {
      state.expression += state.currentValue + ' ' + opVisual + ' ';
      state.currentValue = '0';
    }
  }

  updateDisplay();
  elements.exprStatus.textContent = 'Operator Set';
}

function handleEquals() {
  if (state.isEvaluated || state.expression === '') {
    playClickSound('equals');
    triggerVibration();
    return;
  }

  const fullExpression = state.expression + state.currentValue;
  elements.exprStatus.textContent = 'Calculating...';

  // Trigger brief fade-in visual on evaluation
  elements.displayCurrent.style.opacity = '0.3';
  
  setTimeout(() => {
    const rawResult = evaluateExpression(fullExpression);
    const formatted = formatResult(rawResult);

    playClickSound('equals');
    triggerVibration();

    elements.displayPrevious.textContent = fullExpression + ' =';
    elements.displayCurrent.textContent = formatted;
    elements.displayCurrent.style.opacity = '1';
    
    // Save to history log on success
    if (formatted !== 'Error' && !formatted.includes('zero') && !formatted.includes('Format')) {
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const entry = {
        expression: fullExpression,
        result: formatted,
        timestamp: timeStr
      };
      
      historyLog.unshift(entry); // Push to beginning
      if (historyLog.length > 50) historyLog.pop(); // Keep limit of 50 logs
      saveHistory();
    }

    state.currentValue = formatted;
    state.expression = '';
    state.isEvaluated = true;
    checkScroll();
    elements.exprStatus.textContent = 'Result Ready';
  }, 120);
}

function handleClear() {
  playClickSound('operator');
  triggerVibration();

  state.currentValue = '0';
  state.expression = '';
  state.isEvaluated = false;
  
  updateDisplay();
  elements.exprStatus.textContent = 'Cleared';
}

function handleBackspace() {
  playClickSound('operator');
  triggerVibration();

  if (state.isEvaluated) {
    handleClear();
    return;
  }

  if (state.currentValue.length > 1) {
    state.currentValue = state.currentValue.slice(0, -1);
    // Remove orphan minus signs
    if (state.currentValue === '-') state.currentValue = '0';
  } else {
    state.currentValue = '0';
  }

  updateDisplay();
  elements.exprStatus.textContent = 'Digit Deleted';
}

function handlePercent() {
  playClickSound('operator');
  triggerVibration();

  if (state.currentValue.includes('Error') || state.currentValue.includes('zero') || state.currentValue.includes('Format')) return;

  const original = parseFloat(state.currentValue);
  const result = original / 100;
  state.currentValue = formatResult(result);
  
  updateDisplay();
  elements.exprStatus.textContent = 'Percentage Calculated';
}

function handleNegate() {
  playClickSound('operator');
  triggerVibration();

  if (state.currentValue === '0') return;
  if (state.currentValue.includes('Error') || state.currentValue.includes('zero') || state.currentValue.includes('Format')) return;

  if (state.currentValue.startsWith('-')) {
    state.currentValue = state.currentValue.slice(1);
  } else {
    state.currentValue = '-' + state.currentValue;
  }
  
  updateDisplay();
}

// Unary operations (Square root, squares, etc.)
function handleScientificUnary(action) {
  playClickSound('operator');
  triggerVibration();

  if (state.currentValue.includes('Error') || state.currentValue.includes('zero') || state.currentValue.includes('Format')) return;
  
  const val = parseFloat(state.currentValue);
  let res = 0;
  let desc = '';

  switch (action) {
    case 'sqrt':
      if (val < 0) {
        state.currentValue = 'Invalid Format';
        updateDisplay();
        return;
      }
      res = Math.sqrt(val);
      desc = `√(${val})`;
      break;
    case 'square':
      res = val * val;
      desc = `sqr(${val})`;
      break;
    case 'reciprocal':
      if (val === 0) {
        state.currentValue = 'Cannot divide by zero';
        updateDisplay();
        return;
      }
      res = 1 / val;
      desc = `1/(${val})`;
      break;
  }

  const formatted = formatResult(res);
  elements.displayPrevious.textContent = desc;
  state.currentValue = formatted;
  state.isEvaluated = false; // Allow standard operator chaining directly on this unary result
  updateDisplay();
  elements.exprStatus.textContent = `${action} Evaluated`;
}

// Memory functions MC, MR, M+, M-
function handleMemory(action) {
  playClickSound('operator');
  triggerVibration();

  if (state.currentValue.includes('Error') || state.currentValue.includes('zero') || state.currentValue.includes('Format')) return;

  const currentNum = parseFloat(state.currentValue) || 0;

  switch (action) {
    case 'mc':
      state.memory = 0;
      localStorage.removeItem('calcpro_memory');
      showToast('Memory Cleared', 'info');
      break;
    case 'mr':
      state.currentValue = formatResult(state.memory);
      state.isEvaluated = false;
      showToast('Memory Recalled', 'info');
      break;
    case 'm-plus':
      state.memory += currentNum;
      localStorage.setItem('calcpro_memory', state.memory.toString());
      showToast('Added to Memory', 'success');
      break;
    case 'm-minus':
      state.memory -= currentNum;
      localStorage.setItem('calcpro_memory', state.memory.toString());
      showToast('Subtracted from Memory', 'success');
      break;
  }

  toggleMemoryIndicator();
  updateDisplay();
}

function toggleMemoryIndicator() {
  if (state.memory !== 0) {
    elements.indicatorMemory.classList.remove('hidden');
  } else {
    elements.indicatorMemory.classList.add('hidden');
  }
}

// ==========================================================================
// Toast Engine
// ==========================================================================
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'warning') icon = 'fa-triangle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${icon} toast-icon"></i>
    <span>${message}</span>
  `;

  elements.toastContainer.appendChild(toast);

  // Auto clean-up after CSS animation ends (3000ms total)
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// ==========================================================================
// View Update Drivers
// ==========================================================================
function updateDisplay() {
  elements.displayPrevious.textContent = state.expression;
  elements.displayCurrent.textContent = state.currentValue;

  // Auto size logic for displays to avoid overlaps
  const len = state.currentValue.length;
  if (len > 12) {
    elements.displayCurrent.style.fontSize = '24px';
  } else if (len > 8) {
    elements.displayCurrent.style.fontSize = '30px';
  } else {
    elements.displayCurrent.style.fontSize = '40px';
  }

  checkScroll();
}

// Horizontal auto-scroll for long expressions inside wrapper
function checkScroll() {
  const currentWrapper = elements.displayCurrent.parentElement;
  if (currentWrapper) {
    currentWrapper.scrollLeft = currentWrapper.scrollWidth;
  }
}

// ==========================================================================
// Layout Controls & History Drawer Toggles
// ==========================================================================

// Close/Open theme update icons
function updateThemeIcon() {
  const icon = elements.themeBtn.querySelector('i');
  if (settings.theme === 'dark') {
    icon.className = 'fa-solid fa-sun';
    elements.themeBtn.title = 'Switch to Light Mode';
  } else {
    icon.className = 'fa-solid fa-moon';
    elements.themeBtn.title = 'Switch to Dark Mode';
  }
}

// Dynamic control headers helper
function updateControlState(btn, val, onIcon, offIcon) {
  const icon = btn.querySelector('i');
  if (val) {
    btn.classList.add('active');
    icon.className = `fa-solid ${onIcon}`;
  } else {
    btn.classList.remove('active');
    icon.className = `fa-solid ${offIcon}`;
  }
}

// Draw history log lists
function renderHistory() {
  if (historyLog.length === 0) {
    elements.historyContent.innerHTML = '<div class="empty-history-msg">No history yet</div>';
    return;
  }

  elements.historyContent.innerHTML = '';
  historyLog.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = 'history-item';
    
    div.innerHTML = `
      <div class="history-item-header">
        <span class="history-timestamp">${item.timestamp}</span>
        <div class="history-item-actions">
          <button class="history-action-btn copy-item-btn" data-index="${index}" title="Copy entry">
            <i class="fa-regular fa-copy"></i>
          </button>
        </div>
      </div>
      <div class="history-expr" data-index="${index}">${item.expression}</div>
      <div class="history-res">${item.result}</div>
    `;

    // Click on expression to load it back into standard workspace
    div.querySelector('.history-expr').addEventListener('click', (e) => {
      const idx = e.target.getAttribute('data-index');
      const hist = historyLog[idx];
      state.expression = hist.expression.split('=')[0].trim();
      state.currentValue = hist.result;
      state.isEvaluated = false;
      updateDisplay();
      showToast('Loaded expression from history', 'info');
      playClickSound('operator');
    });

    // Copy single history entry action
    div.querySelector('.copy-item-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = e.currentTarget.getAttribute('data-index');
      const hist = historyLog[idx];
      const entryText = `${hist.expression} = ${hist.result}`;
      
      navigator.clipboard.writeText(entryText).then(() => {
        showToast('History entry copied!', 'success');
      }).catch(err => {
        showToast('Failed to copy text', 'warning');
      });
      playClickSound('operator');
      triggerVibration();
    });

    elements.historyContent.appendChild(div);
  });
}

// ==========================================================================
// Event Listeners Setup
// ==========================================================================
function setupEventListeners() {
  // Bind standard layout buttons
  const gridButtons = document.querySelectorAll('.buttons-grid button, .scientific-panel button, .memory-panel button');
  gridButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Add custom visual ripple
      createRipple(e);

      const val = btn.getAttribute('data-val');
      const action = btn.getAttribute('data-action');

      if (val !== null) {
        handleNumber(val);
      } else if (action !== null) {
        if (['add', 'subtract', 'multiply', 'divide', 'power', 'mod'].includes(action)) {
          handleOperator(action);
        } else if (action === 'clear') {
          handleClear();
        } else if (action === 'backspace') {
          handleBackspace();
        } else if (action === 'percent') {
          handlePercent();
        } else if (action === 'negate') {
          handleNegate();
        } else if (action === 'equals') {
          handleEquals();
        } else if (['sqrt', 'square', 'reciprocal'].includes(action)) {
          handleScientificUnary(action);
        } else if (['mc', 'mr', 'm-plus', 'm-minus'].includes(action)) {
          handleMemory(action);
        }
      }
    });
  });

  // Display Action Copy
  elements.copyBtn.addEventListener('click', () => {
    playClickSound('operator');
    triggerVibration();
    navigator.clipboard.writeText(state.currentValue).then(() => {
      showToast('Result copied to clipboard!', 'success');
    }).catch(() => {
      showToast('Copy action failed', 'warning');
    });
  });

  // Sound Toggle Control
  elements.soundBtn.addEventListener('click', () => {
    settings.soundEnabled = !settings.soundEnabled;
    localStorage.setItem('calcpro_sound', settings.soundEnabled.toString());
    updateControlState(elements.soundBtn, settings.soundEnabled, 'fa-volume-high', 'fa-volume-xmark');
    showToast(`Click sounds ${settings.soundEnabled ? 'Enabled' : 'Disabled'}`, 'info');
    
    // Play test tick if enabled
    if (settings.soundEnabled) {
      playClickSound('operator');
    }
    triggerVibration();
  });

  // Vibration Toggle Control
  elements.vibeBtn.addEventListener('click', () => {
    settings.vibrateEnabled = !settings.vibrateEnabled;
    localStorage.setItem('calcpro_vibe', settings.vibrateEnabled.toString());
    updateControlState(elements.vibeBtn, settings.vibrateEnabled, 'fa-mobile-screen-button', 'fa-mobile-retro');
    showToast(`Haptics ${settings.vibrateEnabled ? 'Enabled' : 'Disabled'}`, 'info');
    
    // Vibe test if enabled
    if (settings.vibrateEnabled) {
      triggerVibration();
    }
    playClickSound('operator');
  });

  // Scientific Mode Toggle
  elements.sciToggleBtn.addEventListener('click', () => {
    settings.scientificMode = !settings.scientificMode;
    localStorage.setItem('calcpro_sci', settings.scientificMode.toString());
    
    playClickSound('operator');
    triggerVibration();

    if (settings.scientificMode) {
      elements.scientificPanel.classList.remove('collapsed');
      elements.sciToggleBtn.classList.add('active');
      elements.indicatorSci.classList.remove('hidden');
      showToast('Scientific Mode Enabled', 'info');
    } else {
      elements.scientificPanel.classList.add('collapsed');
      elements.sciToggleBtn.classList.remove('active');
      elements.indicatorSci.classList.add('hidden');
      showToast('Scientific Mode Disabled', 'info');
    }
  });

  // Theme Toggle Control
  elements.themeBtn.addEventListener('click', () => {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('calcpro_theme', settings.theme);
    elements.html.setAttribute('data-theme', settings.theme);
    
    playClickSound('operator');
    triggerVibration();
    updateThemeIcon();
    showToast(`Theme switched to ${settings.theme === 'dark' ? 'Dark' : 'Light'} Mode`, 'success');
  });

  // History Drawer Controls
  const toggleHistory = () => {
    settings.historyOpen = !settings.historyOpen;
    playClickSound('operator');
    triggerVibration();

    if (settings.historyOpen) {
      elements.historyDrawer.classList.remove('closed');
      elements.historyToggleBtn.classList.add('active');
    } else {
      elements.historyDrawer.classList.add('closed');
      elements.historyToggleBtn.classList.remove('active');
    }
  };

  elements.historyToggleBtn.addEventListener('click', toggleHistory);
  elements.historyCloseBtn.addEventListener('click', toggleHistory);

  // Clear History Log Event
  elements.clearHistoryBtn.addEventListener('click', () => {
    playClickSound('operator');
    triggerVibration();

    if (historyLog.length === 0) return;
    
    historyLog = [];
    saveHistory();
    showToast('Calculation history cleared', 'success');
  });

  // Export history log down to a txt file
  elements.downloadHistoryBtn.addEventListener('click', () => {
    playClickSound('operator');
    triggerVibration();

    if (historyLog.length === 0) {
      showToast('No history entries to export', 'warning');
      return;
    }

    let fileContent = '========================================\n';
    fileContent += '    CalcPro Calculation History Log\n';
    fileContent += '========================================\n\n';
    
    historyLog.forEach((item, index) => {
      fileContent += `[${item.timestamp}]  ${item.expression} = ${item.result}\n`;
    });

    fileContent += '\nGenerated on ' + new Date().toLocaleString() + '\n';

    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    link.href = url;
    link.download = 'calcpro_history.txt';
    document.body.appendChild(link);
    link.click();
    
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showToast('History exported as text file', 'success');
  });

  // Bind Keyboard listeners
  window.addEventListener('keydown', handleKeyboardInput);
}

// Add visual ripple helper
function createRipple(event) {
  const button = event.currentTarget;
  
  // Clean old ripples
  const oldRipple = button.querySelector('.btn-ripple');
  if (oldRipple) oldRipple.remove();

  const ripple = document.createElement('span');
  ripple.className = 'btn-ripple';
  
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  
  ripple.style.width = ripple.style.height = `${size}px`;
  
  // Calculate relative coordinates
  const left = event.clientX - rect.left - size / 2;
  const top = event.clientY - rect.top - size / 2;
  
  ripple.style.left = `${left}px`;
  ripple.style.top = `${top}px`;
  
  button.appendChild(ripple);
}

// ==========================================================================
// Keyboard Binding Router
// ==========================================================================
function handleKeyboardInput(e) {
  const key = e.key;
  let targetButtonSelector = null;

  // Prevent default scroll behaviors for numeric and calculator symbols
  if ([' ', 'ArrowUp', 'ArrowDown'].includes(key)) {
    // Let spacebar click focused elements or bypass
    return;
  }

  // Numbers 0-9
  if (/[0-9]/.test(key)) {
    handleNumber(key);
    targetButtonSelector = `button[data-val="${key}"]`;
  }
  // Decimal point
  else if (key === '.') {
    handleNumber('.');
    targetButtonSelector = 'button[data-val="."]';
  }
  // Standard Arithmetic Operators
  else if (key === '+') {
    handleOperator('add');
    targetButtonSelector = '#btn-add';
  }
  else if (key === '-') {
    handleOperator('subtract');
    targetButtonSelector = '#btn-subtract';
  }
  else if (key === '*') {
    handleOperator('multiply');
    targetButtonSelector = '#btn-multiply';
  }
  else if (key === '/') {
    e.preventDefault(); // Prevent standard browser search overlay triggers
    handleOperator('divide');
    targetButtonSelector = '#btn-divide';
  }
  // Modulus
  else if (key === '%') {
    handlePercent();
    targetButtonSelector = '#btn-percent';
  }
  // Equals (Enter or =)
  else if (key === 'Enter' || key === '=') {
    e.preventDefault();
    handleEquals();
    targetButtonSelector = '#btn-equals';
  }
  // Delete last element (Backspace)
  else if (key === 'Backspace') {
    handleBackspace();
    targetButtonSelector = '#btn-backspace';
  }
  // Clear all (Escape)
  else if (key === 'Escape') {
    handleClear();
    targetButtonSelector = '#btn-clear';
  }
  // Scientific keys mapping if scientific panel active
  else if (settings.scientificMode) {
    if (key.toLowerCase() === 's') { // Square root
      handleScientificUnary('sqrt');
      targetButtonSelector = 'button[data-action="sqrt"]';
    } else if (key === '^') { // Power
      handleOperator('power');
      targetButtonSelector = 'button[data-action="power"]';
    } else if (key.toLowerCase() === 'r') { // Reciprocal
      handleScientificUnary('reciprocal');
      targetButtonSelector = 'button[data-action="reciprocal"]';
    } else if (key.toLowerCase() === 'q') { // Square
      handleScientificUnary('square');
      targetButtonSelector = 'button[data-action="square"]';
    }
  }

  // Trigger visual active feedback on keyboard presses
  if (targetButtonSelector) {
    const btn = document.querySelector(targetButtonSelector);
    if (btn) {
      btn.classList.add('active-keypress');
      setTimeout(() => {
        btn.classList.remove('active-keypress');
      }, 100);
    }
  }
}
