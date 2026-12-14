/**
 * Mini-CPU Simulator - Bus Animation Engine
 * Renders glowing, directional animated pulses and particles along:
 * - Address Bus (Blue #38bdf8)
 * - Data Bus (Red/Rose #f43f5e)
 * - Control Bus (Green/Amber #10b981 / #f59e0b)
 */

export class BusAnimator {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.particles = [];
    this.activeBuses = {
      address: false,
      data: false,
      control: false
    };
    this.busValues = {
      address: null,
      data: null,
      control: null
    };
    this.busDirections = {
      address: 'forward', // PC/RI -> RA -> RAM
      data: 'read'        // 'read': RAM -> DR -> RI/AC, 'write': AC -> DR -> RAM
    };

    this.nodes = {}; // Dynamic coordinates of registers and components
    this.animating = false;
    this.lastTime = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.startLoop();
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
    this.ctx.scale(dpr, dpr);
    this.updateNodePositions();
  }

  updateNodePositions() {
    if (!this.canvas) return;
    const parentRect = this.canvas.parentElement.getBoundingClientRect();

    const getCenter = (id) => {
      const el = document.getElementById(id);
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      return {
        x: r.left - parentRect.left + r.width / 2,
        y: r.top - parentRect.top + r.height / 2,
        left: r.left - parentRect.left,
        right: r.right - parentRect.left,
        top: r.top - parentRect.top,
        bottom: r.bottom - parentRect.top,
        width: r.width,
        height: r.height
      };
    };

    this.nodes = {
      pc: getCenter('node-pc'),
      ri: getCenter('node-ri'),
      decoder: getCenter('node-decoder'),
      sequencer: getCenter('node-sequencer'),
      ra: getCenter('node-ra'),
      dr: getCenter('node-dr'),
      ac: getCenter('node-ac'),
      alu: getCenter('node-alu'),
      flags: getCenter('node-flags'),
      ram: getCenter('node-ram-interface')
    };
  }

  setBusState(busState) {
    this.updateNodePositions();

    const addr = busState.addressBus;
    const data = busState.dataBus;
    const ctrl = busState.controlSignals;

    this.activeBuses.address = addr && addr.active;
    this.activeBuses.data = data && data.active;
    this.activeBuses.control = ctrl && (ctrl.read || ctrl.write || ctrl.aluOp !== null);

    this.busValues.address = addr ? addr.value : null;
    this.busValues.data = data ? data.value : null;
    this.busDirections.data = data ? data.direction : 'read';

    // Spawn burst particles if bus activated
    if (this.activeBuses.address) {
      this.spawnAddressParticles(addr.source, addr.target);
    }
    if (this.activeBuses.data) {
      this.spawnDataParticles(data.source, data.target, data.direction);
    }
  }

  spawnAddressParticles(source, target) {
    const route = this.getAddressRoute(source, target);
    if (!route || route.length < 2) return;

    for (let i = 0; i < 6; i++) {
      this.particles.push({
        type: 'address',
        route,
        segment: 0,
        t: Math.random() * 0.4,
        speed: 0.015 + Math.random() * 0.01,
        color: '#38bdf8',
        size: 3 + Math.random() * 2,
        glow: 8
      });
    }
  }

  spawnDataParticles(source, target, direction) {
    const route = this.getDataRoute(source, target, direction);
    if (!route || route.length < 2) return;

    for (let i = 0; i < 7; i++) {
      this.particles.push({
        type: 'data',
        route,
        segment: 0,
        t: Math.random() * 0.35,
        speed: 0.016 + Math.random() * 0.01,
        color: '#f43f5e',
        size: 3.5 + Math.random() * 2,
        glow: 10
      });
    }
  }

  getAddressRoute(source, target) {
    const n = this.nodes;
    if (!n.pc || !n.ra || !n.ram) return null;

    if (source === 'PC' && target === 'RA') {
      return [
        { x: n.pc.right, y: n.pc.y },
        { x: n.ra.x, y: n.pc.y },
        { x: n.ra.x, y: n.ra.top }
      ];
    }
    if (source === 'RA' && target === 'RAM') {
      return [
        { x: n.ra.right, y: n.ra.y },
        { x: n.ram.left, y: n.ra.y }
      ];
    }
    if (source === 'RI' && target === 'RA') {
      return [
        { x: n.ri.right, y: n.ri.y },
        { x: n.ra.x, y: n.ri.y },
        { x: n.ra.x, y: n.ra.top }
      ];
    }

    // Default Address Bus backbone: PC -> RA -> RAM
    return [
      { x: n.pc.right, y: n.pc.y },
      { x: n.ra.x, y: n.ra.top },
      { x: n.ra.right, y: n.ra.y },
      { x: n.ram.left, y: n.ram.top + 30 }
    ];
  }

  getDataRoute(source, target, direction) {
    const n = this.nodes;
    if (!n.dr || !n.ram) return null;

    if (direction === 'write') {
      // AC -> DR -> RAM
      return [
        { x: n.ac.left, y: n.ac.y },
        { x: n.dr.left, y: n.dr.y },
        { x: n.dr.right, y: n.dr.y },
        { x: n.ram.left, y: n.dr.y }
      ];
    }

    // Read: RAM -> DR -> RI / AC
    if (target === 'RI') {
      return [
        { x: n.ram.left, y: n.dr.y },
        { x: n.dr.right, y: n.dr.y },
        { x: n.dr.left, y: n.dr.y },
        { x: n.ri.right, y: n.ri.y }
      ];
    }

    if (target === 'AC') {
      return [
        { x: n.ram.left, y: n.dr.y },
        { x: n.dr.right, y: n.dr.y },
        { x: n.alu.x, y: n.dr.y },
        { x: n.alu.x, y: n.alu.top },
        { x: n.ac.x, y: n.ac.bottom }
      ];
    }

    // Default Data Bus backbone: RAM <-> DR <-> ALU / AC
    return [
      { x: n.ram.left, y: n.dr.y },
      { x: n.dr.right, y: n.dr.y },
      { x: n.dr.x, y: n.ac.y }
    ];
  }

  startLoop() {
    this.animating = true;
    const loop = (timestamp) => {
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  draw() {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);

    ctx.clearRect(0, 0, width, height);

    const n = this.nodes;
    if (!n.pc || !n.ra || !n.ram) return;

    // 1. Draw Static / Passive Bus Traces (subtle futuristic PCB tracks)
    this.drawBusTrack('address', '#0369a1', '#0ea5e9', this.activeBuses.address);
    this.drawBusTrack('data', '#9f1239', '#f43f5e', this.activeBuses.data);

    // 2. Animate and Render Active Particles
    this.updateAndDrawParticles(ctx);
  }

  drawBusTrack(busType, baseColor, glowColor, isActive) {
    const ctx = this.ctx;
    const n = this.nodes;
    if (!n.pc || !n.ra || !n.ram || !n.dr) return;

    ctx.save();
    ctx.lineWidth = isActive ? 3.5 : 2;
    ctx.strokeStyle = isActive ? glowColor : 'rgba(75, 85, 99, 0.35)';

    if (isActive) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 12;
    } else {
      ctx.shadowBlur = 0;
    }

    ctx.beginPath();
    if (busType === 'address') {
      // PC -> MAR/RA -> RAM Interface
      ctx.moveTo(n.pc.right, n.pc.y);
      ctx.lineTo(n.ra.left, n.pc.y);
      ctx.lineTo(n.ra.left, n.ra.y);

      ctx.moveTo(n.ra.right, n.ra.y);
      ctx.lineTo(n.ram.left, n.ra.y);

      // Branch to RI address field
      ctx.moveTo(n.ri.right, n.ri.y);
      ctx.lineTo(n.ra.left, n.ri.y);
    } else if (busType === 'data') {
      // RAM <-> DR <-> RI / AC / ALU
      ctx.moveTo(n.ram.left, n.dr.y);
      ctx.lineTo(n.dr.right, n.dr.y);

      ctx.moveTo(n.dr.left, n.dr.y);
      ctx.lineTo(n.alu.right || (n.dr.left - 40), n.dr.y);

      // Connect to AC
      ctx.lineTo(n.ac.right, n.ac.y);

      // Connect to RI data input
      ctx.moveTo(n.dr.left, n.dr.y);
      ctx.lineTo(n.ri.right, n.ri.y);
    }

    ctx.stroke();
    ctx.restore();
  }

  updateAndDrawParticles(ctx) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += p.speed;

      if (p.t >= 1) {
        p.segment++;
        p.t = 0;
        if (p.segment >= p.route.length - 1) {
          // Finished route
          this.particles.splice(i, 1);
          continue;
        }
      }

      const p0 = p.route[p.segment];
      const p1 = p.route[p.segment + 1];
      if (!p0 || !p1) {
        this.particles.splice(i, 1);
        continue;
      }

      const currX = p0.x + (p1.x - p0.x) * p.t;
      const currY = p0.y + (p1.y - p0.y) * p.t;

      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.glow;

      ctx.beginPath();
      ctx.arc(currX, currY, p.size, 0, Math.PI * 2);
      ctx.fill();

      // Tail trail effect
      ctx.lineWidth = p.size * 0.8;
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      const trailX = currX - (p1.x - p0.x) * 0.08;
      const trailY = currY - (p1.y - p0.y) * 0.08;
      ctx.moveTo(trailX, trailY);
      ctx.lineTo(currX, currY);
      ctx.stroke();

      ctx.restore();
    }
  }
}
