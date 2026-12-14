/**
 * Mini-CPU Simulator - Interactive Learning Panel Module
 * 1. Addressing Modes Interactive Explorer (Immediate, Direct, Indirect, Indexed, Relative)
 * 2. ALU Flags Live Calculator & Mathematical Proofs (Z, C, S, O)
 */

import { WORD_MASK, ADDR_MASK } from './constants.js';

export class LearningPanel {
  constructor() {
    this.initAddressingModes();
    this.initFlagsCalculator();
  }

  // =========================================================================
  // 1. ADDRESSING MODES INTERACTIVE EXPLORER
  // =========================================================================
  initAddressingModes() {
    this.addressingState = {
      mode: 'direct', // 'immediate', 'direct', 'indirect', 'indexed'
      operandField: 0x064,
      ixRegister: 0x004,
      memoryPointer: 0x120,
      targetData: 0x0042
    };

    // Simulated mini-memory for visualization
    this.miniMemory = {
      0x064: 0x0120, // Pointer address
      0x068: 0x0088, // 064h + IX(4) = 068h
      0x120: 0x0055  // Indirect destination
    };
  }

  renderAddressingModesUI(container) {
    if (!container) return;

    container.innerHTML = `
      <div class="learning-section-header">
        <h3 class="section-title">
          <span class="icon">🧭</span> Addressing Modes Masterclass / Modes d'Adressage
        </h3>
        <p class="section-subtitle">
          How the CPU resolves operands from instruction bits into effective physical memory addresses (EA).
        </p>
      </div>

      <div class="modes-selector-tabs">
        <button class="mode-tab-btn active" data-mode="direct">
          <strong>Direct (Direct)</strong>
          <span>Used in Mini-CPU (M[ad])</span>
        </button>
        <button class="mode-tab-btn" data-mode="immediate">
          <strong>Immediate (Immédiat)</strong>
          <span>Operand = #value</span>
        </button>
        <button class="mode-tab-btn" data-mode="indirect">
          <strong>Indirect (Indirect)</strong>
          <span>EA = M[ad] (Pointer)</span>
        </button>
        <button class="mode-tab-btn" data-mode="indexed">
          <strong>Indexed (Indexé)</strong>
          <span>EA = ad + IX (Arrays)</span>
        </button>
      </div>

      <div class="mode-details-card" id="mode-details-display">
        <!-- Dynamically rendered -->
      </div>

      <div class="interactive-sandbox-box">
        <div class="sandbox-title">⚡ Live Addressing Sandbox & Dynamic Memory Lookup</div>
        <div class="sandbox-grid">
          <div class="sandbox-inputs">
            <div class="input-field-group">
              <label>Instruction Address Field <code>ad</code>:</label>
              <div class="input-with-hint">
                <input type="text" id="addr-input-ad" value="064h" class="mini-input">
                <span class="field-hint">Hex (e.g. 064h)</span>
              </div>
            </div>
            <div class="input-field-group" id="group-ix-input">
              <label>Index Register <code>IX</code>:</label>
              <div class="input-with-hint">
                <input type="text" id="addr-input-ix" value="004h" class="mini-input">
                <span class="field-hint">Offset for indexed mode</span>
              </div>
            </div>
            <div class="input-field-group" id="group-ptr-input">
              <label>Memory Value at <code>M[ad]</code> (Pointer):</label>
              <div class="input-with-hint">
                <input type="text" id="addr-input-ptr" value="0120h" class="mini-input">
                <span class="field-hint">Target for indirect mode</span>
              </div>
            </div>
          </div>

          <div class="sandbox-visual-result" id="sandbox-result-view">
            <!-- Dynamic Effective Address Result Card -->
          </div>
        </div>
      </div>
    `;

    this.attachAddressingEvents(container);
    this.updateAddressingDisplay();
  }

