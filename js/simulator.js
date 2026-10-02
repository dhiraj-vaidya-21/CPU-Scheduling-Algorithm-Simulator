/**
 * CPU Scheduling Simulator Controller & Visualizer
 * Manages playback, step-by-step stepping, Gantt chart rendering, ready queue visualizer, and live logs.
 */

class CPUSimulator {
  constructor() {
    this.currentResult = null;
    this.currentTick = 0;
    this.isPlaying = false;
    this.timer = null;
    this.playbackSpeed = 1; // 1x = 800ms per tick
    this.baseInterval = 800;

    // DOM Element hooks
    this.dom = {
      ganttContainer: document.getElementById('gantt-chart-container'),
      ganttScrubber: document.getElementById('gantt-scrubber'),
      cpuCoreStatus: document.getElementById('cpu-core-status'),
      cpuProcessCard: document.getElementById('cpu-process-card'),
      readyQueueContainer: document.getElementById('ready-queue-container'),
      completedContainer: document.getElementById('completed-queue-container'),
      currentTimeDisplay: document.getElementById('current-time-display'),
      totalTimeDisplay: document.getElementById('total-time-display'),
      timelineSlider: document.getElementById('timeline-slider'),
      btnPlay: document.getElementById('btn-play'),
      btnPause: document.getElementById('btn-pause'),
      btnStepBack: document.getElementById('btn-step-back'),
      btnStepForward: document.getElementById('btn-step-forward'),
      btnReset: document.getElementById('btn-reset'),
      speedSlider: document.getElementById('speed-slider'),
      speedValue: document.getElementById('speed-value'),
      logContainer: document.getElementById('os-log-container'),
      metricsTableBody: document.getElementById('metrics-table-body'),
      summaryTAT: document.getElementById('summary-avg-tat'),
      summaryWT: document.getElementById('summary-avg-wt'),
      summaryRT: document.getElementById('summary-avg-rt'),
      summaryCPU: document.getElementById('summary-cpu-util'),
      summaryThroughput: document.getElementById('summary-throughput')
    };

    this.initEventListeners();
  }

  initEventListeners() {
    if (this.dom.btnPlay) {
      this.dom.btnPlay.addEventListener('click', () => this.play());
    }
    if (this.dom.btnPause) {
      this.dom.btnPause.addEventListener('click', () => this.pause());
    }
    if (this.dom.btnStepForward) {
      this.dom.btnStepForward.addEventListener('click', () => {
        this.pause();
        this.stepForward();
      });
    }
    if (this.dom.btnStepBack) {
      this.dom.btnStepBack.addEventListener('click', () => {
        this.pause();
        this.stepBack();
      });
    }
    if (this.dom.btnReset) {
      this.dom.btnReset.addEventListener('click', () => {
        this.pause();
        this.seekTo(0);
      });
    }
    if (this.dom.timelineSlider) {
      this.dom.timelineSlider.addEventListener('input', (e) => {
        this.pause();
        this.seekTo(parseInt(e.target.value, 10));
      });
    }
    if (this.dom.speedSlider) {
      this.dom.speedSlider.addEventListener('input', (e) => {
        this.playbackSpeed = parseFloat(e.target.value);
        if (this.dom.speedValue) {
          this.dom.speedValue.textContent = `${this.playbackSpeed}x`;
        }
        if (this.isPlaying) {
          this.pause();
          this.play();
        }
      });
    }
  }

  loadResult(result) {
    this.pause();
    this.currentResult = result;
    this.currentTick = 0;

    const maxTime = result.snapshots.length > 0 ? result.snapshots[result.snapshots.length - 1].time : 0;

    if (this.dom.timelineSlider) {
      this.dom.timelineSlider.min = 0;
      this.dom.timelineSlider.max = maxTime;
      this.dom.timelineSlider.value = 0;
    }
    if (this.dom.totalTimeDisplay) {
      this.dom.totalTimeDisplay.textContent = `${maxTime} ms`;
    }

    this.renderGanttChart();
    this.renderMetricsTable();
    this.renderSummaryCards();
    this.renderLogsList();
    this.updateLiveViews();
  }

