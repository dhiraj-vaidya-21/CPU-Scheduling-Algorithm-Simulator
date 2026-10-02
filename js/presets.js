/**
 * Standard Presets and Random Process Generator
 */

const PRESETS = {
  galvin: {
    name: 'OS Textbook Standard (Silberschatz/Galvin)',
    description: 'Classic textbook benchmark comparing FCFS, SJF, and Round Robin on 4 processes with varied burst times.',
    higherIsPriority: false,
    quantum: 4,
    contextSwitch: 0,
    processes: [
      { id: 1, name: 'P1', arrivalTime: 0, burstTime: 8, priority: 3, color: '#38bdf8' },
      { id: 2, name: 'P2', arrivalTime: 1, burstTime: 4, priority: 1, color: '#a855f7' },
      { id: 3, name: 'P3', arrivalTime: 2, burstTime: 9, priority: 4, color: '#10b981' },
      { id: 4, name: 'P4', arrivalTime: 3, burstTime: 5, priority: 2, color: '#f59e0b' }
    ]
  },
  convoy: {
    name: 'Convoy Effect Demonstration',
    description: 'A long CPU-bound process arrives first, holding up short I/O-bound processes. Demonstrates why FCFS can have terrible average waiting time.',
    higherIsPriority: false,
    quantum: 4,
    contextSwitch: 0,
    processes: [
      { id: 1, name: 'P1', arrivalTime: 0, burstTime: 24, priority: 2, color: '#ef4444' },
      { id: 2, name: 'P2', arrivalTime: 1, burstTime: 3, priority: 1, color: '#06b6d4' },
      { id: 3, name: 'P3', arrivalTime: 2, burstTime: 3, priority: 1, color: '#22c55e' }
    ]
  },
  starvation: {
    name: 'Priority & Preemptive Starvation',
    description: 'A low-priority long job (P1) is starved as higher-priority short jobs keep arriving, highlighting the need for aging in real OS kernels.',
    higherIsPriority: false,
    quantum: 2,
    contextSwitch: 0,
    processes: [
      { id: 1, name: 'P1 (Victim)', arrivalTime: 0, burstTime: 12, priority: 5, color: '#f97316' },
      { id: 2, name: 'P2', arrivalTime: 2, burstTime: 3, priority: 1, color: '#6366f1' },
      { id: 3, name: 'P3', arrivalTime: 4, burstTime: 3, priority: 1, color: '#ec4899' },
      { id: 4, name: 'P4', arrivalTime: 6, burstTime: 2, priority: 1, color: '#14b8a6' }
    ]
  },
  rrOptimal: {
    name: 'Round Robin Quantum Comparison',
    description: 'A balanced set of interactive tasks designed to evaluate responsiveness when tuning time quantum (q=2 vs q=4 vs q=8).',
    higherIsPriority: false,
    quantum: 3,
    contextSwitch: 1,
    processes: [
      { id: 1, name: 'P1', arrivalTime: 0, burstTime: 6, priority: 2, color: '#3b82f6' },
      { id: 2, name: 'P2', arrivalTime: 1, burstTime: 4, priority: 1, color: '#8b5cf6' },
      { id: 3, name: 'P3', arrivalTime: 3, burstTime: 7, priority: 3, color: '#10b981' },
      { id: 4, name: 'P4', arrivalTime: 5, burstTime: 3, priority: 2, color: '#f59e0b' }
    ]
  },
  cpuIdle: {
    name: 'Staggered Arrival & CPU Idle Gaps',
    description: 'Processes arrive with gaps in between, demonstrating CPU idle states and response time metrics.',
    higherIsPriority: false,
    quantum: 2,
    contextSwitch: 0,
    processes: [
      { id: 1, name: 'P1', arrivalTime: 0, burstTime: 3, priority: 2, color: '#0ea5e9' },
      { id: 2, name: 'P2', arrivalTime: 6, burstTime: 4, priority: 1, color: '#d946ef' },
      { id: 3, name: 'P3', arrivalTime: 7, burstTime: 2, priority: 3, color: '#84cc16' },
      { id: 4, name: 'P4', arrivalTime: 14, burstTime: 5, priority: 1, color: '#eab308' }
    ]
  }
};

const COLOR_PALETTE = [
  '#38bdf8', // Sky Blue
  '#a855f7', // Purple
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#f97316', // Orange
  '#6366f1', // Indigo
  '#84cc16', // Lime
  '#14b8a6', // Teal
  '#e11d48', // Rose
  '#8b5cf6'  // Violet
];

function getRandomColor(index) {
  return COLOR_PALETTE[index % COLOR_PALETTE.length];
}

function generateRandomProcesses(count = 5, maxArrival = 10, maxBurst = 12, maxPriority = 5) {
  const processes = [];
  for (let i = 1; i <= count; i++) {
    processes.push({
      id: i,
      name: `P${i}`,
      arrivalTime: Math.floor(Math.random() * (maxArrival + 1)),
      burstTime: Math.max(1, Math.floor(Math.random() * maxBurst) + 1),
      priority: Math.max(1, Math.floor(Math.random() * maxPriority) + 1),
      color: getRandomColor(i - 1)
    });
  }
  // Sort primarily by arrival time for convenience
  processes.sort((a, b) => a.arrivalTime - b.arrivalTime || a.id - b.id);
  return processes;
}

if (typeof window !== 'undefined') {
  window.CPUPresets = {
    PRESETS,
    COLOR_PALETTE,
    getRandomColor,
    generateRandomProcesses
  };
}
