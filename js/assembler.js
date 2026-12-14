/**
 * Mini-CPU Simulator - Two-Pass Assembler & Disassembler
 * Supports academic Mini-CPU ISA (HALT, LOAD, ADD, STORE, SUB, JMP, JZ)
 * Directives: ORG, DATA, WORD, HEX, DEC, Labels, and Comments (; or //)
 */

import { OPCODES, OPCODE_NAMES, ADDR_MASK, WORD_MASK } from './constants.js';

export class Assembler {
  /**
   * Assemble source text into memory layout
   * Returns: { success: boolean, errors: Array, words: Map<address, value>, symbolTable: object }
   */
  static assemble(source) {
    const lines = source.split(/\r?\n/);
    const symbolTable = {};
    const errors = [];
    const memoryMap = new Map(); // address -> 16-bit value
    const lineAddressMap = []; // lineIndex -> address

    // ----------------------------------------------------
    // PASS 1: Symbol resolution & address assignment
    // ----------------------------------------------------
    let currentAddress = 0;

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      let rawLine = lines[lineNum];
      // Strip comments
      const commentIdx = rawLine.search(/;|\/\//);
      if (commentIdx !== -1) {
        rawLine = rawLine.substring(0, commentIdx);
      }
      const line = rawLine.trim();

      if (!line) {
        lineAddressMap.push(null);
        continue;
      }

      // Check for labels (e.g. "LOOP:" or "MY_VAR: DATA 5")
      let remaining = line;
      const labelMatch = remaining.match(/^([A-Za-z_][A-Za-z0-9_]*):/);
      if (labelMatch) {
        const labelName = labelMatch[1].toUpperCase();
        if (symbolTable[labelName] !== undefined) {
          errors.push({
            line: lineNum + 1,
            message: `Duplicate label definition: "${labelName}" already defined at address ${symbolTable[labelName].toString(16).toUpperCase()}h`
          });
        } else {
          symbolTable[labelName] = currentAddress;
        }
        remaining = remaining.substring(labelMatch[0].length).trim();
      }

      if (!remaining) {
        lineAddressMap.push(currentAddress);
        continue;
      }

      const tokens = remaining.split(/\s+/);
      const directiveOrOp = tokens[0].toUpperCase();

      if (directiveOrOp === 'ORG') {
        if (tokens.length < 2) {
          errors.push({ line: lineNum + 1, message: 'ORG directive requires an address operand' });
        } else {
          const parsedAddr = this.parseNumber(tokens[1]);
          if (parsedAddr === null || parsedAddr < 0 || parsedAddr > 0xFFF) {
            errors.push({ line: lineNum + 1, message: `Invalid ORG address: "${tokens[1]}". Must be 000h to FFFh.` });
          } else {
            currentAddress = parsedAddr;
          }
        }
        lineAddressMap.push(null);
      } else if (directiveOrOp === 'DATA' || directiveOrOp === 'WORD' || directiveOrOp === 'HEX' || directiveOrOp === 'DEC') {
        lineAddressMap.push(currentAddress);
        currentAddress = (currentAddress + 1) & ADDR_MASK;
      } else {
        // Instruction
        lineAddressMap.push(currentAddress);
        currentAddress = (currentAddress + 1) & ADDR_MASK;
      }
    }

    if (errors.length > 0) {
      return { success: false, errors, words: memoryMap, symbolTable };
    }

    // ----------------------------------------------------
    // PASS 2: Code & Data generation
    // ----------------------------------------------------
    currentAddress = 0;

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      let rawLine = lines[lineNum];
      const commentIdx = rawLine.search(/;|\/\//);
      if (commentIdx !== -1) {
        rawLine = rawLine.substring(0, commentIdx);
      }
      let line = rawLine.trim();

      if (!line) continue;

      // Strip label if present
      const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*):/);
      if (labelMatch) {
        line = line.substring(labelMatch[0].length).trim();
      }

      if (!line) continue;

      const tokens = line.split(/\s+/);
      const mnemonic = tokens[0].toUpperCase();

      if (mnemonic === 'ORG') {
        currentAddress = this.parseNumber(tokens[1]) & ADDR_MASK;
        continue;
      }

      if (mnemonic === 'DATA' || mnemonic === 'WORD' || mnemonic === 'HEX' || mnemonic === 'DEC') {
        if (tokens.length < 2) {
          errors.push({ line: lineNum + 1, message: `${mnemonic} requires a value` });
        } else {
          let val = null;
          const tokenVal = tokens[1].toUpperCase();
          if (symbolTable[tokenVal] !== undefined) {
            val = symbolTable[tokenVal];
          } else {
            val = this.parseNumber(tokens[1]);
          }

          if (val === null) {
            errors.push({ line: lineNum + 1, message: `Invalid data value: "${tokens[1]}"` });
          } else {
            memoryMap.set(currentAddress, val & WORD_MASK);
            currentAddress = (currentAddress + 1) & ADDR_MASK;
          }
        }
        continue;
      }

      // Instruction mnemonic validation
      if (OPCODES[mnemonic] === undefined) {
        errors.push({ line: lineNum + 1, message: `Unknown instruction or directive: "${mnemonic}"` });
        continue;
      }

      const opcode = OPCODES[mnemonic];

