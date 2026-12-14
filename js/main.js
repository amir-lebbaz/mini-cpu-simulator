/**
 * Mini-CPU Simulator - Main Application Entry Point
 */

import { Memory } from './memory.js';
import { CPU } from './cpu.js';
import { BusAnimator } from './bus-animator.js';
import { LearningPanel } from './learning-panel.js';
import { UIController } from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Core Hardware Models
  const memory = new Memory();
  const cpu = new CPU(memory);

  // 2. Initialize Visual Bus Animator on Canvas
  const busCanvas = document.getElementById('bus-canvas');
  const busAnimator = new BusAnimator(busCanvas);

  // 3. Initialize Auxiliary Educational Modules
  const learningPanel = new LearningPanel();

  // Render sub-panels
  const addressingContainer = document.getElementById('panel-addressing-modes');
  const flagsCalcContainer = document.getElementById('panel-flags-calculator');

  if (addressingContainer) {
    learningPanel.renderAddressingModesUI(addressingContainer);
  }
  if (flagsCalcContainer) {
    learningPanel.renderFlagsCalculatorUI(flagsCalcContainer);
  }

  // 4. Initialize Master UI Controller
  const ui = new UIController(cpu, memory, busAnimator, learningPanel);

  // 5. Tab Switching for Auxiliary Panels
  const tabButtons = document.querySelectorAll('.drawer-tab-btn');
  const tabContents = document.querySelectorAll('.drawer-pane');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const targetTab = e.currentTarget.dataset.tab;

      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      e.currentTarget.classList.add('active');
      const pane = document.getElementById(`pane-${targetTab}`);
      if (pane) {
        pane.classList.add('active');
      }

      // Re-render responsive views if needed
      if (targetTab === 'addressing') {
        learningPanel.updateAddressingDisplay();
      } else if (targetTab === 'calculator') {
        learningPanel.updateFlagsCalcDisplay();
      }
    });
  });

  // Window resize hook for bus animations
  window.addEventListener('resize', () => {
    busAnimator.resize();
  });

  console.log('🚀 Mini-CPU Academic Simulator initialized successfully.');
});
