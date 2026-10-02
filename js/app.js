/**
 * Main Application Controller for CPU Scheduling Simulator
 */

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  const state = {
    processes: [],
    currentAlgorithm: 'fcfs',
    timeQuantum: 3,
    contextSwitch: 0,
    higherIsPriority: false,
    nextId: 5,
    activeTab: 'tab-simulator'
  };

  // Initialize Engines
  const simulator = new window.CPUSimulator();
  const comparator = new window.AlgorithmComparator();

  // Cache DOM Elements
  const dom = {
    // Nav tabs
    tabButtons: document.querySelectorAll('.nav-tab-btn'),
    tabPanes: document.querySelectorAll('.tab-pane'),

    // Presets & Algorithm controls
    presetSelect: document.getElementById('preset-select'),
    presetDesc: document.getElementById('preset-desc'),
    algoSelect: document.getElementById('algo-select'),
    quantumField: document.getElementById('quantum-field-wrapper'),
    quantumInput: document.getElementById('time-quantum-input'),
    contextSwitchInput: document.getElementById('context-switch-input'),
    priorityHigherCheck: document.getElementById('priority-higher-check'),

    // Process Table & Form
    processTableBody: document.getElementById('process-table-body'),
    btnAddProcess: document.getElementById('btn-add-process'),
    btnRandomGen: document.getElementById('btn-random-generate'),
    btnClearAll: document.getElementById('btn-clear-all'),
    btnExportJson: document.getElementById('btn-export-json'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    inputImportFile: document.getElementById('input-import-file'),
    btnImportJson: document.getElementById('btn-import-json'),

    // Add row inputs
    inputName: document.getElementById('input-proc-name'),
    inputArrival: document.getElementById('input-proc-arrival'),
    inputBurst: document.getElementById('input-proc-burst'),
    inputPriority: document.getElementById('input-proc-priority'),

    // Theme toggle
    btnThemeToggle: document.getElementById('btn-theme-toggle'),

    // Toast container
    toastContainer: document.getElementById('toast-container')
  };

  // Utility: Show Toast Notification
  function showToast(message, icon = 'ℹ️') {
    if (!dom.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-8px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  // Load Preset
  function loadPreset(presetKey) {
    if (!window.CPUPresets?.PRESETS[presetKey]) return;
    const preset = window.CPUPresets.PRESETS[presetKey];

    state.processes = JSON.parse(JSON.stringify(preset.processes));
    state.timeQuantum = preset.quantum || 3;
    state.contextSwitch = preset.contextSwitch || 0;
    state.higherIsPriority = Boolean(preset.higherIsPriority);
    state.nextId = state.processes.length + 1;

    if (dom.presetDesc) dom.presetDesc.textContent = preset.description;
    if (dom.quantumInput) dom.quantumInput.value = state.timeQuantum;
    if (dom.contextSwitchInput) dom.contextSwitchInput.value = state.contextSwitch;
    if (dom.priorityHigherCheck) dom.priorityHigherCheck.checked = state.higherIsPriority;

    renderProcessTable();
    runAndRefresh();
    showToast(`Loaded "${preset.name}" preset`, '📁');
  }

  // Render Process Table
  function renderProcessTable() {
    if (!dom.processTableBody) return;

    if (state.processes.length === 0) {
      dom.processTableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-dim); padding: 2rem;">
            No processes in queue. Add processes or load a preset above.
          </td>
        </tr>
      `;
      return;
    }

    dom.processTableBody.innerHTML = state.processes
      .map((p, idx) => `
        <tr data-id="${p.id}">
          <td>
            <div class="proc-cell">
              <input type="color" class="color-picker-inline" value="${p.color}" data-id="${p.id}" style="border:none; width:22px; height:22px; border-radius:50%; cursor:pointer; background:none;" />
              <input type="text" class="form-control inline-edit edit-name" data-id="${p.id}" value="${p.name}" style="width: 80px; padding: 2px 6px;" />
            </div>
          </td>
          <td>
            <input type="number" min="0" class="form-control inline-edit edit-arrival" data-id="${p.id}" value="${p.arrivalTime}" style="width: 75px; padding: 2px 6px;" />
          </td>
          <td>
            <input type="number" min="1" class="form-control inline-edit edit-burst" data-id="${p.id}" value="${p.burstTime}" style="width: 75px; padding: 2px 6px;" />
          </td>
          <td>
            <input type="number" min="0" class="form-control inline-edit edit-priority" data-id="${p.id}" value="${p.priority}" style="width: 75px; padding: 2px 6px;" />
          </td>
          <td style="text-align: right;">
            <button class="btn-remove-proc" data-id="${p.id}" title="Remove process">🗑️</button>
          </td>
        </tr>
      `)
      .join('');

    // Bind inline edits
    dom.processTableBody.querySelectorAll('.inline-edit').forEach(input => {
      input.addEventListener('change', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'), 10);
        const proc = state.processes.find(p => p.id === id);
        if (!proc) return;

        if (e.target.classList.contains('edit-name')) {
          proc.name = e.target.value.trim() || `P${id}`;
        } else if (e.target.classList.contains('edit-arrival')) {
          proc.arrivalTime = Math.max(0, parseInt(e.target.value, 10) || 0);
        } else if (e.target.classList.contains('edit-burst')) {
          proc.burstTime = Math.max(1, parseInt(e.target.value, 10) || 1);
        } else if (e.target.classList.contains('edit-priority')) {
          proc.priority = parseInt(e.target.value, 10) || 1;
        }

        runAndRefresh();
      });
    });

    // Bind color picker inline
    dom.processTableBody.querySelectorAll('.color-picker-inline').forEach(picker => {
      picker.addEventListener('input', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'), 10);
        const proc = state.processes.find(p => p.id === id);
        if (proc) {
          proc.color = e.target.value;
          runAndRefresh();
        }
      });
    });

    // Bind remove buttons
    dom.processTableBody.querySelectorAll('.btn-remove-proc').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        state.processes = state.processes.filter(p => p.id !== id);
        renderProcessTable();
        runAndRefresh();
        showToast(`Process P${id} removed`, '🗑️');
      });
    });
  }

  // Master Run and UI Update
  function runAndRefresh() {
    if (!window.CPUScheduler) return;

    // Toggle Time Quantum visibility
    const isRR = state.currentAlgorithm === 'rr';
    if (dom.quantumField) {
      dom.quantumField.style.display = isRR ? 'flex' : 'none';
    }

    if (state.processes.length === 0) return;

    const options = {
      timeQuantum: state.timeQuantum,
      contextSwitch: state.contextSwitch,
      higherIsPriority: state.higherIsPriority
    };

    // Run active algorithm for simulator
    const result = window.CPUScheduler.runAlgorithm(state.currentAlgorithm, state.processes, options);
    simulator.loadResult(result);

    // If comparison tab active or pre-rendering
    comparator.compareAll(state.processes, options);
  }

  // Add Process Handler
  function handleAddProcess() {
    const name = dom.inputName.value.trim() || `P${state.nextId}`;
    const arrival = Math.max(0, parseInt(dom.inputArrival.value, 10) || 0);
    const burst = Math.max(1, parseInt(dom.inputBurst.value, 10) || 1);
    const priority = parseInt(dom.inputPriority.value, 10) || 1;
    const color = window.CPUPresets.getRandomColor(state.processes.length);

    state.processes.push({
      id: state.nextId++,
      name: name,
      arrivalTime: arrival,
      burstTime: burst,
      priority: priority,
      color: color
    });

    // Reset input fields
    dom.inputName.value = `P${state.nextId}`;
    dom.inputBurst.value = '4';
    dom.inputArrival.value = '0';
    dom.inputPriority.value = '1';

    renderProcessTable();
    runAndRefresh();
    showToast(`Added ${name} (Burst: ${burst}u)`, '➕');
  }

  // Random Processes Generator
  function handleRandomGenerate() {
    const count = Math.floor(Math.random() * 3) + 4; // 4 to 6 procs
    state.processes = window.CPUPresets.generateRandomProcesses(count, 10, 10, 5);
    state.nextId = count + 1;
    renderProcessTable();
    runAndRefresh();
    showToast(`Generated ${count} randomized processes`, '🎲');
  }

  // Clear All
  function handleClearAll() {
    if (confirm('Are you sure you want to clear all processes?')) {
      state.processes = [];
      state.nextId = 1;
      renderProcessTable();
      simulator.loadResult({
        algorithm: state.currentAlgorithm,
        processes: [],
        timeline: [],
        snapshots: [],
        logs: [],
        metrics: { avgTurnaroundTime: 0, avgWaitingTime: 0, avgResponseTime: 0, cpuUtilization: 0, throughput: 0 }
      });
      showToast('All processes cleared', '🧹');
    }
  }

  // Export JSON
  function handleExportJson() {
    const data = JSON.stringify({
      version: '1.0',
      algorithm: state.currentAlgorithm,
      timeQuantum: state.timeQuantum,
      contextSwitch: state.contextSwitch,
      higherIsPriority: state.higherIsPriority,
      processes: state.processes
    }, null, 2);

    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cpu-scheduling-workload-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported workload configuration to JSON', '💾');
  }

  // Export CSV
  function handleExportCsv() {
    if (state.processes.length === 0) {
      showToast('No processes to export', '⚠️');
      return;
    }
    const headers = ['Process ID', 'Name', 'Arrival Time', 'Burst Time', 'Priority'];
    const rows = state.processes.map(p => [p.id, p.name, p.arrivalTime, p.burstTime, p.priority]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `processes-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported processes to CSV', '📄');
  }

  // Import JSON
  function handleImportJson(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (Array.isArray(parsed.processes)) {
          state.processes = parsed.processes;
          if (parsed.algorithm) state.currentAlgorithm = parsed.algorithm;
          if (parsed.timeQuantum) state.timeQuantum = parsed.timeQuantum;
          if (parsed.contextSwitch) state.contextSwitch = parsed.contextSwitch;
          if (parsed.higherIsPriority !== undefined) state.higherIsPriority = parsed.higherIsPriority;

          // Sync controls
          if (dom.algoSelect) dom.algoSelect.value = state.currentAlgorithm;
          if (dom.quantumInput) dom.quantumInput.value = state.timeQuantum;
          if (dom.contextSwitchInput) dom.contextSwitchInput.value = state.contextSwitch;
          if (dom.priorityHigherCheck) dom.priorityHigherCheck.checked = state.higherIsPriority;

          state.nextId = Math.max(...state.processes.map(p => p.id), 0) + 1;
          renderProcessTable();
          runAndRefresh();
          showToast(`Imported ${state.processes.length} processes from file`, '📥');
        } else {
          showToast('Invalid JSON file format', '❌');
        }
      } catch (err) {
        showToast('Failed to parse JSON file', '❌');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  // Tab Switching
  function setupTabs() {
    dom.tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        dom.tabButtons.forEach(b => b.classList.remove('active'));
        dom.tabPanes.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        const activePane = document.getElementById(target);
        if (activePane) activePane.classList.add('active');
        state.activeTab = target;

        if (target === 'tab-comparison') {
          comparator.compareAll(state.processes, {
            timeQuantum: state.timeQuantum,
            contextSwitch: state.contextSwitch,
            higherIsPriority: state.higherIsPriority
          });
        }
      });
    });
  }

  // Setup Event Listeners
  function initListeners() {
    setupTabs();

    if (dom.presetSelect) {
      dom.presetSelect.addEventListener('change', (e) => {
        loadPreset(e.target.value);
      });
    }

    if (dom.algoSelect) {
      dom.algoSelect.addEventListener('change', (e) => {
        state.currentAlgorithm = e.target.value;
        runAndRefresh();
        showToast(`Switched to ${dom.algoSelect.options[dom.algoSelect.selectedIndex].text}`, '⚙️');
      });
    }

    if (dom.quantumInput) {
      dom.quantumInput.addEventListener('change', (e) => {
        state.timeQuantum = Math.max(1, parseInt(e.target.value, 10) || 1);
        runAndRefresh();
      });
    }

    if (dom.contextSwitchInput) {
      dom.contextSwitchInput.addEventListener('change', (e) => {
        state.contextSwitch = Math.max(0, parseInt(e.target.value, 10) || 0);
        runAndRefresh();
      });
    }

    if (dom.priorityHigherCheck) {
      dom.priorityHigherCheck.addEventListener('change', (e) => {
        state.higherIsPriority = e.target.checked;
        runAndRefresh();
      });
    }

    if (dom.btnAddProcess) dom.btnAddProcess.addEventListener('click', handleAddProcess);
    if (dom.btnRandomGen) dom.btnRandomGen.addEventListener('click', handleRandomGenerate);
    if (dom.btnClearAll) dom.btnClearAll.addEventListener('click', handleClearAll);
    if (dom.btnExportJson) dom.btnExportJson.addEventListener('click', handleExportJson);
    if (dom.btnExportCsv) dom.btnExportCsv.addEventListener('click', handleExportCsv);
    if (dom.btnImportJson) dom.btnImportJson.addEventListener('click', () => dom.inputImportFile.click());
    if (dom.inputImportFile) dom.inputImportFile.addEventListener('change', handleImportJson);

    // Theme Toggle
    if (dom.btnThemeToggle) {
      dom.btnThemeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        const isLight = document.body.classList.contains('light-theme');
        dom.btnThemeToggle.textContent = isLight ? '🌙' : '☀️';
        showToast(isLight ? 'Switched to Light Theme' : 'Switched to Dark Theme', '🎨');
      });
    }
  }

  // Boot Application
  initListeners();
  loadPreset('galvin'); // Load classic Galvin benchmark as default
});
