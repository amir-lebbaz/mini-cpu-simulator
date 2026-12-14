/**
 * Mini-CPU Simulator - CPU Core Engine
 * Implements 16-bit Von Neumann architecture:
 * Control Unit (PC, RI, Decoder, Sequencer)
 * Processing Unit (AC, ALU, Flags Z, C, S, O)
 * Interface Registers (RA/MAR, DR/MBR)
 */

import {
  ADDR_MASK,
  WORD_MASK,
  OPCODES,
  OPCODE_NAMES,
  PHASES,
  BUS_TYPES
} from './constants.js';

export class CPU {
  constructor(memory) {
    this.memory = memory;

    // Registers
    this.pc = 0;   // Program Counter [12-bit]: 0x000 - 0xFFF
    this.ri = 0;   // Instruction Register [16-bit]: 0x0000 - 0xFFFF
    this.ra = 0;   // Memory Address Register / RA [12-bit]
    this.dr = 0;   // Data Register / DR / MBR [16-bit]
    this.ac = 0;   // Accumulator [16-bit]: 0x0000 - 0xFFFF

    // Status Flags Register (CCR)
    this.flags = {
      z: 0, // Zero Flag: 1 if ALU result == 0
      c: 0, // Carry/Borrow Flag: 1 if unsigned overflow (ADD) or borrow (SUB)
      s: 0, // Sign Flag: 1 if MSB (bit 15) is 1
      o: 0  // Overflow Flag: 1 if signed 2's complement overflow
    };

    // Sequencer and State
    this.tState = 0;      // Micro-step index: 0, 1, 2, 3, 4, 5, 6
    this.phase = PHASES.FETCH;
    this.isHalted = false;
    this.cycleCount = 0;
    this.instructionCount = 0;

    // Decoded fields of current instruction
    this.decodedOpcode = null;
    this.decodedAddress = null;
    this.decodedMnemonic = '---';

    // Current micro-operation human/RTL description
    this.microOpInfo = {
      name: 'IDLE',
      rtl: 'CPU Ready',
      phase: PHASES.FETCH,
      t: 0,
      description: 'System initialized. Ready to execute.'
    };

    // Bus active states for animation
    this.busState = {
      addressBus: { active: false, source: null, target: null, value: 0 },
      dataBus: { active: false, source: null, target: null, value: 0, direction: 'read' },
      controlSignals: { read: false, write: false, aluOp: null }
    };

    // Execution trace log
    this.traceHistory = [];
    this.listeners = [];

    // Temporary storage for ALU intermediate calculation explanation
    this.lastAluOperation = null;
  }

  /**
   * Reset CPU registers and sequencer to initial power-on state
   */
  reset(keepMemory = true) {
    this.pc = 0;
    this.ri = 0;
    this.ra = 0;
    this.dr = 0;
    this.ac = 0;
    this.flags = { z: 0, c: 0, s: 0, o: 0 };
    this.tState = 0;
    this.phase = PHASES.FETCH;
    this.isHalted = false;
    this.cycleCount = 0;
    this.instructionCount = 0;
    this.decodedOpcode = null;
    this.decodedAddress = null;
    this.decodedMnemonic = '---';
    this.lastAluOperation = null;
    this.clearBusState();

    this.microOpInfo = {
      name: 'RESET',
      rtl: 'PC ← 000h, Sequencer ← T0',
      phase: PHASES.FETCH,
      t: 0,
      description: 'CPU reset to initial state. Ready for fetch.'
    };

    if (!keepMemory && this.memory) {
      this.memory.clear();
    }

    this.notify('reset');
  }

  clearBusState() {
    this.busState = {
      addressBus: { active: false, source: null, target: null, value: 0 },
      dataBus: { active: false, source: null, target: null, value: 0, direction: 'read' },
      controlSignals: { read: false, write: false, aluOp: null }
    };
  }

