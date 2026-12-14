/**
 * Mini-CPU Simulator - Master UI Controller
 * Manages simulation controls, DOM data-binding, memory matrix virtualization,
 * trace logging, tooltips, sound effects, and bilingual localization.
 */

import { Assembler } from './assembler.js';
import { SAMPLE_PROGRAMS } from './programs.js';
import { TERMINOLOGY, OPCODES, OPCODE_NAMES, ADDR_MASK, WORD_MASK } from './constants.js';

export class UIController {
  constructor(cpu, memory, busAnimator, learningPanel) {
    this.cpu = cpu;
    this.memory = memory;
    this.busAnimator = busAnimator;
    this.learningPanel = learningPanel;

    this.currentLanguage = 'en'; // 'en' or 'fr'
    this.isRunning = false;
    this.runTimer = null;
    this.clockSpeedMs = 500; // Default: 500ms per step
    this.stepMode = 'micro';  // 'micro' or 'instruction'
    this.soundEnabled = false;
    this.audioCtx = null;

    // Memory grid pagination/windowing
    this.memoryPageStart = 0x000;
    this.memoryPageSize = 128; // Words per page view

    this.initDOMReferences();
    this.bindEvents();
    this.initSound();
    this.initTooltipsAndInspector();
    this.loadProgramPreset(0); // Load basic arithmetic as default
    this.updateAll();
  }

  initDOMReferences() {
    // Control buttons
    this.btnMicroStep = document.getElementById('btn-micro-step');
    this.btnInstStep = document.getElementById('btn-inst-step');
    this.btnRun = document.getElementById('btn-run');
    this.btnPause = document.getElementById('btn-pause');
    this.btnReset = document.getElementById('btn-reset');
    this.speedSlider = document.getElementById('speed-slider');
    this.speedLabel = document.getElementById('speed-label');
    this.btnLangToggle = document.getElementById('btn-lang-toggle');
    this.btnSoundToggle = document.getElementById('btn-sound-toggle');

    // Architecture visual elements
    this.regPcHex = document.getElementById('reg-pc-hex');
    this.regPcDec = document.getElementById('reg-pc-dec');
    this.regRiHex = document.getElementById('reg-ri-hex');
    this.regRiMnemonic = document.getElementById('reg-ri-mnemonic');
    this.regRiOpcode = document.getElementById('reg-ri-opcode');
    this.regRiAddr = document.getElementById('reg-ri-addr');
    this.regRaHex = document.getElementById('reg-ra-hex');
    this.regDrHex = document.getElementById('reg-dr-hex');
    this.regAcHex = document.getElementById('reg-ac-hex');
    this.regAcDec = document.getElementById('reg-ac-dec');
    this.regAcBin = document.getElementById('reg-ac-bin');

    // Flags LEDs
    this.flagZ = document.getElementById('flag-z-led');
    this.flagC = document.getElementById('flag-c-led');
    this.flagS = document.getElementById('flag-s-led');
    this.flagO = document.getElementById('flag-o-led');
    this.flagsReason = document.getElementById('flags-reason-text');

    // Sequencer & T-States
    this.tStateIndicators = document.querySelectorAll('.t-state-pill');
    this.currentRtlText = document.getElementById('current-rtl-text');
    this.currentPhaseBadge = document.getElementById('current-phase-badge');
    this.cycleCountBadge = document.getElementById('cycle-count-badge');
    this.instCountBadge = document.getElementById('inst-count-badge');
    this.cpuStatusPill = document.getElementById('cpu-status-pill');

    // Decoder lines
    this.decoderLines = document.querySelectorAll('.decoder-line');

    // Editor & Assembler
    this.editorTextarea = document.getElementById('editor-source');
    this.presetSelect = document.getElementById('preset-select');
    this.btnAssemble = document.getElementById('btn-assemble');
    this.btnDisassemble = document.getElementById('btn-disassemble');
    this.editorErrors = document.getElementById('editor-errors');

    // Memory Grid
    this.memGridContainer = document.getElementById('memory-grid-body');
    this.memPageStartInput = document.getElementById('mem-page-start');
    this.btnJumpPc = document.getElementById('btn-jump-pc');
    this.btnJumpRa = document.getElementById('btn-jump-ra');
    this.btnJump064 = document.getElementById('btn-jump-064');
    this.btnMemPrev = document.getElementById('btn-mem-prev');
    this.btnMemNext = document.getElementById('btn-mem-next');
    this.btnClearMem = document.getElementById('btn-clear-mem');

    // Trace Table
    this.traceTbody = document.getElementById('trace-table-body');
    this.btnClearTrace = document.getElementById('btn-clear-trace');
    this.btnExportTrace = document.getElementById('btn-export-trace');

    // Tooltip & Modal
    this.dynamicTooltip = document.getElementById('dynamic-tooltip');
    this.tooltipTitle = document.getElementById('tooltip-title');
    this.tooltipMeta = document.getElementById('tooltip-meta');
    this.tooltipVal = document.getElementById('tooltip-val');
    this.tooltipAct = document.getElementById('tooltip-act');
    this.inspectorModal = document.getElementById('inspector-modal');
    this.modalCompTitle = document.getElementById('modal-comp-title');
    this.modalCompBody = document.getElementById('modal-comp-body');
    this.modalBtnClose = document.getElementById('modal-btn-close');
  }

