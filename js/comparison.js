/**
 * Algorithm Comparison Engine & Visual Stacked Gantts / Bar Charts
 */

class AlgorithmComparator {
  constructor() {
    this.dom = {
      container: document.getElementById('comparison-matrix-container'),
      barsContainer: document.getElementById('comparison-bars-container'),
      stackedGanttsContainer: document.getElementById('comparison-stacked-gantts'),
      insightsContainer: document.getElementById('comparison-insights'),
      metricSelector: document.getElementById('comparison-metric-select')
    };

    if (this.dom.metricSelector) {
      this.dom.metricSelector.addEventListener('change', () => {
        if (this.lastResults) {
          this.renderComparativeBars(this.lastResults, this.dom.metricSelector.value);
        }
      });
    }

    this.lastResults = null;
  }

  compareAll(processes, options = {}) {
    if (!window.CPUScheduler) return;

    const algos = [
      { key: 'fcfs', name: 'FCFS (First-Come First-Served)' },
      { key: 'sjf', name: 'SJF (Shortest Job First - Non-Preemptive)' },
      { key: 'srtf', name: 'SRTF (Shortest Remaining Time First)' },
      { key: 'rr', name: `Round Robin (q = ${options.timeQuantum || 2})` },
      { key: 'priority_np', name: 'Priority (Non-Preemptive)' },
      { key: 'priority_p', name: 'Priority (Preemptive)' },
      { key: 'ljf', name: 'LJF (Longest Job First)' },
      { key: 'lrtf', name: 'LRTF (Longest Remaining Time First)' }
    ];

    const results = algos.map(item => {
      const res = window.CPUScheduler.runAlgorithm(item.key, processes, options);
      return {
        key: item.key,
        name: item.name,
        result: res,
        metrics: res.metrics
      };
    });

    this.lastResults = results;
    this.renderComparisonTable(results);
    const activeMetric = this.dom.metricSelector ? this.dom.metricSelector.value : 'avgWaitingTime';
    this.renderComparativeBars(results, activeMetric);
    this.renderStackedGantts(results);
    this.renderInsights(results);
  }