  /**
   * Execute exactly one micro-operation (T-state)
   * Returns: { doneInstruction: boolean, halted: boolean, microOp: object }
   */
  stepMicro() {
    if (this.isHalted) {
      return { doneInstruction: false, halted: true, microOp: this.microOpInfo };
    }

    this.clearBusState();
    this.cycleCount++;

    let doneInstruction = false;

    switch (this.tState) {
      // ----------------------------------------------------
      // FETCH PHASE: T0, T1, T2
      // ----------------------------------------------------
      case 0: // T0: RA <- PC (Address bus active from PC to RA)
        this.phase = PHASES.FETCH;
        this.ra = this.pc & ADDR_MASK;
        this.busState.addressBus = {
          active: true,
          source: 'PC',
          target: 'RA',
          value: this.ra
        };
        this.microOpInfo = {
          name: 'FETCH_ADDR',
          rtl: 'RA ← PC',
          phase: PHASES.FETCH,
          t: 0,
          description: `Place Program Counter (${this.toHex12(this.pc)}) onto Address Bus and latch into RA (MAR).`
        };
        this.tState = 1;
        break;

      case 1: // T1: DR <- M[RA], RI <- DR (Memory read via Data Bus into RI)
        this.phase = PHASES.FETCH;
        const fetchedWord = this.memory.read(this.ra);
        this.dr = fetchedWord;
        this.ri = fetchedWord;
        this.busState.addressBus = {
          active: true,
          source: 'RA',
          target: 'RAM',
          value: this.ra
        };
        this.busState.dataBus = {
          active: true,
          source: 'RAM',
          target: 'RI',
          value: fetchedWord,
          direction: 'read'
        };
        this.busState.controlSignals.read = true;
        this.microOpInfo = {
          name: 'FETCH_INST',
          rtl: 'DR ← M[RA], RI ← DR',
          phase: PHASES.FETCH,
          t: 1,
          description: `Read memory word at address ${this.toHex12(this.ra)} via Data Bus into DR and Instruction Register (RI = ${this.toHex16(fetchedWord)}).`
        };
        this.tState = 2;
        break;

      case 2: // T2: PC <- PC + 1 (Increment PC)
        this.phase = PHASES.FETCH;
        const prevPc = this.pc;
        this.pc = (this.pc + 1) & ADDR_MASK;
        this.microOpInfo = {
          name: 'FETCH_INC_PC',
          rtl: 'PC ← PC + 1',
          phase: PHASES.FETCH,
          t: 2,
          description: `Increment Program Counter from ${this.toHex12(prevPc)} to ${this.toHex12(this.pc)}.`
        };
        this.tState = 3;
        break;

      // ----------------------------------------------------
      // DECODE PHASE: T3
      // ----------------------------------------------------
      case 3: // T3: Instruction Decoder decodes Opcode from RI[15:12] and extracts Address RI[11:0]
        this.phase = PHASES.DECODE;
        this.decodedOpcode = (this.ri >> 12) & 0xF;
        this.decodedAddress = this.ri & ADDR_MASK;
        this.decodedMnemonic = OPCODE_NAMES[this.decodedOpcode] || `UNKNOWN(${this.decodedOpcode}h)`;

        this.microOpInfo = {
          name: 'DECODE',
          rtl: `Decoder: Opcode = ${this.decodedOpcode.toString(16).toUpperCase()}h (${this.decodedMnemonic}), AD = ${this.toHex12(this.decodedAddress)}`,
          phase: PHASES.DECODE,
          t: 3,
          description: `Instruction Decoder parses bits [15:12] as ${this.decodedMnemonic} and bits [11:0] as target address ${this.toHex12(this.decodedAddress)}.`
        };
        this.tState = 4;
        break;

      // ----------------------------------------------------
      // EXECUTE PHASE: T4, T5, T6
      // ----------------------------------------------------
      case 4: // T4: First execute micro-step
        this.phase = PHASES.EXECUTE;
        switch (this.decodedOpcode) {
          case OPCODES.HALT: // 0h: Stop execution
            this.isHalted = true;
            this.microOpInfo = {
              name: 'EXEC_HALT',
              rtl: 'CPU Halted',
              phase: PHASES.EXECUTE,
              t: 4,
              description: 'HALT instruction encountered. CPU clock stopped.'
            };
            this.tState = 0;
            doneInstruction = true;
            this.logTrace('HALT executed', 'Execution stopped');
            break;

          case OPCODES.JMP: // 5h: PC <- ad
            const oldPcJmp = this.pc;
            this.pc = this.decodedAddress;
            this.microOpInfo = {
              name: 'EXEC_JMP',
              rtl: `PC ← ${this.toHex12(this.decodedAddress)}`,
              phase: PHASES.EXECUTE,
              t: 4,
              description: `Unconditional jump: PC loaded with target address ${this.toHex12(this.decodedAddress)} (was ${this.toHex12(oldPcJmp)}).`
            };
            this.tState = 0;
            doneInstruction = true;
            this.logTrace(`JMP ${this.toHex12(this.decodedAddress)}`, `Branch to ${this.toHex12(this.decodedAddress)}`);
            break;

          case OPCODES.JZ: // 6h: if (Z == 1) PC <- ad
            const oldPcJz = this.pc;
            if (this.flags.z === 1) {
              this.pc = this.decodedAddress;
              this.microOpInfo = {
                name: 'EXEC_JZ_TAKEN',
                rtl: `if (Z == 1) PC ← ${this.toHex12(this.decodedAddress)} [TAKEN]`,
                phase: PHASES.EXECUTE,
                t: 4,
                description: `Conditional jump TAKEN (Zero flag Z = 1): PC set to ${this.toHex12(this.decodedAddress)} (was ${this.toHex12(oldPcJz)}).`
              };
              this.logTrace(`JZ ${this.toHex12(this.decodedAddress)} [TAKEN]`, `Z=1, Branch taken to ${this.toHex12(this.decodedAddress)}`);
            } else {
              this.microOpInfo = {
                name: 'EXEC_JZ_NOT_TAKEN',
                rtl: `if (Z == 1) PC ← ${this.toHex12(this.decodedAddress)} [NOT TAKEN]`,
                phase: PHASES.EXECUTE,
                t: 4,
                description: `Conditional jump NOT TAKEN (Zero flag Z = 0): Execution continues sequentially.`
              };
              this.logTrace(`JZ ${this.toHex12(this.decodedAddress)} [NOT TAKEN]`, `Z=0, Continue sequentially`);
            }
            this.tState = 0;
            doneInstruction = true;
            break;

          case OPCODES.LOAD:  // 1h
          case OPCODES.ADD:   // 2h
          case OPCODES.STORE: // 3h
          case OPCODES.SUB:   // 4h
            // All memory referencing instructions put operand address on Address Bus to RA
            this.ra = this.decodedAddress;
            this.busState.addressBus = {
              active: true,
              source: 'RI',
              target: 'RA',
              value: this.ra
            };
            this.microOpInfo = {
              name: 'EXEC_SET_ADDR',
              rtl: `RA ← ${this.toHex12(this.decodedAddress)}`,
              phase: PHASES.EXECUTE,
              t: 4,
              description: `Latch operand address ${this.toHex12(this.decodedAddress)} from RI into RA (MAR) via Address Bus.`
            };
            this.tState = 5;
            break;

          default:
            // Unknown opcode: treat as HALT
            this.isHalted = true;
            this.microOpInfo = {
              name: 'UNKNOWN_OPCODE',
              rtl: `Error: Unknown Opcode ${this.decodedOpcode}h`,
              phase: PHASES.EXECUTE,
              t: 4,
              description: `Invalid instruction opcode ${this.decodedOpcode}h. Halting.`
            };
            this.tState = 0;
            doneInstruction = true;
            break;
        }
        break;

      case 5: // T5: Second execute micro-step
        this.phase = PHASES.EXECUTE;
        switch (this.decodedOpcode) {
          case OPCODES.LOAD:
          case OPCODES.ADD:
          case OPCODES.SUB:
            // Read operand from memory into DR
            const operandVal = this.memory.read(this.ra);
            this.dr = operandVal;
            this.busState.addressBus = {
              active: true,
              source: 'RA',
              target: 'RAM',
              value: this.ra
            };
            this.busState.dataBus = {
              active: true,
              source: 'RAM',
              target: 'DR',
              value: operandVal,
              direction: 'read'
            };
            this.busState.controlSignals.read = true;
            this.microOpInfo = {
              name: 'EXEC_READ_OPERAND',
              rtl: 'DR ← M[RA]',
              phase: PHASES.EXECUTE,
              t: 5,
              description: `Read memory word at address ${this.toHex12(this.ra)} via Data Bus into DR (${this.toHex16(operandVal)}).`
            };
            this.tState = 6;
            break;

          case OPCODES.STORE:
            // Put AC value into DR ready for write
            this.dr = this.ac;
            this.busState.dataBus = {
              active: true,
              source: 'AC',
              target: 'DR',
              value: this.ac,
              direction: 'write'
            };
            this.microOpInfo = {
              name: 'EXEC_PREP_STORE',
              rtl: 'DR ← AC',
              phase: PHASES.EXECUTE,
              t: 5,
              description: `Transfer Accumulator content (${this.toHex16(this.ac)}) into DR for memory write.`
            };
            this.tState = 6;
            break;
        }
        break;

      case 6: // T6: Third execute micro-step (ALU operation or memory write)
        this.phase = PHASES.EXECUTE;
        switch (this.decodedOpcode) {
          case OPCODES.LOAD: // AC <- DR
            this.ac = this.dr;
            this.busState.dataBus = {
              active: true,
              source: 'DR',
              target: 'AC',
              value: this.ac,
              direction: 'read'
            };
            this.updateFlagsOnPass(this.ac);
            this.microOpInfo = {
              name: 'EXEC_FINISH_LOAD',
              rtl: 'AC ← DR',
              phase: PHASES.EXECUTE,
              t: 6,
              description: `Accumulator loaded with ${this.toHex16(this.ac)} (${this.toSigned16(this.ac)}). Flags updated: Z=${this.flags.z}, S=${this.flags.s}.`
            };
            this.logTrace(`LOAD ${this.toHex12(this.decodedAddress)}`, `AC ← M[${this.toHex12(this.decodedAddress)}] (${this.toHex16(this.ac)})`);
            this.tState = 0;
            doneInstruction = true;
            break;

          case OPCODES.ADD: // AC <- AC + DR
            const prevAcAdd = this.ac;
            const aluAddRes = this.computeAluAdd(this.ac, this.dr);
            this.ac = aluAddRes.result;
            this.flags = aluAddRes.flags;
            this.lastAluOperation = aluAddRes;
            this.busState.controlSignals.aluOp = 'ADD';
            this.busState.dataBus = {
              active: true,
              source: 'ALU',
              target: 'AC',
              value: this.ac,
              direction: 'read'
            };
            this.microOpInfo = {
              name: 'EXEC_FINISH_ADD',
              rtl: 'AC ← AC + DR',
              phase: PHASES.EXECUTE,
              t: 6,
              description: `ALU computed: ${this.toHex16(prevAcAdd)} + ${this.toHex16(this.dr)} = ${this.toHex16(this.ac)}. Flags: Z=${this.flags.z}, C=${this.flags.c}, S=${this.flags.s}, O=${this.flags.o}.`
            };
            this.logTrace(`ADD ${this.toHex12(this.decodedAddress)}`, `AC ← ${this.toHex16(prevAcAdd)} + ${this.toHex16(this.dr)} = ${this.toHex16(this.ac)}`);
            this.tState = 0;
            doneInstruction = true;
            break;

          case OPCODES.SUB: // AC <- AC - DR
            const prevAcSub = this.ac;
            const aluSubRes = this.computeAluSub(this.ac, this.dr);
            this.ac = aluSubRes.result;
            this.flags = aluSubRes.flags;
            this.lastAluOperation = aluSubRes;
            this.busState.controlSignals.aluOp = 'SUB';
            this.busState.dataBus = {
              active: true,
              source: 'ALU',
              target: 'AC',
              value: this.ac,
              direction: 'read'
            };
            this.microOpInfo = {
              name: 'EXEC_FINISH_SUB',
              rtl: 'AC ← AC - DR',
              phase: PHASES.EXECUTE,
              t: 6,
              description: `ALU computed: ${this.toHex16(prevAcSub)} - ${this.toHex16(this.dr)} = ${this.toHex16(this.ac)}. Flags: Z=${this.flags.z}, C=${this.flags.c}, S=${this.flags.s}, O=${this.flags.o}.`
            };
            this.logTrace(`SUB ${this.toHex12(this.decodedAddress)}`, `AC ← ${this.toHex16(prevAcSub)} - ${this.toHex16(this.dr)} = ${this.toHex16(this.ac)}`);
            this.tState = 0;
            doneInstruction = true;
            break;

          case OPCODES.STORE: // M[RA] <- DR
            this.memory.write(this.ra, this.dr);
            this.busState.addressBus = {
              active: true,
              source: 'RA',
              target: 'RAM',
              value: this.ra
            };
            this.busState.dataBus = {
              active: true,
              source: 'DR',
              target: 'RAM',
              value: this.dr,
              direction: 'write'
            };
            this.busState.controlSignals.write = true;
            this.microOpInfo = {
              name: 'EXEC_FINISH_STORE',
              rtl: 'M[RA] ← DR',
              phase: PHASES.EXECUTE,
              t: 6,
              description: `Write value ${this.toHex16(this.dr)} from DR into memory at address ${this.toHex12(this.ra)}.`
            };
            this.logTrace(`STORE ${this.toHex12(this.decodedAddress)}`, `M[${this.toHex12(this.decodedAddress)}] ← ${this.toHex16(this.dr)}`);
            this.tState = 0;
            doneInstruction = true;
            break;
        }
        break;
    }

    if (doneInstruction) {
      this.instructionCount++;
    }

    this.notify('step', {
      doneInstruction,
      halted: this.isHalted,
      microOp: this.microOpInfo
    });

    return {
      doneInstruction,
      halted: this.isHalted,
      microOp: this.microOpInfo
    };
  }