  attachAddressingEvents(container) {
    const tabs = container.querySelectorAll('.mode-tab-btn');
    tabs.forEach(btn => {
      btn.addEventListener('click', (e) => {
        tabs.forEach(t => t.classList.remove('active'));
        const targetBtn = e.currentTarget;
        targetBtn.classList.add('active');
        this.addressingState.mode = targetBtn.dataset.mode;
        this.updateAddressingDisplay();
      });
    });

    const adInput = container.querySelector('#addr-input-ad');
    const ixInput = container.querySelector('#addr-input-ix');
    const ptrInput = container.querySelector('#addr-input-ptr');

    const updateFromInputs = () => {
      this.addressingState.operandField = this.parseHexOrDec(adInput.value, 0x064);
      this.addressingState.ixRegister = this.parseHexOrDec(ixInput.value, 0x004);
      this.addressingState.memoryPointer = this.parseHexOrDec(ptrInput.value, 0x0120);
      this.updateAddressingDisplay();
    };

    if (adInput) adInput.addEventListener('input', updateFromInputs);
    if (ixInput) ixInput.addEventListener('input', updateFromInputs);
    if (ptrInput) ptrInput.addEventListener('input', updateFromInputs);
  }

  updateAddressingDisplay() {
    const mode = this.addressingState.mode;
    const detailsContainer = document.getElementById('mode-details-display');
    const resultContainer = document.getElementById('sandbox-result-view');
    const ixGroup = document.getElementById('group-ix-input');
    const ptrGroup = document.getElementById('group-ptr-input');

    if (ixGroup) ixGroup.style.display = (mode === 'indexed') ? 'block' : 'none';
    if (ptrGroup) ptrGroup.style.display = (mode === 'indirect') ? 'block' : 'none';

    const ad = this.addressingState.operandField & ADDR_MASK;
    const ix = this.addressingState.ixRegister & ADDR_MASK;
    const ptr = this.addressingState.memoryPointer & ADDR_MASK;

    let ea = 0;
    let operandVal = 0;
    let mathFormula = '';
    let memoryAccesses = 1;
    let descriptionText = '';

    switch (mode) {
      case 'direct':
        ea = ad;
        operandVal = 0x0005; // Sample stored value
        mathFormula = `EA = ad = ${this.toHex12(ad)}`;
        memoryAccesses = 1;
        descriptionText = `
          <strong>Direct Addressing (Adressage Direct):</strong> The operand field of the instruction directly contains the 12-bit physical memory address.
          <br>Used by all memory instructions in the Mini-CPU (<code>LOAD 064h</code>, <code>ADD 065h</code>, etc.).
          <br><strong>Memory Accesses:</strong> 1 cycle (Fetch instruction + 1 read from RAM at address <code>${this.toHex12(ea)}</code>).
        `;
        break;

      case 'immediate':
        ea = null;
        operandVal = ad; // Operand IS the address field
        mathFormula = `Operand = ad = ${this.toHex16(ad)} (${ad})`;
        memoryAccesses = 0;
        descriptionText = `
          <strong>Immediate Addressing (Adressage Immédiat):</strong> The address field contains the actual operand value rather than a memory address (e.g. <code>LOAD #5</code>).
          <br><strong>Advantage:</strong> Fastest execution; 0 additional memory cycles needed after fetch.
          <br><strong>Limitation:</strong> Operand size is constrained to the 12-bit address field width.
        `;
        break;

      case 'indirect':
        ea = ptr;
        operandVal = 0x0042;
        mathFormula = `EA = M[ad] = M[${this.toHex12(ad)}] = ${this.toHex12(ptr)}`;
        memoryAccesses = 2;
        descriptionText = `
          <strong>Indirect Addressing (Adressage Indirect):</strong> The address field points to a memory word that holds the <em>pointer</em> to the final operand.
          <br>Essential for implementing pointers, dynamic data structures, and subroutine return addresses.
          <br><strong>Memory Accesses:</strong> 2 cycles (Read pointer from <code>${this.toHex12(ad)}</code>, then read operand from <code>${this.toHex12(ptr)}</code>).
        `;
        break;

      case 'indexed':
        ea = (ad + ix) & ADDR_MASK;
        operandVal = 0x0088;
        mathFormula = `EA = ad + IX = ${this.toHex12(ad)} + ${this.toHex12(ix)} = ${this.toHex12(ea)}`;
        memoryAccesses = 1;
        descriptionText = `
          <strong>Indexed Addressing (Adressage Indexé):</strong> The Effective Address is computed by adding an Index Register (<code>IX</code>) to the base address <code>ad</code>.
          <br>Extremely efficient for iterating through arrays, vectors, and memory tables without rewriting instructions.
          <br><strong>Effective Address:</strong> <code>${this.toHex12(ad)} + ${ix} = ${this.toHex12(ea)}</code>.
        `;
        break;
    }

    if (detailsContainer) {
      detailsContainer.innerHTML = `
        <div class="mode-info-header">
          <span class="mode-badge-pill">${mode.toUpperCase()} MODE</span>
          <span class="memory-cycles-badge">Memory Cycles: ${memoryAccesses} read(s)</span>
        </div>
        <p class="mode-desc-paragraph">${descriptionText}</p>
        <div class="formula-box">
          <span class="formula-label">Effective Address Formula:</span>
          <span class="formula-code">${mathFormula}</span>
        </div>
      `;
    }

    if (resultContainer) {
      resultContainer.innerHTML = `
        <div class="ea-result-card">
          <div class="ea-metric">
            <span class="ea-metric-title">Effective Address (EA):</span>
            <span class="ea-metric-value">${ea !== null ? this.toHex12(ea) : 'None (Immediate)'}</span>
          </div>
          <div class="ea-pathway">
            <div class="path-step">
              <span class="step-label">Instruction Field:</span>
              <span class="step-value">ad = ${this.toHex12(ad)}</span>
            </div>
            <div class="path-arrow">➔</div>
            ${mode === 'indexed' ? `
              <div class="path-step">
                <span class="step-label">Add IX (${ix}):</span>
                <span class="step-value">+ ${this.toHex12(ix)}</span>
              </div>
              <div class="path-arrow">➔</div>
            ` : ''}
            ${mode === 'indirect' ? `
              <div class="path-step">
                <span class="step-label">Lookup Pointer:</span>
                <span class="step-value">M[${this.toHex12(ad)}] = ${this.toHex12(ptr)}</span>
              </div>
              <div class="path-arrow">➔</div>
            ` : ''}
            <div class="path-step highlight">
              <span class="step-label">Resolved Target:</span>
              <span class="step-value">${ea !== null ? `M[${this.toHex12(ea)}]` : `Immediate: ${ad}`}</span>
            </div>
          </div>
        </div>
      `;
    }
  }