  bindEvents() {
    // Stepping controls
    this.btnMicroStep.addEventListener('click', () => {
      this.pause();
      this.cpu.stepMicro();
      this.playSound('step');
      this.updateAll();
    });

    this.btnInstStep.addEventListener('click', () => {
      this.pause();
      this.cpu.stepInstruction();
      this.playSound('inst');
      this.updateAll();
    });

    this.btnRun.addEventListener('click', () => {
      this.run();
    });

    this.btnPause.addEventListener('click', () => {
      this.pause();
    });

    this.btnReset.addEventListener('click', () => {
      this.pause();
      this.cpu.reset(true); // Keep memory loaded
      this.playSound('reset');
      this.updateAll();
    });

    // Speed slider
    this.speedSlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      // Map 1-100 to 1000ms - 30ms
      this.clockSpeedMs = Math.round(1000 / val);
      this.speedLabel.textContent = `${(val / 10).toFixed(1)} Hz (${this.clockSpeedMs}ms)`;
      if (this.isRunning) {
        this.pause();
        this.run();
      }
    });

    // Language toggle
    this.btnLangToggle.addEventListener('click', () => {
      this.toggleLanguage();
    });

    // Sound toggle
    this.btnSoundToggle.addEventListener('click', () => {
      this.soundEnabled = !this.soundEnabled;
      this.btnSoundToggle.classList.toggle('active', this.soundEnabled);
      this.btnSoundToggle.textContent = this.soundEnabled ? '🔊 Audio ON' : '🔈 Audio OFF';
    });

    // Presets
    this.presetSelect.addEventListener('change', (e) => {
      this.loadProgramPreset(parseInt(e.target.value, 10));
    });

    // Assemble button
    this.btnAssemble.addEventListener('click', () => {
      this.assembleAndLoad();
    });

    // Disassemble button
    this.btnDisassemble.addEventListener('click', () => {
      this.disassembleMemory();
    });

    // Memory navigation
    this.memPageStartInput.addEventListener('change', (e) => {
      const parsed = Assembler.parseNumber(e.target.value);
      if (parsed !== null) {
        this.memoryPageStart = Math.max(0, Math.min(4096 - this.memoryPageSize, parsed));
        this.renderMemoryGrid();
      }
    });

    this.btnMemPrev.addEventListener('click', () => {
      this.memoryPageStart = Math.max(0, this.memoryPageStart - this.memoryPageSize);
      this.memPageStartInput.value = this.cpu.toHex12(this.memoryPageStart);
      this.renderMemoryGrid();
    });

    this.btnMemNext.addEventListener('click', () => {
      this.memoryPageStart = Math.min(4096 - this.memoryPageSize, this.memoryPageStart + this.memoryPageSize);
      this.memPageStartInput.value = this.cpu.toHex12(this.memoryPageStart);
      this.renderMemoryGrid();
    });

    this.btnJumpPc.addEventListener('click', () => {
      this.jumpMemoryTo(this.cpu.pc);
    });

    this.btnJumpRa.addEventListener('click', () => {
      this.jumpMemoryTo(this.cpu.ra);
    });

    this.btnJump064.addEventListener('click', () => {
      this.jumpMemoryTo(0x064);
    });

    this.btnClearMem.addEventListener('click', () => {
      if (confirm(this.currentLanguage === 'fr' ? 'Effacer toute la mémoire RAM ?' : 'Clear all RAM memory?')) {
        this.memory.clear();
        this.cpu.reset(true);
        this.updateAll();
      }
    });

    // Trace controls
    this.btnClearTrace.addEventListener('click', () => {
      this.cpu.clearTrace();
      this.renderTraceTable();
    });

    this.btnExportTrace.addEventListener('click', () => {
      this.exportTraceCSV();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      // Ignore if user is typing in code editor or inputs
      if (['TEXTAREA', 'INPUT'].includes(e.target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.btnMicroStep.click();
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        this.btnInstStep.click();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (this.isRunning) this.pause();
        else this.run();
      } else if (e.key === 'Escape') {
        this.pause();
      }
    });

    // Hook CPU listener
    this.cpu.subscribe(({ event, data }) => {
      this.updateRegisters();
      this.updateSequencer();
      this.updateDecoder();
      this.updateTrace();
      this.busAnimator.setBusState(this.cpu.busState);
    });

    // Hook Memory listener
    this.memory.subscribe(({ event, address }) => {
      this.renderMemoryGrid();
    });
  }

  jumpMemoryTo(address) {
    this.memoryPageStart = Math.max(0, Math.floor(address / 16) * 16);
    this.memPageStartInput.value = this.cpu.toHex12(this.memoryPageStart);
    this.renderMemoryGrid();
  }

  run() {
    if (this.cpu.isHalted) {
      this.cpu.reset(true);
    }

    this.isRunning = true;
    this.btnRun.classList.add('hidden');
    this.btnPause.classList.remove('hidden');

    const stepLoop = () => {
      if (!this.isRunning) return;

      const res = this.cpu.stepMicro();
      this.updateAll();

      if (res.halted) {
        this.pause();
        this.playSound('halt');
        return;
      }

      this.runTimer = setTimeout(stepLoop, this.clockSpeedMs);
    };

    stepLoop();
  }

  pause() {
    this.isRunning = false;
    clearTimeout(this.runTimer);
    this.btnRun.classList.remove('hidden');
    this.btnPause.classList.add('hidden');
  }

  assembleAndLoad() {
    const source = this.editorTextarea.value;
    const result = Assembler.assemble(source);

    if (!result.success) {
      this.editorErrors.innerHTML = result.errors.map(err => `
        <div class="error-item">⚠️ Line ${err.line}: ${err.message}</div>
      `).join('');
      this.editorErrors.classList.remove('hidden');
      return;
    }

    this.editorErrors.classList.add('hidden');

    // Load assembled words into memory
    this.memory.clear();
    for (const [addr, word] of result.words.entries()) {
      this.memory.set(addr, word);
    }

    // Reset CPU
    this.cpu.reset(true);
    this.updateAll();
    this.jumpMemoryTo(0x000);

    // Alert toast
    this.showToast(
      this.currentLanguage === 'fr'
        ? `✅ Programme assemblé avec succès (${result.words.size} mots chargés en RAM)`
        : `✅ Program assembled successfully (${result.words.size} words loaded into RAM)`
    );
  }

  disassembleMemory() {
    const dis = Assembler.disassembleRange(this.memory, 0, 32);
    let out = '; ============================================\n';
    out += '; Disassembled Memory (000h - 01Fh)\n';
    out += '; ============================================\n';

    for (const item of dis) {
      if (item.word !== 0) {
        out += `${item.addressHex.padEnd(6)}: ${item.wordHex.padEnd(8)} ; ${item.text}\n`;
      }
    }

    this.editorTextarea.value = out;
    this.showToast('Disassembly loaded into editor');
  }

  loadProgramPreset(index) {
    const prog = SAMPLE_PROGRAMS[index];
    if (!prog) return;

    this.editorTextarea.value = prog.source;
    this.editorErrors.classList.add('hidden');
    this.assembleAndLoad();
  }

  updateAll() {
    this.updateRegisters();
    this.updateSequencer();
    this.updateDecoder();
    this.renderMemoryGrid();
    this.renderTraceTable();
    this.busAnimator.setBusState(this.cpu.busState);
  }

  updateRegisters() {
    // PC
    this.regPcHex.textContent = this.cpu.toHex12(this.cpu.pc);
    this.regPcDec.textContent = `${this.cpu.pc}`;

    // RI
    this.regRiHex.textContent = this.cpu.toHex16(this.cpu.ri);
    const opcode = (this.cpu.ri >> 12) & 0xF;
    const addr = this.cpu.ri & ADDR_MASK;
    this.regRiOpcode.textContent = `${opcode.toString(16).toUpperCase()}h (${OPCODE_NAMES[opcode] || '?'})`;
    this.regRiAddr.textContent = this.cpu.toHex12(addr);
    this.regRiMnemonic.textContent = `${OPCODE_NAMES[opcode] || 'DATA'} ${this.cpu.toHex12(addr)}`;

    // RA & DR
    this.regRaHex.textContent = this.cpu.toHex12(this.cpu.ra);
    this.regDrHex.textContent = this.cpu.toHex16(this.cpu.dr);

    // AC
    this.regAcHex.textContent = this.cpu.toHex16(this.cpu.ac);
    this.regAcDec.textContent = `Signed: ${this.cpu.toSigned16(this.cpu.ac)} | Uns: ${this.cpu.ac}`;
    this.regAcBin.textContent = this.cpu.toBin16(this.cpu.ac);

    // Flags
    this.flagZ.classList.toggle('active', this.cpu.flags.z === 1);
    this.flagC.classList.toggle('active', this.cpu.flags.c === 1);
    this.flagS.classList.toggle('active', this.cpu.flags.s === 1);
    this.flagO.classList.toggle('active', this.cpu.flags.o === 1);

    // Flags reason
    const f = this.cpu.flags;
    let reason = [];
    if (f.z) reason.push('Z=1 (Zero)');
    if (f.c) reason.push('C=1 (Carry/Borrow)');
    if (f.s) reason.push('S=1 (Negative)');
    if (f.o) reason.push('O=1 (Signed Overflow!)');
    this.flagsReason.textContent = reason.length > 0 ? reason.join(' | ') : 'All condition flags clear';

    // Status pill
    if (this.cpu.isHalted) {
      this.cpuStatusPill.textContent = 'HALTED';
      this.cpuStatusPill.className = 'status-pill status-halted';
    } else if (this.isRunning) {
      this.cpuStatusPill.textContent = 'RUNNING';
      this.cpuStatusPill.className = 'status-pill status-running';
    } else {
      this.cpuStatusPill.textContent = 'READY';
      this.cpuStatusPill.className = 'status-pill status-ready';
    }
  }

  updateSequencer() {
    const t = this.cpu.tState;
    this.tStateIndicators.forEach((el, idx) => {
      el.classList.toggle('active', idx === t);
    });

    this.currentPhaseBadge.textContent = this.cpu.phase;
    this.currentPhaseBadge.className = `phase-badge phase-${this.cpu.phase.toLowerCase()}`;

    this.currentRtlText.textContent = this.cpu.microOpInfo.rtl;
    this.cycleCountBadge.textContent = `Cycle: ${this.cpu.cycleCount}`;
    this.instCountBadge.textContent = `Inst: ${this.cpu.instructionCount}`;
  }

  updateDecoder() {
    const opcode = this.cpu.decodedOpcode;
    this.decoderLines.forEach(line => {
      const lineOp = parseInt(line.dataset.opcode, 16);
      line.classList.toggle('active-line', opcode === lineOp);
    });
  }

  renderMemoryGrid() {
    if (!this.memGridContainer) return;

    let html = '';
    const start = this.memoryPageStart;
    const end = Math.min(4096, start + this.memoryPageSize);

    // 8 words per row
    for (let rowAddr = start; rowAddr < end; rowAddr += 8) {
      const rowAddrHex = this.cpu.toHex12(rowAddr);
      html += `<div class="mem-row">`;
      html += `<span class="mem-row-addr">${rowAddrHex}:</span>`;

      for (let col = 0; col < 8; col++) {
        const addr = rowAddr + col;
        if (addr >= 4096) break;

        const val = this.memory.get(addr);
        const valHex = this.cpu.toHex16(val);
        const isPc = (addr === this.cpu.pc);
        const isRa = (addr === this.cpu.ra);
        const isAccessed = (addr === this.memory.lastAccessedAddress);
        const accessType = (addr === this.memory.lastAccessedAddress) ? this.memory.lastAccessType : '';

        const classes = [
          'mem-cell',
          isPc ? 'cell-pc' : '',
          isRa ? 'cell-ra' : '',
          isAccessed ? `cell-accessed-${accessType}` : '',
          val !== 0 ? 'cell-nonzero' : ''
        ].filter(Boolean).join(' ');

        html += `
          <div class="${classes}" data-addr="${addr}" title="Address: ${this.cpu.toHex12(addr)} | Value: ${valHex} (${val})">
            <span class="cell-val">${valHex}</span>
            ${isPc ? '<span class="cell-tag pc-tag">PC</span>' : ''}
            ${isRa ? '<span class="cell-tag ra-tag">RA</span>' : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    this.memGridContainer.innerHTML = html;

    // Attach click to edit
    const cells = this.memGridContainer.querySelectorAll('.mem-cell');
    cells.forEach(cell => {
      cell.addEventListener('click', (e) => {
        const addr = parseInt(cell.dataset.addr, 10);
        this.promptEditMemoryCell(addr);
      });
    });
  }

  promptEditMemoryCell(addr) {
    const currentVal = this.cpu.toHex16(this.memory.get(addr));
    const newValStr = prompt(
      `Edit Memory Cell M[${this.cpu.toHex12(addr)}]:\nEnter Hex (e.g. 0005h) or Decimal (e.g. 5):`,
      currentVal
    );

    if (newValStr !== null) {
      const parsed = Assembler.parseNumber(newValStr);
      if (parsed !== null) {
        this.memory.set(addr, parsed);
        this.renderMemoryGrid();
      } else {
        alert('Invalid number format.');
      }
    }
  }

  renderTraceTable() {
    if (!this.traceTbody) return;

    const history = this.cpu.traceHistory;
    if (history.length === 0) {
      this.traceTbody.innerHTML = `<tr><td colspan="7" class="empty-trace">No instructions executed yet. Click "Micro-Step" or "Instruction Step".</td></tr>`;
      return;
    }

    let html = '';
    // Display latest entries at the bottom or top; latest at bottom with auto-scroll
    for (const item of history.slice(-50)) {
      const f = item.flags;
      const flagsStr = `Z:${f.z} C:${f.c} S:${f.s} O:${f.o}`;
      html += `
        <tr>
          <td>#${item.step}</td>
          <td><code>${item.pc}</code></td>
          <td><code>${item.ri}</code></td>
          <td><strong>${item.action}</strong></td>
          <td><code>${item.acHex}</code> (${item.acDec})</td>
          <td><span class="trace-flags">${flagsStr}</span></td>
          <td><small>${item.notes}</small></td>
        </tr>
      `;
    }

    this.traceTbody.innerHTML = html;
    // Auto-scroll trace container
    const tableContainer = this.traceTbody.parentElement.parentElement;
    tableContainer.scrollTop = tableContainer.scrollHeight;
  }

  exportTraceCSV() {
    const history = this.cpu.traceHistory;
    if (history.length === 0) {
      alert('Trace history is empty.');
      return;
    }

    let csv = 'Step,PC,RI,Action,AC_Hex,AC_Dec,Z,C,S,O,Memory_Access,Notes\n';
    for (const h of history) {
      csv += `"${h.step}","${h.pc}","${h.ri}","${h.action}","${h.acHex}","${h.acDec}","${h.flags.z}","${h.flags.c}","${h.flags.s}","${h.flags.o}","${h.memoryAccess}","${h.notes.replace(/"/g, '""')}"\n`;
    }

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mini-cpu-trace-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  toggleLanguage() {
    this.currentLanguage = (this.currentLanguage === 'en') ? 'fr' : 'en';
    this.btnLangToggle.textContent = (this.currentLanguage === 'en') ? '🌐 FR / EN' : '🌐 EN / FR';

    const t = TERMINOLOGY[this.currentLanguage];
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (t[key]) el.textContent = t[key];
    });

    this.showToast(this.currentLanguage === 'fr' ? 'Langue changée en Français' : 'Language switched to English');
  }

  initSound() {
    try {
      window.AudioContext = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContext();
    } catch (e) {
      console.warn('Web Audio not supported');
    }
  }

  playSound(type) {
    if (!this.soundEnabled || !this.audioCtx) return;
    try {
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      const now = this.audioCtx.currentTime;

      if (type === 'step') {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.04);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.04);
        osc.start(now);
        osc.stop(now + 0.04);
      } else if (type === 'inst') {
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'halt') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.25);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch (err) {
      // Audio error non-blocking
    }
  }

  showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('visible'), 10);
    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  initTooltipsAndInspector() {
    const componentIds = [
      'node-pc', 'node-ri', 'node-ra', 'node-dr',
      'node-ac', 'node-alu', 'node-decoder', 'node-sequencer',
      'node-flags', 'flag-z-wrapper', 'flag-c-wrapper', 'flag-s-wrapper', 'flag-o-wrapper'
    ];

    componentIds.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;

      el.style.cursor = 'pointer';

      // Hover Tooltip
      el.addEventListener('mouseenter', (e) => {
        const info = this.getComponentInfo(id);
        if (!info || !this.dynamicTooltip) return;

        this.tooltipTitle.textContent = info.title;
        this.tooltipMeta.textContent = info.meta;
        this.tooltipVal.textContent = info.value;
        this.tooltipAct.textContent = info.currentAction;
        this.dynamicTooltip.classList.remove('hidden');
        this.positionTooltip(e);
      });

      el.addEventListener('mousemove', (e) => {
        this.positionTooltip(e);
      });

      el.addEventListener('mouseleave', () => {
        if (this.dynamicTooltip) {
          this.dynamicTooltip.classList.add('hidden');
        }
      });

      // Click to open detailed Inspector Modal
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const info = this.getComponentInfo(id);
        if (info) {
          this.showInspectorModal(info);
        }
      });
    });

    if (this.modalBtnClose) {
      this.modalBtnClose.addEventListener('click', () => this.closeInspectorModal());
    }

    if (this.inspectorModal) {
      this.inspectorModal.addEventListener('click', (e) => {
        if (e.target === this.inspectorModal) {
          this.closeInspectorModal();
        }
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.inspectorModal && !this.inspectorModal.classList.contains('hidden')) {
        this.closeInspectorModal();
      }
    });
  }

  positionTooltip(e) {
    if (!this.dynamicTooltip) return;
    const padding = 15;
    let x = e.clientX + padding;
    let y = e.clientY + padding;

    const tipRect = this.dynamicTooltip.getBoundingClientRect();
    if (x + tipRect.width > window.innerWidth) {
      x = e.clientX - tipRect.width - padding;
    }
    if (y + tipRect.height > window.innerHeight) {
      y = e.clientY - tipRect.height - padding;
    }

    this.dynamicTooltip.style.left = `${Math.max(10, x)}px`;
    this.dynamicTooltip.style.top = `${Math.max(10, y)}px`;
  }

  getComponentInfo(id) {
    const cpu = this.cpu;
    const t = cpu.tState;
    const isFr = this.currentLanguage === 'fr';

    switch (id) {
      case 'node-pc':
        let pcAct = isFr ? 'Inactif' : 'Idle';
        if (t === 0) pcAct = isFr ? 'Pilote le bus d\'adresses vers le RA (RA ← PC)' : 'Driving Address Bus to MAR/RA (RA ← PC)';
        if (t === 2) pcAct = isFr ? 'Incrémentation séquentielle (PC ← PC + 1)' : 'Incrementing sequentially (PC ← PC + 1)';
        return {
          title: isFr ? 'Compteur Ordinal (PC / CO)' : 'Program Counter (PC)',
          meta: isFr ? 'Registre 12 bits (000h - FFFh)' : '12-bit Register (000h - FFFh)',
          value: `Hex: ${cpu.toHex12(cpu.pc)} | Dec: ${cpu.pc}`,
          currentAction: `${isFr ? 'Action à T' : 'Action at T'}${t}: ${pcAct}`,
          description: isFr
            ? 'Contient l\'adresse mémoire de la prochaine instruction à charger. Lors de la phase de recherche (T0), il envoie son contenu sur le bus d\'adresses vers le RA, puis s\'incrémente (T2).'
            : 'Contains the memory address of the next instruction to fetch. In Fetch T0, it drives the Address Bus into RA, and in T2 it increments by 1 (PC ← PC + 1).'
        };

      case 'node-ri':
        const op = (cpu.ri >> 12) & 0xF;
        const opName = OPCODE_NAMES[op] || 'DATA';
        const ad = cpu.ri & ADDR_MASK;
        let riAct = isFr ? 'Maintient l\'instruction courante' : 'Holding current instruction word';
        if (t === 1) riAct = isFr ? 'Chargement depuis le bus de données (RI ← M[RA])' : 'Latching word from Data Bus (RI ← M[RA])';
        if (t === 3) riAct = isFr ? 'Décodage des bits [15:12] par le décodeur' : 'Bits [15:12] being decoded by Instruction Decoder';
        return {
          title: isFr ? 'Registre d\'Instruction (RI / IR)' : 'Instruction Register (RI / IR)',
          meta: isFr ? 'Registre 16 bits [Code Op: 4b | Adresse: 12b]' : '16-bit Register [Opcode: 4b | Address: 12b]',
          value: `Hex: ${cpu.toHex16(cpu.ri)} | Opcode: ${op.toString(16).toUpperCase()}h (${opName}) | Ad: ${cpu.toHex12(ad)}`,
          currentAction: `${isFr ? 'Action à T' : 'Action at T'}${t}: ${riAct}`,
          description: isFr
            ? 'Stocke l\'instruction en cours. Les 4 bits de poids fort (15-12) définissent le code opération transmis au décodeur, et les 12 bits de poids faible (11-0) contiennent l\'adresse de l\'opérande.'
            : 'Holds the executing instruction. The top 4 bits (15-12) define the operation code sent to the decoder, and bits 11-0 contain the target operand address.'
        };

      case 'node-ra':
        return {
          title: isFr ? 'Registre d\'Adresse (RA / MAR)' : 'Memory Address Register (RA / MAR)',
          meta: isFr ? 'Registre 12 bits (Connecté au Bus d\'Adresses)' : '12-bit Register (Connected to Address Bus)',
          value: `Hex: ${cpu.toHex12(cpu.ra)} | Dec: ${cpu.ra}`,
          currentAction: cpu.busState.addressBus.active
            ? `${isFr ? 'Bus d\'adresses ACTIF' : 'Address Bus ACTIVE'}: ${cpu.busState.addressBus.source} ➔ RA ➔ RAM`
            : (isFr ? 'Bus d\'adresses au repos' : 'Address bus idle'),
          description: isFr
            ? 'Relié directement au bus d\'adresses de la mémoire centrale. Il reçoit l\'adresse à cibler soit depuis le PC (lors du fetch), soit depuis le RI (lors d\'une lecture/écriture d\'opérande).'
            : 'Directly drives the memory address bus. Receives target addresses from PC during instruction fetch, or from RI during operand load/store.'
        };

      case 'node-dr':
        return {
          title: isFr ? 'Registre Mot / Données (RM / DR / MBR)' : 'Memory Data Register (DR / MBR)',
          meta: isFr ? 'Registre Tampon 16 bits (Connecté au Bus de Données)' : '16-bit Buffer Register (Connected to Data Bus)',
          value: `Hex: ${cpu.toHex16(cpu.dr)} | Dec: ${cpu.toSigned16(cpu.dr)}`,
          currentAction: cpu.busState.dataBus.active
            ? `${isFr ? 'Bus de données ACTIF' : 'Data Bus ACTIVE'}: ${cpu.busState.dataBus.source} ➔ ${cpu.busState.dataBus.target} (${cpu.busState.dataBus.direction})`
            : (isFr ? 'Bus de données au repos' : 'Data bus idle'),
          description: isFr
            ? 'Sert de tampon bidirectionnel entre le bus de données de la mémoire et les registres internes du CPU (RI, AC, UAL).'
            : 'Buffers 16-bit data words transferred bidirectionally between RAM and the internal CPU registers (RI, AC, ALU).'
        };

      case 'node-ac':
        return {
          title: isFr ? 'Accumulateur (AC / ACC)' : 'Accumulator (AC / ACC)',
          meta: isFr ? 'Registre de calcul principal 16 bits' : '16-bit Primary Working Register',
          value: `Hex: ${cpu.toHex16(cpu.ac)} | Signé: ${cpu.toSigned16(cpu.ac)} | Non-signé: ${cpu.ac}`,
          currentAction: (t === 6 && ['LOAD', 'ADD', 'SUB'].includes(cpu.decodedMnemonic))
            ? (isFr ? 'Mise à jour avec le résultat de l\'UAL/DR' : 'Updated with ALU/DR calculation result')
            : (isFr ? 'Conserve le résultat' : 'Holding working value'),
          description: isFr
            ? 'Registre fondamental de l\'architecture Von Neumann. Il contient le premier opérande des opérations de l\'UAL et reçoit le résultat calculé.'
            : 'Primary accumulator register of the Von Neumann architecture. Provides one input operand to the ALU and receives the final calculation result.'
        };

      case 'node-alu':
        return {
          title: isFr ? 'Unité Arithmétique et Logique (UAL / ALU)' : 'Arithmetic Logic Unit (UAL / ALU)',
          meta: isFr ? 'Circuit combinatoire 16 bits (Addition / Soustraction)' : '16-bit Combinational Unit (ADD / SUB)',
          value: `Op: ${cpu.busState.controlSignals.aluOp || 'PASS'} | Sortie: ${cpu.toHex16(cpu.ac)}`,
          currentAction: (t === 6)
            ? `${isFr ? 'Calcul actif' : 'Active computation'}: ${cpu.decodedMnemonic}`
            : (isFr ? 'En attente d\'activation' : 'Awaiting clock trigger'),
          description: isFr
            ? 'Effectue les calculs arithmétiques 16 bits (ADD, SUB) sur les opérandes AC et DR, et génère les indicateurs d\'état Z, C, S, O.'
            : 'Computes 16-bit additions and subtractions between AC and DR, generating condition flags Z, C, S, O.'
        };

      case 'node-decoder':
        return {
          title: isFr ? 'Décodeur d\'Instructions' : 'Instruction Decoder [4-to-16]',
          meta: isFr ? 'Circuit de décodage combinatoire' : 'Combinational Opcode Decoder',
          value: `Opcode actif: ${cpu.decodedOpcode !== null ? cpu.decodedOpcode.toString(16).toUpperCase() + 'h' : 'Aucun'} (${cpu.decodedMnemonic})`,
          currentAction: (t >= 3)
            ? (isFr ? `Ligne de contrôle ${cpu.decodedMnemonic} activée` : `Control line for ${cpu.decodedMnemonic} enabled`)
            : (isFr ? 'Attente de la phase de décodage' : 'Waiting for decode phase'),
          description: isFr
            ? 'Reçoit les bits [15:12] du RI et active de manière combinatoire la ligne de commande correspondant à l\'instruction (HALT, LOAD, ADD, etc.).'
            : 'Parses opcode bits [15:12] of RI and activates the specific micro-control line corresponding to the instruction.'
        };

      case 'node-sequencer':
        return {
          title: isFr ? 'Séquenceur de Micro-opérations' : 'Micro-step Sequencer (T-States)',
          meta: isFr ? 'Générateur de signaux d\'horloge (États T0..T6)' : 'Clock State Machine (T0..T6)',
          value: `État courant: T${t} | Phase: ${cpu.phase}`,
          currentAction: `RTL: ${cpu.microOpInfo.rtl}`,
          description: isFr
            ? 'Cadence l\'exécution des instructions au rythme des cycles d\'horloge. Chaque instruction passe par les états de recherche (T0-T2), décodage (T3), puis exécution (T4-T6).'
            : 'Generates synchronized timing pulses: T0-T2 (Fetch), T3 (Decode), and T4-T6 (Execute) to execute instructions step-by-step.'
        };

      case 'node-flags':
      case 'flag-z-wrapper':
      case 'flag-c-wrapper':
      case 'flag-s-wrapper':
      case 'flag-o-wrapper':
        const f = cpu.flags;
        return {
          title: isFr ? 'Registre d\'État / Indicateurs (CCR Flags)' : 'Status Flags Register (CCR)',
          meta: 'Z (Zero), C (Carry), S (Sign), O (Overflow)',
          value: `Z: ${f.z} | C: ${f.c} | S: ${f.s} | O: ${f.o}`,
          currentAction: cpu.flagsReason ? cpu.flagsReason.textContent : 'Flags evaluated by ALU',
          description: isFr
            ? 'Contient les 4 indicateurs calculés lors de chaque opération arithmétique: Z (résultat nul), C (retenue ou emprunt non signé), S (signe négatif en complément à 2), O (débordement arithmétique signé).'
            : 'Condition codes updated by the ALU: Z (result is zero), C (unsigned carry/borrow), S (negative sign bit), O (signed two\'s complement overflow).'
        };

      default:
        return null;
    }
  }

  showInspectorModal(info) {
    if (!this.inspectorModal || !this.modalCompTitle || !this.modalCompBody) return;

    this.modalCompTitle.textContent = `🔍 ${info.title}`;
    this.modalCompBody.innerHTML = `
      <div class="inspector-grid">
        <div class="inspector-field">
          <span class="inspector-label">Bit Architecture:</span>
          <span class="inspector-val">${info.meta}</span>
        </div>
        <div class="inspector-field">
          <span class="inspector-label">Live State / Value:</span>
          <span class="inspector-val">${info.value}</span>
        </div>
      </div>

      <div class="inspector-active-box">
        <div class="inspector-active-title">⚡ Current Cycle Activity:</div>
        <div style="font-family: var(--font-mono); font-size: 11.5px; color: #fff;">${info.currentAction}</div>
      </div>

      <div class="inspector-description">
        <strong>Academic Role:</strong><br>
        ${info.description}
      </div>
    `;

    this.inspectorModal.classList.remove('hidden');
  }

  closeInspectorModal() {
    if (this.inspectorModal) {
      this.inspectorModal.classList.add('hidden');
    }
  }
}