  /**
   * Execute micro-steps until the current instruction finishes or CPU halts
   */
  stepInstruction() {
    if (this.isHalted) {
      return { halted: true, instructionsExecuted: 0 };
    }

    let steps = 0;
    const maxMicroSteps = 16;

    while (steps < maxMicroSteps) {
      const res = this.stepMicro();
      steps++;
      if (res.doneInstruction || res.halted) {
        break;
      }
    }

    return {
      halted: this.isHalted,
      steps,
      instructionCount: this.instructionCount
    };
  }

  /**
   * 16-bit ALU Addition with full status flag derivation
   */
  computeAluAdd(a, b) {
    const opA = a & WORD_MASK;
    const opB = b & WORD_MASK;
    const rawSum = opA + opB;
    const result = rawSum & WORD_MASK;

    // Zero Flag (Z): 1 if result == 0
    const z = (result === 0) ? 1 : 0;

    // Sign Flag (S): 1 if MSB (bit 15) is 1
    const s = ((result & 0x8000) !== 0) ? 1 : 0;

    // Carry Flag (C): 1 if unsigned sum > 0xFFFF
    const c = (rawSum > 0xFFFF) ? 1 : 0;

    // Overflow Flag (O): Signed 2's complement overflow
    // Occurs when adding two operands of the same sign yields a result with opposite sign
    const signA = (opA >> 15) & 1;
    const signB = (opB >> 15) & 1;
    const signR = (result >> 15) & 1;
    const o = (signA === signB && signR !== signA) ? 1 : 0;

    return {
      operation: 'ADD',
      opA,
      opB,
      rawSum,
      result,
      flags: { z, c, s, o },
      explanation: {
        z: z ? 'Result is 0000h (Zero)' : 'Result is non-zero',
        c: c ? 'Unsigned sum exceeded 16 bits (> FFFFh)' : 'No carry out of bit 15',
        s: s ? 'MSB is 1 (Negative in 2\'s complement)' : 'MSB is 0 (Positive in 2\'s complement)',
        o: o ? 'Signed Overflow: Added two same-sign numbers but result sign flipped' : 'No signed overflow'
      }
    };
  }