  // =========================================================================
  // 2. ALU STATUS FLAGS LIVE CALCULATOR & DEEP DIVE
  // =========================================================================
  initFlagsCalculator() {
    this.flagsCalcState = {
      valA: 0x7FFF, // +32767
      valB: 0x0001, // +1
      op: 'ADD'     // 'ADD' or 'SUB'
    };
  }

  renderFlagsCalculatorUI(container) {
    if (!container) return;

    container.innerHTML = `
      <div class="learning-section-header">
        <h3 class="section-title">
          <span class="icon">🧮</span> ALU Status Flags Interactive Calculator (Z, C, S, O)
        </h3>
        <p class="section-subtitle">
          Test any 16-bit operation, inspect bit-by-bit binary carry propagation, and understand the formal logic behind each condition code.
        </p>
      </div>

      <div class="calc-presets-bar">
        <span class="presets-label">Academic Scenarios:</span>
        <button class="preset-pill-btn" data-a="7FFFh" data-b="0001h" data-op="ADD">
          Signed Overflow (7FFFh + 1)
        </button>
        <button class="preset-pill-btn" data-a="FFFFh" data-b="0001h" data-op="ADD">
          Carry Out & Zero (FFFFh + 1)
        </button>
        <button class="preset-pill-btn" data-a="0005h" data-b="0005h" data-op="SUB">
          Equality & Zero (5 - 5)
        </button>
        <button class="preset-pill-btn" data-a="0003h" data-b="0005h" data-op="SUB">
          Borrow / Negative (3 - 5)
        </button>
        <button class="preset-pill-btn" data-a="8000h" data-b="0001h" data-op="SUB">
          Negative Underflow (8000h - 1)
        </button>
      </div>

      <div class="alu-calc-grid">
        <!-- Input controls -->
        <div class="alu-inputs-panel">
          <div class="calc-input-row">
            <label>Operand A (Accumulator):</label>
            <div class="input-dual">
              <input type="text" id="calc-input-a" value="7FFFh" class="calc-input">
              <span class="input-sync-badge" id="calc-a-dec">32767</span>
            </div>
          </div>

          <div class="calc-op-selector">
            <label>Operation:</label>
            <div class="op-button-group">
              <button class="op-btn active" data-op="ADD">ADD (+)</button>
              <button class="op-btn" data-op="SUB">SUB (−)</button>
            </div>
          </div>

          <div class="calc-input-row">
            <label>Operand B (Memory / DR):</label>
            <div class="input-dual">
              <input type="text" id="calc-input-b" value="0001h" class="calc-input">
              <span class="input-sync-badge" id="calc-b-dec">1</span>
            </div>
          </div>
        </div>

        <!-- Binary Bitwise Breakdown -->
        <div class="alu-binary-visualizer" id="alu-binary-display">
          <!-- Dynamically populated bit table -->
        </div>
      </div>

      <!-- Live Flags Output Cards -->
      <div class="flags-dashboard-cards" id="flags-result-cards">
        <!-- Rendered dynamically -->
      </div>

      <!-- Academic Rules Reference -->
      <div class="flags-reference-table">
        <h4 class="ref-title">📚 Academic Flag Computation Reference Rules</h4>
        <div class="ref-grid">
          <div class="ref-card">
            <div class="ref-header">
              <span class="flag-letter flag-z">Z</span>
              <strong>Zero Flag</strong>
            </div>
            <p><strong>Equation:</strong> <code>Z = 1 ⟺ Result == 0000h</code></p>
            <p class="ref-desc">Indicates if the 16-bit ALU output is all zeros. Used for equality branching (<code>JZ</code>).</p>
          </div>

          <div class="ref-card">
            <div class="ref-header">
              <span class="flag-letter flag-c">C</span>
              <strong>Carry / Borrow Flag</strong>
            </div>
            <p><strong>Equation:</strong> <code>ADD: CarryOut₁₅</code> | <code>SUB: Borrow (A &lt; B)</code></p>
            <p class="ref-desc">For unsigned arithmetic. Indicates carry exceeding 16 bits in ADD, or borrow required in SUB.</p>
          </div>

          <div class="ref-card">
            <div class="ref-header">
              <span class="flag-letter flag-s">S</span>
              <strong>Sign / Negative Flag</strong>
            </div>
            <p><strong>Equation:</strong> <code>S = Result[15] (MSB)</code></p>
            <p class="ref-desc">Direct copy of bit 15. In 2's complement signed format, 1 represents negative and 0 represents positive.</p>
          </div>

          <div class="ref-card">
            <div class="ref-header">
              <span class="flag-letter flag-o">O</span>
              <strong>Overflow Flag (V)</strong>
            </div>
            <p><strong>Equation:</strong> <code>ADD: (A₁₅ = B₁₅) ∧ (R₁₅ ≠ A₁₅)</code></p>
            <p class="ref-desc">Detects signed 2's complement overflow when addition of two like-signs yields an erroneous opposite sign.</p>
          </div>
        </div>
      </div>
    `;

    this.attachFlagsCalcEvents(container);
    this.updateFlagsCalcDisplay();
  }