  renderComparisonTable(results) {
    if (!this.dom.container) return;

    // Find best values
    const minWT = Math.min(...results.map(r => r.metrics.avgWaitingTime));
    const minTAT = Math.min(...results.map(r => r.metrics.avgTurnaroundTime));
    const minRT = Math.min(...results.map(r => r.metrics.avgResponseTime));
    const maxCPU = Math.max(...results.map(r => r.metrics.cpuUtilization));
    const maxThroughput = Math.max(...results.map(r => r.metrics.throughput));

    let html = `
      <div class="table-responsive">
        <table class="comparison-table">
          <thead>
            <tr>
              <th>Algorithm</th>
              <th>Avg Waiting Time</th>
              <th>Avg Turnaround Time</th>
              <th>Avg Response Time</th>
              <th>CPU Utilization</th>
              <th>Throughput</th>
              <th>Total Duration</th>
            </tr>
          </thead>
          <tbody>
    `;

    results.forEach(r => {
      const isBestWT = Math.abs(r.metrics.avgWaitingTime - minWT) < 0.001;
      const isBestTAT = Math.abs(r.metrics.avgTurnaroundTime - minTAT) < 0.001;
      const isBestRT = Math.abs(r.metrics.avgResponseTime - minRT) < 0.001;

      html += `
        <tr>
          <td class="font-semibold text-primary">
            ${r.name}
            ${isBestWT ? '<span class="badge-winner">🏆 Best WT</span>' : ''}
          </td>
          <td class="${isBestWT ? 'best-metric' : ''}">${r.metrics.avgWaitingTime.toFixed(2)} ms</td>
          <td class="${isBestTAT ? 'best-metric' : ''}">${r.metrics.avgTurnaroundTime.toFixed(2)} ms</td>
          <td class="${isBestRT ? 'best-metric' : ''}">${r.metrics.avgResponseTime.toFixed(2)} ms</td>
          <td>${r.metrics.cpuUtilization}%</td>
          <td>${r.metrics.throughput} p/ms</td>
          <td>${r.metrics.totalExecutionTime} ms</td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
      </div>
    `;

    this.dom.container.innerHTML = html;
  }

  renderComparativeBars(results, metricKey = 'avgWaitingTime') {
    if (!this.dom.barsContainer) return;

    const metricLabels = {
      avgWaitingTime: 'Average Waiting Time (Lower is Better)',
      avgTurnaroundTime: 'Average Turnaround Time (Lower is Better)',
      avgResponseTime: 'Average Response Time (Lower is Better)',
      cpuUtilization: 'CPU Utilization % (Higher is Better)',
      throughput: 'Throughput (Higher is Better)'
    };

    const isLowerBetter = !['cpuUtilization', 'throughput'].includes(metricKey);
    const values = results.map(r => r.metrics[metricKey]);
    const maxVal = Math.max(...values, 0.0001);
    const minVal = Math.min(...values);

    let html = `
      <div class="bars-metric-title">${metricLabels[metricKey] || metricKey}</div>
      <div class="bars-list">
    `;

    results.forEach(r => {
      const val = r.metrics[metricKey];
      const pct = maxVal > 0 ? (val / maxVal) * 100 : 0;
      const isBest = isLowerBetter ? Math.abs(val - minVal) < 0.001 : Math.abs(val - maxVal) < 0.001;

      html += `
        <div class="bar-row ${isBest ? 'is-best-row' : ''}">
          <div class="bar-label-col">
            <span class="bar-algo-name">${r.name.split('(')[0].trim()}</span>
            ${isBest ? '<span class="badge-mini-star">★ Best</span>' : ''}
          </div>
          <div class="bar-track-col">
            <div class="bar-fill ${isBest ? 'bar-fill-gold' : ''}" style="width: ${Math.max(6, pct)}%;">
              <span class="bar-fill-val">${typeof val === 'number' ? (metricKey === 'throughput' ? val.toFixed(4) : val.toFixed(2)) : val}</span>
            </div>
          </div>
        </div>
      `;
    });

    html += `</div>`;
    this.dom.barsContainer.innerHTML = html;
  }

  renderStackedGantts(results) {
    if (!this.dom.stackedGanttsContainer) return;

    // Find the max end time among all algorithms to align x-axes
    const maxEnd = Math.max(...results.map(r => {
      const tl = r.result.timeline;
      return tl.length > 0 ? tl[tl.length - 1].end : 0;
    }), 1);

    let html = `<div class="stacked-gantts-list">`;

    results.forEach(r => {
      const tl = r.result.timeline;
      html += `
        <div class="stacked-gantt-item">
          <div class="stacked-gantt-header">
            <strong>${r.name}</strong>
            <span class="stacked-gantt-meta">WT: ${r.metrics.avgWaitingTime.toFixed(2)} ms | TAT: ${r.metrics.avgTurnaroundTime.toFixed(2)} ms</span>
          </div>
          <div class="stacked-gantt-bar">
      `;

      tl.forEach(b => {
        const dur = b.end - b.start;
        const widthPct = (dur / maxEnd) * 100;
        if (b.isIdle) {
          html += `<div class="gantt-block gantt-idle" style="width: ${widthPct}%;" title="Idle (${dur}u)"><span>Idle</span></div>`;
        } else if (b.isContextSwitch) {
          html += `<div class="gantt-block gantt-cs" style="width: ${widthPct}%;" title="Context Switch (${dur}u)"><span>CS</span></div>`;
        } else {
          html += `<div class="gantt-block gantt-process" style="width: ${widthPct}%; background-color: ${b.color};" title="${b.name} (${dur}u)"><span>${b.name}</span></div>`;
        }
      });

      html += `
          </div>
        </div>
      `;
    });

    html += `</div>`;
    this.dom.stackedGanttsContainer.innerHTML = html;
  }

  renderInsights(results) {
    if (!this.dom.insightsContainer) return;

    // Find best performers
    const sortedByWT = [...results].sort((a, b) => a.metrics.avgWaitingTime - b.metrics.avgWaitingTime);
    const sortedByTAT = [...results].sort((a, b) => a.metrics.avgTurnaroundTime - b.metrics.avgTurnaroundTime);
    const sortedByRT = [...results].sort((a, b) => a.metrics.avgResponseTime - b.metrics.avgResponseTime);

    const bestWT = sortedByWT[0];
    const worstWT = sortedByWT[sortedByWT.length - 1];
    const bestRT = sortedByRT[0];

    const fcfs = results.find(r => r.key === 'fcfs');
    const srtf = results.find(r => r.key === 'srtf');
    const sjf = results.find(r => r.key === 'sjf');
    const rr = results.find(r => r.key === 'rr');

    const insights = [];

    // Optimal waiting time insight
    insights.push(`
      <div class="insight-card highlight">
        <div class="insight-icon">🏆</div>
        <div class="insight-body">
          <div class="insight-title">Optimal Waiting Time: ${bestWT.name}</div>
          <div class="insight-desc">
            <strong>${bestWT.name}</strong> delivered the lowest average waiting time of <strong>${bestWT.metrics.avgWaitingTime.toFixed(2)} ms</strong>. 
            In contrast, <strong>${worstWT.name}</strong> resulted in <strong>${worstWT.metrics.avgWaitingTime.toFixed(2)} ms</strong> 
            (a difference of ${(worstWT.metrics.avgWaitingTime - bestWT.metrics.avgWaitingTime).toFixed(2)} ms).
          </div>
        </div>
      </div>
    `);

    // Convoy / Shortest job analysis
    if (fcfs && (sjf || srtf)) {
      const sjfWT = srtf ? srtf.metrics.avgWaitingTime : sjf.metrics.avgWaitingTime;
      if (fcfs.metrics.avgWaitingTime > sjfWT) {
        insights.push(`
          <div class="insight-card">
            <div class="insight-icon">⚡</div>
            <div class="insight-body">
              <div class="insight-title">Convoy Effect Mitigation</div>
              <div class="insight-desc">
                FCFS has an average waiting time of ${fcfs.metrics.avgWaitingTime.toFixed(2)} ms. 
                Prioritizing shorter bursts via SJF/SRTF reduced waiting time down to ${sjfWT.toFixed(2)} ms 
                because shorter tasks did not have to wait for longer preceding jobs to complete.
              </div>
            </div>
          </div>
        `);
      }
    }

    // Response time insight (Interactive systems)
    if (rr) {
      insights.push(`
        <div class="insight-card">
          <div class="insight-icon">⏱️</div>
          <div class="insight-body">
            <div class="insight-title">Interactive Responsiveness (Round Robin)</div>
            <div class="insight-desc">
              Round Robin provided an average response time of <strong>${rr.metrics.avgResponseTime.toFixed(2)} ms</strong>. 
              By time-slicing the CPU, every process received early attention, preventing any single task from monopolizing the core.
            </div>
          </div>
        </div>
      `);
    }

    this.dom.insightsContainer.innerHTML = insights.join('');
  }
}

if (typeof window !== 'undefined') {
  window.AlgorithmComparator = AlgorithmComparator;
}