  /**
   * 16-bit ALU Subtraction (A - B) with full status flag derivation
   */
  computeAluSub(a, b) {
    const opA = a & WORD_MASK;
    const opB = b & WORD_MASK;
    const rawDiff = opA - opB;
    const result = (rawDiff & WORD_MASK) >>> 0;

    // Zero Flag (Z): 1 if result == 0
    const z = (result === 0) ? 1 : 0;

    // Sign Flag (S): 1 if MSB is 1
    const s = ((result & 0x8000) !== 0) ? 1 : 0;

    // Carry Flag (C): In standard subtraction, Borrow = 1 if opA < opB (unsigned)
    const c = (opA < opB) ? 1 : 0;

    // Overflow Flag (O): Signed 2's complement overflow for subtraction
    // Occurs when subtracting opposite-sign numbers yields a result sign differing from A
    const signA = (opA >> 15) & 1;
    const signB = (opB >> 15) & 1;
    const signR = (result >> 15) & 1;
    const o = (signA !== signB && signR !== signA) ? 1 : 0;

    return {
      operation: 'SUB',
      opA,
      opB,
      rawDiff,
      result,
      flags: { z, c, s, o },
      explanation: {
        z: z ? 'Result is 0000h (A == B)' : 'Result is non-zero',
        c: c ? 'Borrow occurred (unsigned A < B)' : 'No borrow (unsigned A >= B)',
        s: s ? 'MSB is 1 (Negative in 2\'s complement)' : 'MSB is 0 (Positive in 2\'s complement)',
        o: o ? 'Signed Overflow: Subtracted opposite-sign operands and sign flipped' : 'No signed overflow'
      }
    };
  }