  attachFlagsCalcEvents(container) {
    const inputA = container.querySelector('#calc-input-a');
    const inputB = container.querySelector('#calc-input-b');
    const opBtns = container.querySelectorAll('.op-btn');
    const presets = container.querySelectorAll('.preset-pill-btn');

    const update = () => {
      this.flagsCalcState.valA = this.parseHexOrDec(inputA.value, 0);
      this.flagsCalcState.valB = this.parseHexOrDec(inputB.value, 0);
      this.updateFlagsCalcDisplay();
    };

    if (inputA) inputA.addEventListener('input', update);
    if (inputB) inputB.addEventListener('input', update);

    opBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        opBtns.forEach(b => b.classList.remove('active'));
        const target = e.currentTarget;
        target.classList.add('active');
        this.flagsCalcState.op = target.dataset.op;
        this.updateFlagsCalcDisplay();
      });
    });

    presets.forEach(p => {
      p.addEventListener('click', (e) => {
        const btn = e.currentTarget;
        inputA.value = btn.dataset.a;
        inputB.value = btn.dataset.b;
        this.flagsCalcState.op = btn.dataset.op;
        opBtns.forEach(b => {
          b.classList.toggle('active', b.dataset.op === btn.dataset.op);
        });
        update();
      });
    });
  }

  updateFlagsCalcDisplay() {
    const a = this.flagsCalcState.valA & WORD_MASK;
    const b = this.flagsCalcState.valB & WORD_MASK;
    const op = this.flagsCalcState.op;

    const decABadge = document.getElementById('calc-a-dec');
    const decBBadge = document.getElementById('calc-b-dec');
    if (decABadge) decABadge.textContent = `Signed: ${this.toSigned16(a)} | Unsigned: ${a}`;
    if (decBBadge) decBBadge.textContent = `Signed: ${this.toSigned16(b)} | Unsigned: ${b}`;

    // Perform computation
    let rawResult = 0;
    let result = 0;
    let carryBits = new Array(17).fill(0);
    let z = 0, c = 0, s = 0, o = 0;

    const signA = (a >> 15) & 1;
    const signB = (b >> 15) & 1;

    if (op === 'ADD') {
      rawResult = a + b;
      result = rawResult & WORD_MASK;

      // Ripple carry simulation
      let carry = 0;
      for (let i = 0; i < 16; i++) {
        const bitA = (a >> i) & 1;
        const bitB = (b >> i) & 1;
        const sum = bitA + bitB + carry;
        carry = sum > 1 ? 1 : 0;
        carryBits[i + 1] = carry;
      }

      z = (result === 0) ? 1 : 0;
      s = ((result & 0x8000) !== 0) ? 1 : 0;
      c = (rawResult > 0xFFFF) ? 1 : 0;
      o = (signA === signB && ((result >> 15) & 1) !== signA) ? 1 : 0;
    } else {
      // SUB: A - B
      rawResult = a - b;
      result = (rawResult & WORD_MASK) >>> 0;

      z = (result === 0) ? 1 : 0;
      s = ((result & 0x8000) !== 0) ? 1 : 0;
      c = (a < b) ? 1 : 0; // Borrow
      o = (signA !== signB && ((result >> 15) & 1) !== signA) ? 1 : 0;
    }

    const signR = (result >> 15) & 1;

    // Render Binary Display
    const binDisplay = document.getElementById('alu-binary-display');
    if (binDisplay) {
      binDisplay.innerHTML = `
        <div class="binary-board">
          <div class="bin-row header-row">
            <span class="bin-label">Bit:</span>
            <div class="bits-grid">
              ${Array.from({ length: 16 }, (_, i) => 15 - i).map(bit => `
                <span class="bit-index ${bit === 15 ? 'msb-idx' : ''}">${bit}</span>
              `).join('')}
            </div>
          </div>

          <div class="bin-row carry-row">
            <span class="bin-label">Carries:</span>
            <div class="bits-grid">
              ${Array.from({ length: 16 }, (_, i) => 15 - i).map(bit => `
                <span class="bit-cell carry-cell ${carryBits[bit + 1] ? 'carry-active' : ''}">
                  ${carryBits[bit + 1] || 0}
                </span>
              `).join('')}
            </div>
          </div>

          <div class="bin-row">
            <span class="bin-label">Op A:</span>
            <div class="bits-grid">
              ${this.toBitCells(a, 15)}
            </div>
          </div>

          <div class="bin-row">
            <span class="bin-label">${op === 'ADD' ? '+' : '−'} Op B:</span>
            <div class="bits-grid">
              ${this.toBitCells(b, 15)}
            </div>
          </div>

          <div class="bin-divider-line"></div>

          <div class="bin-row result-row">
            <span class="bin-label">Result:</span>
            <div class="bits-grid">
              ${this.toBitCells(result, 15, true)}
            </div>
          </div>
        </div>

        <div class="result-summary-bar">
          <span><strong>Hex:</strong> ${this.toHex16(result)}</span>
          <span><strong>Unsigned Dec:</strong> ${result}</span>
          <span><strong>Signed Dec:</strong> ${this.toSigned16(result)}</span>
        </div>
      `;
    }

    // Render Flags Cards
    const cardsContainer = document.getElementById('flags-result-cards');
    if (cardsContainer) {
      cardsContainer.innerHTML = `
        <div class="flag-outcome-card ${z ? 'flag-set' : 'flag-clear'}">
          <div class="flag-chip">Z = ${z}</div>
          <div class="flag-name">Zero</div>
          <p class="flag-reason">
            ${z ? '✅ Output is exactly 0000h (Zero).' : '❌ Output is non-zero.'}
          </p>
        </div>

        <div class="flag-outcome-card ${c ? 'flag-set' : 'flag-clear'}">
          <div class="flag-chip">C = ${c}</div>
          <div class="flag-name">${op === 'ADD' ? 'Carry Out' : 'Borrow'}</div>
          <p class="flag-reason">
            ${op === 'ADD'
              ? (c ? '⚠️ Sum exceeded 16 bits (> FFFFh).' : 'No unsigned carry.')
              : (c ? '⚠️ Operand A was smaller than B (Borrow needed).' : 'No borrow occurred.')}
          </p>
        </div>

        <div class="flag-outcome-card ${s ? 'flag-set' : 'flag-clear'}">
          <div class="flag-chip">S = ${s}</div>
          <div class="flag-name">Sign (Negative)</div>
          <p class="flag-reason">
            ${s ? '⚠️ Bit 15 is 1 (Negative in 2\'s complement).' : 'Bit 15 is 0 (Positive in 2\'s complement).'}
          </p>
        </div>

        <div class="flag-outcome-card ${o ? 'flag-set-warn' : 'flag-clear'}">
          <div class="flag-chip">O = ${o}</div>
          <div class="flag-name">Signed Overflow</div>
          <p class="flag-reason">
            ${o
              ? (op === 'ADD'
                ? `🚨 Two ${signA === 0 ? 'positive' : 'negative'} numbers added to form a ${signR === 1 ? 'negative' : 'positive'} number!`
                : `🚨 Subtracting ${signB === 0 ? 'positive' : 'negative'} from ${signA === 0 ? 'positive' : 'negative'} produced a flipped sign!`)
              : '✅ Mathematical result fits inside 16-bit signed range [-32768, +32767].'}
          </p>
        </div>
      `;
    }
  }

  toBitCells(val, msbIdx = 15, isResult = false) {
    let html = '';
    for (let bit = msbIdx; bit >= 0; bit--) {
      const bitVal = (val >> bit) & 1;
      const isMsb = (bit === msbIdx);
      const isNibbleBorder = (bit % 4 === 0 && bit !== 0);
      html += `
        <span class="bit-cell ${bitVal ? 'bit-one' : 'bit-zero'} ${isMsb ? 'bit-msb' : ''} ${isNibbleBorder ? 'nibble-sep' : ''} ${isResult ? 'result-bit' : ''}">
          ${bitVal}
        </span>
      `;
    }
    return html;
  }

  parseHexOrDec(str, fallback = 0) {
    if (!str) return fallback;
    const s = str.trim();
    if (/^[0-9A-Fa-f]+[hH]$/.test(s)) {
      return parseInt(s.slice(0, -1), 16);
    }
    if (/^0[xX][0-9A-Fa-f]+$/.test(s)) {
      return parseInt(s.substring(2), 16);
    }
    if (/^-?[0-9]+$/.test(s)) {
      const n = parseInt(s, 10);
      return (n < 0) ? ((n + 0x10000) & WORD_MASK) : n;
    }
    return fallback;
  }

  toHex12(val) {
    return (val & ADDR_MASK).toString(16).toUpperCase().padStart(3, '0') + 'h';
  }

  toHex16(val) {
    return (val & WORD_MASK).toString(16).toUpperCase().padStart(4, '0') + 'h';
  }

  toSigned16(val) {
    const u = val & WORD_MASK;
    return (u >= 0x8000) ? (u - 0x10000) : u;
  }
}