  play() {
    if (!this.currentResult) return;
    if (this.isPlaying) return;

    const maxTime = this.currentResult.snapshots[this.currentResult.snapshots.length - 1]?.time || 0;
    if (this.currentTick >= maxTime) {
      this.currentTick = 0;
    }

    this.isPlaying = true;
    this.updateControlsUI();

    const interval = Math.max(50, this.baseInterval / this.playbackSpeed);
    this.timer = setInterval(() => {
      if (this.currentTick < maxTime) {
        this.currentTick++;
        this.updateLiveViews();
      } else {
        this.pause();
      }
    }, interval);
  }

  pause() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.updateControlsUI();
  }

  stepForward() {
    if (!this.currentResult) return;
    const maxTime = this.currentResult.snapshots[this.currentResult.snapshots.length - 1]?.time || 0;
    if (this.currentTick < maxTime) {
      this.currentTick++;
      this.updateLiveViews();
    }
  }

  stepBack() {
    if (!this.currentResult) return;
    if (this.currentTick > 0) {
      this.currentTick--;
      this.updateLiveViews();
    }
  }

  seekTo(tick) {
    if (!this.currentResult) return;
    const maxTime = this.currentResult.snapshots[this.currentResult.snapshots.length - 1]?.time || 0;
    this.currentTick = Math.max(0, Math.min(tick, maxTime));
    this.updateLiveViews();
  }

  updateControlsUI() {
    if (this.dom.btnPlay && this.dom.btnPause) {
      if (this.isPlaying) {
        this.dom.btnPlay.classList.add('hidden');
        this.dom.btnPause.classList.remove('hidden');
      } else {
        this.dom.btnPlay.classList.remove('hidden');
        this.dom.btnPause.classList.add('hidden');
      }
    }
  }

  /**
   * Renders the visual Gantt timeline with blocks, markers, and hover tooltips
   */
  renderGanttChart() {
    if (!this.dom.ganttContainer || !this.currentResult) return;
    const container = this.dom.ganttContainer;
    container.innerHTML = '';

    const timeline = this.currentResult.timeline;
    if (timeline.length === 0) {
      container.innerHTML = '<div class="empty-state">No execution blocks to display.</div>';
      return;
    }

    const totalDuration = timeline[timeline.length - 1].end;
    if (totalDuration === 0) return;

    // Timeline wrapper
    const wrapper = document.createElement('div');
    wrapper.className = 'gantt-wrapper';

    // Blocks bar
    const bar = document.createElement('div');
    bar.className = 'gantt-bar';

    // Time axis
    const axis = document.createElement('div');
    axis.className = 'gantt-axis';

    // Playback scrubber cursor line
    const scrubber = document.createElement('div');
    scrubber.className = 'gantt-live-scrubber';
    scrubber.id = 'gantt-live-scrubber';
    bar.appendChild(scrubber);

    let accumulatedWidth = 0;

    timeline.forEach((block, index) => {
      const duration = block.end - block.start;
      const widthPct = (duration / totalDuration) * 100;

      const blockEl = document.createElement('div');
      blockEl.className = 'gantt-block';
      blockEl.style.width = `${widthPct}%`;

      if (block.isIdle) {
        blockEl.classList.add('gantt-idle');
        blockEl.innerHTML = `
          <span class="block-label">Idle</span>
          <span class="block-duration">${duration}u</span>
        `;
        blockEl.setAttribute('data-tooltip', `Idle State: t=${block.start} to t=${block.end} (${duration} units)`);
      } else if (block.isContextSwitch) {
        blockEl.classList.add('gantt-cs');
        blockEl.innerHTML = `
          <span class="block-label">CS</span>
          <span class="block-duration">${duration}u</span>
        `;
        blockEl.setAttribute('data-tooltip', `Context Switch: Dispatch overhead t=${block.start} to t=${block.end} (${duration} units)`);
      } else {
        blockEl.classList.add('gantt-process');
        blockEl.style.backgroundColor = block.color;
        blockEl.innerHTML = `
          <span class="block-label">${block.name}</span>
          <span class="block-duration">${duration}u</span>
        `;
        blockEl.setAttribute(
          'data-tooltip',
          `${block.name}: Executed from t=${block.start} to t=${block.end} (${duration} units)`
        );
      }

      // Clicking block seeks directly to its start
      blockEl.addEventListener('click', () => {
        this.pause();
        this.seekTo(block.start);
      });

      bar.appendChild(blockEl);

      // Add time marker on axis for start (if first) and end
      if (index === 0) {
        const markStart = document.createElement('span');
        markStart.className = 'axis-marker marker-start';
        markStart.style.left = '0%';
        markStart.textContent = block.start;
        axis.appendChild(markStart);
      }

      accumulatedWidth += widthPct;
      const markEnd = document.createElement('span');
      markEnd.className = 'axis-marker';
      markEnd.style.left = `${Math.min(100, accumulatedWidth)}%`;
      markEnd.textContent = block.end;
      axis.appendChild(markEnd);
    });

    wrapper.appendChild(bar);
    wrapper.appendChild(axis);
    container.appendChild(wrapper);
  }

  /**
   * Updates ready queue, CPU core card, log selection, and scrubber position for currentTick
   */
  updateLiveViews() {
    if (!this.currentResult) return;

    if (this.dom.currentTimeDisplay) {
      this.dom.currentTimeDisplay.textContent = `${this.currentTick} ms`;
    }
    if (this.dom.timelineSlider) {
      this.dom.timelineSlider.value = this.currentTick;
    }

    // Update Gantt Scrubber position
    const totalTime = this.currentResult.snapshots[this.currentResult.snapshots.length - 1]?.time || 1;
    const scrubber = document.getElementById('gantt-live-scrubber');
    if (scrubber && totalTime > 0) {
      const pct = (this.currentTick / totalTime) * 100;
      scrubber.style.left = `${pct}%`;
      scrubber.style.display = 'block';
    }

    // Get snapshot at current tick
    const snapshot = this.currentResult.snapshots[this.currentTick] || this.currentResult.snapshots[this.currentResult.snapshots.length - 1];

    if (!snapshot) return;

    // 1. Update CPU Core Visual
    if (this.dom.cpuProcessCard && this.dom.cpuCoreStatus) {
      if (snapshot.isIdle) {
        this.dom.cpuCoreStatus.textContent = 'CPU IDLE';
        this.dom.cpuCoreStatus.className = 'cpu-badge idle';
        this.dom.cpuProcessCard.innerHTML = `
          <div class="cpu-idle-state">
            <div class="cpu-idle-icon">💤</div>
            <div class="cpu-idle-text">CPU is waiting for processes to arrive</div>
            <div class="cpu-idle-sub">No tasks in Ready Queue</div>
          </div>
        `;
      } else if (snapshot.isContextSwitch) {
        this.dom.cpuCoreStatus.textContent = 'CONTEXT SWITCH';
        this.dom.cpuCoreStatus.className = 'cpu-badge cs';
        this.dom.cpuProcessCard.innerHTML = `
          <div class="cpu-cs-state">
            <div class="cpu-cs-spinner"></div>
            <div class="cpu-cs-title">Kernel Dispatch Latency</div>
            <div class="cpu-cs-desc">Saving registers & loading next PCB state</div>
          </div>
        `;
      } else if (snapshot.currentProcess) {
        const proc = snapshot.currentProcess;
        this.dom.cpuCoreStatus.textContent = 'EXECUTING';
        this.dom.cpuCoreStatus.className = 'cpu-badge running';
        this.dom.cpuProcessCard.innerHTML = `
          <div class="cpu-running-box" style="--proc-color: ${proc.color}; border-color: ${proc.color}">
            <div class="cpu-proc-header">
              <span class="cpu-proc-badge" style="background: ${proc.color}">${proc.name}</span>
              <span class="cpu-proc-priority">Priority: ${proc.priority}</span>
            </div>
            <div class="cpu-proc-metrics">
              <div class="metric-pill">
                <span class="pill-label">Total Burst</span>
                <span class="pill-val">${proc.burstTime}u</span>
              </div>
              <div class="metric-pill">
                <span class="pill-label">Remaining</span>
                <span class="pill-val highlight">${snapshot.currentProcess.remainingTime}u</span>
              </div>
              <div class="metric-pill">
                <span class="pill-label">Arrival</span>
                <span class="pill-val">${proc.arrivalTime}u</span>
              </div>
            </div>
            <div class="cpu-progress-bar">
              <div class="cpu-progress-fill" style="width: ${((proc.burstTime - snapshot.currentProcess.remainingTime) / proc.burstTime) * 100}%; background: ${proc.color};"></div>
            </div>
          </div>
        `;
      } else {
        this.dom.cpuCoreStatus.textContent = 'FINISHED';
        this.dom.cpuCoreStatus.className = 'cpu-badge finished';
        this.dom.cpuProcessCard.innerHTML = `
          <div class="cpu-completed-state">
            <div class="cpu-completed-icon">✅</div>
            <div class="cpu-completed-text">All scheduled tasks completed!</div>
          </div>
        `;
      }
    }

    // 2. Update Ready Queue Visual
    if (this.dom.readyQueueContainer) {
      if (snapshot.readyQueue.length === 0) {
        this.dom.readyQueueContainer.innerHTML = '<div class="queue-empty">Ready Queue is empty.</div>';
      } else {
        this.dom.readyQueueContainer.innerHTML = snapshot.readyQueue
          .map(p => `
            <div class="ready-proc-chip" style="--chip-color: ${p.color}; border-left-color: ${p.color};">
              <div class="chip-top">
                <span class="chip-name" style="color: ${p.color};">${p.name}</span>
                <span class="chip-pri">P:${p.priority}</span>
              </div>
              <div class="chip-bottom">
                <span>Rem: <strong>${p.remainingTime}u</strong></span>
                <span>Arr: ${p.arrivalTime}</span>
              </div>
            </div>
          `)
          .join('');
      }
    }

    // 3. Highlight relevant OS Log Entry
    if (this.dom.logContainer) {
      const logItems = this.dom.logContainer.querySelectorAll('.os-log-item');
      let activeItem = null;
      logItems.forEach(item => {
        const itemTime = parseInt(item.getAttribute('data-time'), 10);
        if (itemTime <= this.currentTick) {
          item.classList.add('past');
          if (itemTime === this.currentTick) {
            item.classList.add('current');
            activeItem = item;
          } else {
            item.classList.remove('current');
          }
        } else {
          item.classList.remove('past', 'current');
        }
      });
      if (activeItem) {
        activeItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  /**
   * Renders the calculated per-process metrics table (TAT, WT, RT, CT)
   */
  renderMetricsTable() {
    if (!this.dom.metricsTableBody || !this.currentResult) return;
    const procs = this.currentResult.processes;

    this.dom.metricsTableBody.innerHTML = procs
      .map(p => `
        <tr>
          <td>
            <div class="proc-cell">
              <span class="proc-dot" style="background: ${p.color}"></span>
              <strong>${p.name}</strong>
            </div>
          </td>
          <td>${p.arrivalTime}</td>
          <td>${p.burstTime}</td>
          <td><span class="badge-priority">${p.priority}</span></td>
          <td><span class="val-ct">${p.completionTime}</span></td>
          <td><span class="val-tat">${p.turnaroundTime}</span></td>
          <td><span class="val-wt">${p.waitingTime}</span></td>
          <td><span class="val-rt">${p.responseTime}</span></td>
        </tr>
      `)
      .join('');
  }

  /**
   * Renders summary statistics (Averages, CPU utilization, Throughput)
   */
  renderSummaryCards() {
    if (!this.currentResult) return;
    const m = this.currentResult.metrics;

    if (this.dom.summaryTAT) this.dom.summaryTAT.textContent = `${m.avgTurnaroundTime.toFixed(2)} ms`;
    if (this.dom.summaryWT) this.dom.summaryWT.textContent = `${m.avgWaitingTime.toFixed(2)} ms`;
    if (this.dom.summaryRT) this.dom.summaryRT.textContent = `${m.avgResponseTime.toFixed(2)} ms`;
    if (this.dom.summaryCPU) this.dom.summaryCPU.textContent = `${m.cpuUtilization}%`;
    if (this.dom.summaryThroughput) this.dom.summaryThroughput.textContent = `${m.throughput} p/ms`;
  }

  /**
   * Renders all step explanation logs
   */
  renderLogsList() {
    if (!this.dom.logContainer || !this.currentResult) return;
    const logs = this.currentResult.logs;

    this.dom.logContainer.innerHTML = logs
      .map(l => `
        <div class="os-log-item" data-time="${l.time}">
          <span class="log-time">[t = ${l.time}]</span>
          <span class="log-text">${l.text}</span>
        </div>
      `)
      .join('');
  }
}

if (typeof window !== 'undefined') {
  window.CPUSimulator = CPUSimulator;
}