  /**
   * Flags update for LOAD (pass-through)
   */
  updateFlagsOnPass(value) {
    const v = value & WORD_MASK;
    this.flags.z = (v === 0) ? 1 : 0;
    this.flags.s = ((v & 0x8000) !== 0) ? 1 : 0;
    // C and O are preserved or cleared in standard load
    this.flags.c = 0;
    this.flags.o = 0;
  }

  logTrace(action, notes) {
    const memAccess = this.memory.lastAccessedAddress !== null
      ? `M[${this.toHex12(this.memory.lastAccessedAddress)}] = ${this.toHex16(this.memory.get(this.memory.lastAccessedAddress))}`
      : '---';

    const entry = {
      step: this.instructionCount + 1,
      cycle: this.cycleCount,
      pc: this.toHex12(this.pc),
      ri: this.toHex16(this.ri),
      action,
      acHex: this.toHex16(this.ac),
      acDec: this.toSigned16(this.ac),
      flags: { ...this.flags },
      memoryAccess: memAccess,
      notes
    };

    this.traceHistory.push(entry);
    if (this.traceHistory.length > 500) {
      this.traceHistory.shift();
    }
  }

  clearTrace() {
    this.traceHistory = [];
    this.notify('trace_cleared');
  }

  subscribe(fn) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  notify(event, data) {
    for (const fn of this.listeners) {
      try {
        fn({ event, data, cpu: this });
      } catch (err) {
        console.error('CPU listener error:', err);
      }
    }
  }

  // Formatting helpers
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

  toBin16(val) {
    const b = (val & WORD_MASK).toString(2).padStart(16, '0');
    return `${b.slice(0, 4)} ${b.slice(4, 8)} ${b.slice(8, 12)} ${b.slice(12, 16)}`;
  }
}