      if (mnemonic === 'HALT') {
        // HALT has no address operand; default address field is 000h
        const instructionWord = (opcode << 12) & WORD_MASK;
        memoryMap.set(currentAddress, instructionWord);
        currentAddress = (currentAddress + 1) & ADDR_MASK;
        continue;
      }

      // Instructions requiring operand: LOAD, ADD, STORE, SUB, JMP, JZ
      if (tokens.length < 2) {
        errors.push({ line: lineNum + 1, message: `Instruction "${mnemonic}" requires a target address or label operand` });
        continue;
      }

      const operandToken = tokens[1].toUpperCase();
      let targetAddress = null;

      if (symbolTable[operandToken] !== undefined) {
        targetAddress = symbolTable[operandToken];
      } else {
        targetAddress = this.parseNumber(operandToken);
      }

      if (targetAddress === null || isNaN(targetAddress)) {
        errors.push({ line: lineNum + 1, message: `Unresolved symbol or invalid address: "${tokens[1]}"` });
        continue;
      }

      if (targetAddress < 0 || targetAddress > 0xFFF) {
        errors.push({ line: lineNum + 1, message: `Address out of 12-bit range (000h - FFFh): ${targetAddress.toString(16).toUpperCase()}h` });
        continue;
      }

      const instructionWord = ((opcode << 12) | (targetAddress & ADDR_MASK)) & WORD_MASK;
      memoryMap.set(currentAddress, instructionWord);
      currentAddress = (currentAddress + 1) & ADDR_MASK;
    }

    return {
      success: errors.length === 0,
      errors,
      words: memoryMap,
      symbolTable
    };
  }

  /**
   * Disassemble a single 16-bit word into mnemonic and operand
   */
  static disassembleWord(word) {
    const opcode = (word >> 12) & 0xF;
    const address = word & ADDR_MASK;
    const addrHex = address.toString(16).toUpperCase().padStart(3, '0') + 'h';
    const wordHex = (word & WORD_MASK).toString(16).toUpperCase().padStart(4, '0') + 'h';

    switch (opcode) {
      case OPCODES.HALT:
        return { mnemonic: 'HALT', operand: '', text: 'HALT', isInstruction: true, opcode };
      case OPCODES.LOAD:
        return { mnemonic: 'LOAD', operand: addrHex, text: `LOAD ${addrHex}`, isInstruction: true, opcode };
      case OPCODES.ADD:
        return { mnemonic: 'ADD', operand: addrHex, text: `ADD ${addrHex}`, isInstruction: true, opcode };
      case OPCODES.STORE:
        return { mnemonic: 'STORE', operand: addrHex, text: `STORE ${addrHex}`, isInstruction: true, opcode };
      case OPCODES.SUB:
        return { mnemonic: 'SUB', operand: addrHex, text: `SUB ${addrHex}`, isInstruction: true, opcode };
      case OPCODES.JMP:
        return { mnemonic: 'JMP', operand: addrHex, text: `JMP ${addrHex}`, isInstruction: true, opcode };
      case OPCODES.JZ:
        return { mnemonic: 'JZ', operand: addrHex, text: `JZ ${addrHex}`, isInstruction: true, opcode };
      default:
        return { mnemonic: 'DATA', operand: wordHex, text: `DATA ${wordHex}`, isInstruction: false, opcode };
    }
  }

  /**
   * Disassemble continuous memory range
   */
  static disassembleRange(memory, start = 0, length = 64) {
    const output = [];
    for (let i = 0; i < length; i++) {
      const addr = (start + i) & ADDR_MASK;
      const word = memory.get(addr);
      const dis = this.disassembleWord(word);
      output.push({
        address: addr,
        addressHex: addr.toString(16).toUpperCase().padStart(3, '0') + 'h',
        word,
        wordHex: (word & WORD_MASK).toString(16).toUpperCase().padStart(4, '0') + 'h',
        ...dis
      });
    }
    return output;
  }

  /**
   * Flexible number parser supporting:
   * - Hex with 'h' suffix: 064h, 1Fh, FFFh
   * - Hex with '0x' prefix: 0x064, 0x1F
   * - Binary with 'b' suffix or '0b' prefix: 1010b, 0b1010
   * - Decimal: 5, -3, 100
   */
  static parseNumber(str) {
    if (!str) return null;
    let s = str.trim();

    // Hex with 'h' or 'H' suffix
    if (/^[0-9A-Fa-f]+[hH]$/.test(s)) {
      return parseInt(s.slice(0, -1), 16);
    }

    // Hex with '0x' or '0X'
    if (/^0[xX][0-9A-Fa-f]+$/.test(s)) {
      return parseInt(s.substring(2), 16);
    }

    // Binary with 'b' suffix
    if (/^[01]+[bB]$/.test(s)) {
      return parseInt(s.slice(0, -1), 2);
    }

    // Binary with '0b' prefix
    if (/^0[bB][01]+$/.test(s)) {
      return parseInt(s.substring(2), 2);
    }

    // Signed or unsigned decimal
    if (/^-?[0-9]+$/.test(s)) {
      const n = parseInt(s, 10);
      return (n < 0) ? ((n + 0x10000) & WORD_MASK) : n;
    }

    return null;
  }
}
