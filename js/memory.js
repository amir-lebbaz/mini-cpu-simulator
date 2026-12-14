/**
 * Mini-CPU Simulator - RAM Memory Module
 * Models 4096 words (000h - FFFh) of 16-bit wide memory.
 */

import { MEMORY_SIZE, WORD_MASK, ADDR_MASK } from './constants.js';

export class Memory {
  constructor() {
    this.size = MEMORY_SIZE;
    this.data = new Uint16Array(this.size);
    this.lastAccessedAddress = null;
    this.lastAccessType = null; // 'read' or 'write'
    this.listeners = [];
    this.modifiedAddresses = new Set();
  }

  /**
   * Read word at address (with access event emission)
   */
  read(address) {
    const addr = address & ADDR_MASK;
    const value = this.data[addr];
    this.lastAccessedAddress = addr;
    this.lastAccessType = 'read';
    this.notify('read', addr, value);
    return value;
  }

  /**
   * Write word at address (with access event emission)
   */
  write(address, value) {
    const addr = address & ADDR_MASK;
    const val = value & WORD_MASK;
    const prev = this.data[addr];
    this.data[addr] = val;
    this.lastAccessedAddress = addr;
    this.lastAccessType = 'write';
    this.modifiedAddresses.add(addr);
    this.notify('write', addr, val, prev);
    return val;
  }

  /**
   * Direct read without bus trigger
   */
  get(address) {
    return this.data[address & ADDR_MASK];
  }

  /**
   * Direct write without bus trigger
   */
  set(address, value) {
    const addr = address & ADDR_MASK;
    this.data[addr] = value & WORD_MASK;
    this.modifiedAddresses.add(addr);
    this.notify('change', addr, this.data[addr]);
  }

  /**
   * Clear all memory cells
   */
  clear() {
    this.data.fill(0);
    this.modifiedAddresses.clear();
    this.lastAccessedAddress = null;
    this.lastAccessType = null;
    this.notify('clear', null, null);
  }

  /**
   * Load an array of words starting at an address
   */
  loadBlock(startAddress, words) {
    let addr = startAddress & ADDR_MASK;
    for (let i = 0; i < words.length && addr < this.size; i++, addr++) {
      this.data[addr] = words[i] & WORD_MASK;
      this.modifiedAddresses.add(addr);
    }
    this.notify('load', startAddress, words.length);
  }

  /**
   * Subscribe to memory change/access events
   */
  subscribe(fn) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  notify(event, address, value, extra) {
    for (const fn of this.listeners) {
      try {
        fn({ event, address, value, extra, memory: this });
      } catch (err) {
        console.error('Memory subscriber error:', err);
      }
    }
  }

  /**
   * Get list of modified or non-zero addresses for fast inspection
   */
  getNonZeroCells() {
    const cells = [];
    for (let i = 0; i < this.size; i++) {
      if (this.data[i] !== 0) {
        cells.push({ address: i, value: this.data[i] });
      }
    }
    return cells;
  }
}
