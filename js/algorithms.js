/**
 * CPU Scheduling Algorithms Engine
 * Supports: FCFS, SJF (NP), SRTF (P), Round Robin, Priority (NP), Priority (P), LJF, LRTF
 * Includes Context Switch overhead and per-tick state snapshots for live playback.
 */

// Helper to deep clone process objects
function cloneProcesses(processes) {
  return processes.map(p => ({
    id: p.id,
    name: p.name || `P${p.id}`,
    arrivalTime: Number(p.arrivalTime),
    burstTime: Number(p.burstTime),
    remainingTime: Number(p.burstTime),
    priority: Number(p.priority ?? 1),
    color: p.color || '#3b82f6',
    startTime: -1,
    completionTime: -1,
    waitingTime: 0,
    turnaroundTime: 0,
    responseTime: -1
  }));
}

// Result structure builder
function createScheduleResult(algorithmName, processes, timeline, snapshots, logs) {
  const procs = cloneProcesses(processes);
  const procMap = new Map();
  procs.forEach(p => procMap.set(p.id, p));

  // Calculate metrics from timeline
  timeline.forEach(block => {
    if (block.isIdle || block.isContextSwitch) return;
    const p = procMap.get(block.processId);
    if (p) {
      if (p.startTime === -1) {
        p.startTime = block.start;
        p.responseTime = block.start - p.arrivalTime;
      }
      p.completionTime = Math.max(p.completionTime, block.end);
    }
  });

  let totalTAT = 0;
  let totalWT = 0;
  let totalRT = 0;
  let minArrival = Infinity;
  let maxCompletion = 0;

  procs.forEach(p => {
    if (p.completionTime !== -1) {
      p.turnaroundTime = p.completionTime - p.arrivalTime;
      p.waitingTime = p.turnaroundTime - p.burstTime;
      // In case responseTime wasn't set (e.g. 0 burst time edge case)
      if (p.responseTime === -1) p.responseTime = 0;

      totalTAT += p.turnaroundTime;
      totalWT += p.waitingTime;
      totalRT += p.responseTime;
      minArrival = Math.min(minArrival, p.arrivalTime);
      maxCompletion = Math.max(maxCompletion, p.completionTime);
    }
  });

  const totalTime = maxCompletion - (minArrival === Infinity ? 0 : minArrival);
  const totalBusyTime = timeline
    .filter(b => !b.isIdle && !b.isContextSwitch)
    .reduce((sum, b) => sum + (b.end - b.start), 0);
  
  const totalContextSwitchTime = timeline
    .filter(b => b.isContextSwitch)
    .reduce((sum, b) => sum + (b.end - b.start), 0);

  const n = procs.length;
  const cpuUtilization = totalTime > 0 ? (totalBusyTime / totalTime) * 100 : 0;
  const throughput = totalTime > 0 ? (n / totalTime) : 0;

  return {
    algorithm: algorithmName,
    processes: procs,
    timeline: timeline,
    snapshots: snapshots, // tick-by-tick state for interactive playback
    logs: logs,
    metrics: {
      avgTurnaroundTime: n > 0 ? totalTAT / n : 0,
      avgWaitingTime: n > 0 ? totalWT / n : 0,
      avgResponseTime: n > 0 ? totalRT / n : 0,
      cpuUtilization: Number(cpuUtilization.toFixed(2)),
      throughput: Number(throughput.toFixed(4)),
      totalExecutionTime: totalTime,
      totalBusyTime: totalBusyTime,
      totalContextSwitchTime: totalContextSwitchTime,
      totalProcesses: n
    }
  };
}

/**
 * First-Come, First-Served (FCFS)
 */
function scheduleFCFS(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const processes = cloneProcesses(inputProcesses);
  // Sort by Arrival Time, then by ID
  processes.sort((a, b) => a.arrivalTime - b.arrivalTime || a.id - b.id);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  // Find overall max completion
  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];

  logs.push({ time: 0, text: 'Simulation started with First-Come, First-Served (FCFS).' });

  while (completed.length < processes.length) {
    // Check arrivals at currentTime
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} arrived and entered the Ready Queue.` });
        unarrived.splice(i, 1);
      }
    }

    if (readyQueue.length === 0) {
      // CPU is idle until next process arrives
      if (unarrived.length > 0) {
        // Find next arrival time
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({
          isIdle: true,
          start: currentTime,
          end: nextArrival,
          label: 'Idle'
        });
        logs.push({ time: currentTime, text: `CPU is idle until t=${nextArrival}.` });

        // Record idle snapshots
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    // Pick first process in queue (FCFS order)
    const proc = readyQueue.shift();

    // Context switch if switching process
    if (cs > 0 && lastPid !== null && lastPid !== proc.id) {
      timeline.push({
        isContextSwitch: true,
        start: currentTime,
        end: currentTime + cs,
        label: 'CS'
      });
      logs.push({ time: currentTime, text: `Context Switch: Dispatch latency ${cs} units.` });
      for (let t = currentTime; t < currentTime + cs; t++) {
        snapshots.push({
          time: t,
          currentProcess: null,
          readyQueue: [proc, ...readyQueue].map(p => ({ ...p })),
          isIdle: false,
          isContextSwitch: true,
          completedCount: completed.length
        });
      }
      currentTime += cs;
    }

    lastPid = proc.id;
    const startTime = currentTime;
    const burst = proc.burstTime;
    const endTime = startTime + burst;

    timeline.push({
      processId: proc.id,
      name: proc.name,
      color: proc.color,
      start: startTime,
      end: endTime,
      isIdle: false,
      isContextSwitch: false
    });

    logs.push({ time: startTime, text: `${proc.name} allocated to CPU for ${burst} units (t=${startTime} to t=${endTime}).` });

    for (let t = startTime; t < endTime; t++) {
      // Check for arrivals during this time slice
      for (let i = unarrived.length - 1; i >= 0; i--) {
        if (unarrived[i].arrivalTime === t && t > startTime) {
          readyQueue.push(unarrived[i]);
          logs.push({ time: t, text: `${unarrived[i].name} arrived and joined Ready Queue.` });
          unarrived.splice(i, 1);
        }
      }

      snapshots.push({
        time: t,
        currentProcess: { ...proc, remainingTime: endTime - t },
        readyQueue: readyQueue.map(p => ({ ...p })),
        isIdle: false,
        isContextSwitch: false,
        completedCount: completed.length
      });
    }

    currentTime = endTime;
    completed.push(proc);
    logs.push({ time: currentTime, text: `${proc.name} completed execution at t=${currentTime}.` });
  }

  // Final completion snapshot
  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('FCFS', processes, timeline, snapshots, logs);
}

/**
 * Shortest Job First (SJF) - Non-Preemptive
 */
function scheduleSJF(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];

  logs.push({ time: 0, text: 'Simulation started with Shortest Job First (Non-Preemptive).' });

  while (completed.length < processes.length) {
    // Collect arrivals
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} (Burst: ${unarrived[i].burstTime}) entered Ready Queue.` });
        unarrived.splice(i, 1);
      }
    }

    if (readyQueue.length === 0) {
      if (unarrived.length > 0) {
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU is idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    // Select process with shortest burstTime (tie-break by arrivalTime then ID)
    readyQueue.sort((a, b) => a.burstTime - b.burstTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
    const proc = readyQueue.shift();

    if (cs > 0 && lastPid !== null && lastPid !== proc.id) {
      timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
      logs.push({ time: currentTime, text: `Context Switch overhead: ${cs} units.` });
      for (let t = currentTime; t < currentTime + cs; t++) {
        snapshots.push({
          time: t,
          currentProcess: null,
          readyQueue: [proc, ...readyQueue].map(p => ({ ...p })),
          isIdle: false,
          isContextSwitch: true,
          completedCount: completed.length
        });
      }
      currentTime += cs;
    }

    lastPid = proc.id;
    const startTime = currentTime;
    const burst = proc.burstTime;
    const endTime = startTime + burst;

    timeline.push({
      processId: proc.id,
      name: proc.name,
      color: proc.color,
      start: startTime,
      end: endTime,
      isIdle: false,
      isContextSwitch: false
    });

    logs.push({ time: startTime, text: `${proc.name} (Shortest Burst = ${burst}) allocated to CPU.` });

    for (let t = startTime; t < endTime; t++) {
      for (let i = unarrived.length - 1; i >= 0; i--) {
        if (unarrived[i].arrivalTime === t && t > startTime) {
          readyQueue.push(unarrived[i]);
          readyQueue.sort((a, b) => a.burstTime - b.burstTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
          logs.push({ time: t, text: `${unarrived[i].name} (Burst: ${unarrived[i].burstTime}) entered Ready Queue.` });
          unarrived.splice(i, 1);
        }
      }
      snapshots.push({
        time: t,
        currentProcess: { ...proc, remainingTime: endTime - t },
        readyQueue: readyQueue.map(p => ({ ...p })),
        isIdle: false,
        isContextSwitch: false,
        completedCount: completed.length
      });
    }

    currentTime = endTime;
    completed.push(proc);
    logs.push({ time: currentTime, text: `${proc.name} completed execution at t=${currentTime}.` });
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('SJF', processes, timeline, snapshots, logs);
}

/**
 * Shortest Remaining Time First (SRTF) - Preemptive SJF
 */
function scheduleSRTF(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];
  let currentProcess = null;

  logs.push({ time: 0, text: 'Simulation started with Shortest Remaining Time First (SRTF Preemptive).' });

  while (completed.length < processes.length) {
    // Arrived processes
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} arrived (Burst: ${unarrived[i].burstTime}).` });
        unarrived.splice(i, 1);
      }
    }

    // Sort readyQueue by remainingTime -> arrivalTime -> id
    readyQueue.sort((a, b) => a.remainingTime - b.remainingTime || a.arrivalTime - b.arrivalTime || a.id - b.id);

    // Check if preemption needed
    if (currentProcess) {
      if (readyQueue.length > 0 && readyQueue[0].remainingTime < currentProcess.remainingTime) {
        logs.push({
          time: currentTime,
          text: `Preemption! ${readyQueue[0].name} (Remaining: ${readyQueue[0].remainingTime}) preempts ${currentProcess.name} (Remaining: ${currentProcess.remainingTime}).`
        });
        readyQueue.push(currentProcess);
        readyQueue.sort((a, b) => a.remainingTime - b.remainingTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
        currentProcess = null;
      }
    }

    if (!currentProcess) {
      if (readyQueue.length > 0) {
        const nextProc = readyQueue.shift();
        if (cs > 0 && lastPid !== null && lastPid !== nextProc.id) {
          // Context switch
          timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
          logs.push({ time: currentTime, text: `Context Switch to ${nextProc.name} (${cs} units).` });
          for (let t = currentTime; t < currentTime + cs; t++) {
            snapshots.push({
              time: t,
              currentProcess: null,
              readyQueue: [nextProc, ...readyQueue].map(p => ({ ...p })),
              isIdle: false,
              isContextSwitch: true,
              completedCount: completed.length
            });
          }
          currentTime += cs;
          // After CS, re-check arrivals
          for (let i = unarrived.length - 1; i >= 0; i--) {
            if (unarrived[i].arrivalTime <= currentTime) {
              readyQueue.push(unarrived[i]);
              logs.push({ time: currentTime, text: `${unarrived[i].name} arrived during CS.` });
              unarrived.splice(i, 1);
            }
          }
          readyQueue.sort((a, b) => a.remainingTime - b.remainingTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
        }
        currentProcess = nextProc;
        lastPid = currentProcess.id;
      } else if (unarrived.length > 0) {
        // Idle
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    // Execute current process for 1 time unit
    const tickStart = currentTime;
    const tickEnd = currentTime + 1;

    // Check if we can merge with previous block in timeline
    const lastBlock = timeline[timeline.length - 1];
    if (lastBlock && !lastBlock.isIdle && !lastBlock.isContextSwitch && lastBlock.processId === currentProcess.id && lastBlock.end === tickStart) {
      lastBlock.end = tickEnd;
    } else {
      timeline.push({
        processId: currentProcess.id,
        name: currentProcess.name,
        color: currentProcess.color,
        start: tickStart,
        end: tickEnd,
        isIdle: false,
        isContextSwitch: false
      });
    }

    snapshots.push({
      time: tickStart,
      currentProcess: { ...currentProcess },
      readyQueue: readyQueue.map(p => ({ ...p })),
      isIdle: false,
      isContextSwitch: false,
      completedCount: completed.length
    });

    currentProcess.remainingTime -= 1;
    currentTime = tickEnd;

    if (currentProcess.remainingTime === 0) {
      logs.push({ time: currentTime, text: `${currentProcess.name} finished execution at t=${currentTime}.` });
      completed.push(currentProcess);
      currentProcess = null;
    }
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('SRTF', processes, timeline, snapshots, logs);
}

/**
 * Round Robin (RR)
 */
function scheduleRoundRobin(inputProcesses, options = {}) {
  const quantum = Math.max(1, Number(options.timeQuantum || 2));
  const cs = Number(options.contextSwitch || 0);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes].sort((a, b) => a.arrivalTime - b.arrivalTime || a.id - b.id);

  logs.push({ time: 0, text: `Simulation started with Round Robin (Time Quantum = ${quantum}).` });

  while (completed.length < processes.length) {
    // Arrived processes
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} arrived and added to queue.` });
        unarrived.splice(i, 1);
      }
    }

    if (readyQueue.length === 0) {
      if (unarrived.length > 0) {
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    const proc = readyQueue.shift();

    if (cs > 0 && lastPid !== null && lastPid !== proc.id) {
      timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
      logs.push({ time: currentTime, text: `Context Switch to ${proc.name} (${cs} units).` });
      for (let t = currentTime; t < currentTime + cs; t++) {
        snapshots.push({
          time: t,
          currentProcess: null,
          readyQueue: [proc, ...readyQueue].map(p => ({ ...p })),
          isIdle: false,
          isContextSwitch: true,
          completedCount: completed.length
        });
      }
      currentTime += cs;

      // Check arrivals during CS
      for (let i = unarrived.length - 1; i >= 0; i--) {
        if (unarrived[i].arrivalTime <= currentTime) {
          readyQueue.push(unarrived[i]);
          logs.push({ time: currentTime, text: `${unarrived[i].name} arrived during CS.` });
          unarrived.splice(i, 1);
        }
      }
    }

    lastPid = proc.id;
    const runDuration = Math.min(proc.remainingTime, quantum);
    const startTime = currentTime;
    const endTime = startTime + runDuration;

    timeline.push({
      processId: proc.id,
      name: proc.name,
      color: proc.color,
      start: startTime,
      end: endTime,
      isIdle: false,
      isContextSwitch: false
    });

    logs.push({
      time: startTime,
      text: `${proc.name} given CPU slice of ${runDuration} units (Remaining: ${proc.remainingTime} -> ${proc.remainingTime - runDuration}).`
    });

    for (let t = startTime; t < endTime; t++) {
      // Arrived during execution
      for (let i = unarrived.length - 1; i >= 0; i--) {
        if (unarrived[i].arrivalTime === t && t > startTime) {
          readyQueue.push(unarrived[i]);
          logs.push({ time: t, text: `${unarrived[i].name} arrived and appended to queue.` });
          unarrived.splice(i, 1);
        }
      }

      snapshots.push({
        time: t,
        currentProcess: { ...proc, remainingTime: proc.remainingTime - (t - startTime) },
        readyQueue: readyQueue.map(p => ({ ...p })),
        isIdle: false,
        isContextSwitch: false,
        completedCount: completed.length
      });
    }

    proc.remainingTime -= runDuration;
    currentTime = endTime;

    // Check arrivals at endTime
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} arrived.` });
        unarrived.splice(i, 1);
      }
    }

    if (proc.remainingTime > 0) {
      logs.push({ time: currentTime, text: `Quantum expired for ${proc.name}. Re-queued with ${proc.remainingTime} units remaining.` });
      readyQueue.push(proc);
    } else {
      logs.push({ time: currentTime, text: `${proc.name} completed execution.` });
      completed.push(proc);
    }
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('Round Robin', processes, timeline, snapshots, logs);
}

/**
 * Priority Scheduling (Non-Preemptive)
 */
function schedulePriorityNonPreemptive(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const higherIsPriority = Boolean(options.higherIsPriority);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];

  const comparePriority = (a, b) => {
    if (a.priority !== b.priority) {
      return higherIsPriority ? b.priority - a.priority : a.priority - b.priority;
    }
    return a.arrivalTime - b.arrivalTime || a.id - b.id;
  };

  logs.push({
    time: 0,
    text: `Simulation started with Priority (Non-Preemptive). Priority Mode: ${higherIsPriority ? 'Higher number = higher priority' : 'Lower number = higher priority'}.`
  });

  while (completed.length < processes.length) {
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} (Priority: ${unarrived[i].priority}) entered Ready Queue.` });
        unarrived.splice(i, 1);
      }
    }

    if (readyQueue.length === 0) {
      if (unarrived.length > 0) {
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    readyQueue.sort(comparePriority);
    const proc = readyQueue.shift();

    if (cs > 0 && lastPid !== null && lastPid !== proc.id) {
      timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
      logs.push({ time: currentTime, text: `Context switch overhead: ${cs} units.` });
      for (let t = currentTime; t < currentTime + cs; t++) {
        snapshots.push({
          time: t,
          currentProcess: null,
          readyQueue: [proc, ...readyQueue].map(p => ({ ...p })),
          isIdle: false,
          isContextSwitch: true,
          completedCount: completed.length
        });
      }
      currentTime += cs;
    }

    lastPid = proc.id;
    const startTime = currentTime;
    const burst = proc.burstTime;
    const endTime = startTime + burst;

    timeline.push({
      processId: proc.id,
      name: proc.name,
      color: proc.color,
      start: startTime,
      end: endTime,
      isIdle: false,
      isContextSwitch: false
    });

    logs.push({ time: startTime, text: `${proc.name} (Priority: ${proc.priority}) dispatched to CPU.` });

    for (let t = startTime; t < endTime; t++) {
      for (let i = unarrived.length - 1; i >= 0; i--) {
        if (unarrived[i].arrivalTime === t && t > startTime) {
          readyQueue.push(unarrived[i]);
          readyQueue.sort(comparePriority);
          logs.push({ time: t, text: `${unarrived[i].name} (Priority: ${unarrived[i].priority}) entered Ready Queue.` });
          unarrived.splice(i, 1);
        }
      }
      snapshots.push({
        time: t,
        currentProcess: { ...proc, remainingTime: endTime - t },
        readyQueue: readyQueue.map(p => ({ ...p })),
        isIdle: false,
        isContextSwitch: false,
        completedCount: completed.length
      });
    }

    currentTime = endTime;
    completed.push(proc);
    logs.push({ time: currentTime, text: `${proc.name} finished at t=${currentTime}.` });
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('Priority (NP)', processes, timeline, snapshots, logs);
}

/**
 * Priority Scheduling (Preemptive)
 */
function schedulePriorityPreemptive(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const higherIsPriority = Boolean(options.higherIsPriority);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];
  let currentProcess = null;

  const comparePriority = (a, b) => {
    if (a.priority !== b.priority) {
      return higherIsPriority ? b.priority - a.priority : a.priority - b.priority;
    }
    return a.arrivalTime - b.arrivalTime || a.id - b.id;
  };

  const isHigherPriority = (candidate, current) => {
    if (!current) return true;
    if (candidate.priority !== current.priority) {
      return higherIsPriority ? candidate.priority > current.priority : candidate.priority < current.priority;
    }
    return false;
  };

  logs.push({
    time: 0,
    text: `Simulation started with Priority (Preemptive). Priority Mode: ${higherIsPriority ? 'Higher number = higher priority' : 'Lower number = higher priority'}.`
  });

  while (completed.length < processes.length) {
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} (Priority: ${unarrived[i].priority}) arrived.` });
        unarrived.splice(i, 1);
      }
    }

    readyQueue.sort(comparePriority);

    // Preemption check
    if (currentProcess && readyQueue.length > 0 && isHigherPriority(readyQueue[0], currentProcess)) {
      logs.push({
        time: currentTime,
        text: `Preemption! ${readyQueue[0].name} (Priority ${readyQueue[0].priority}) preempts ${currentProcess.name} (Priority ${currentProcess.priority}).`
      });
      readyQueue.push(currentProcess);
      readyQueue.sort(comparePriority);
      currentProcess = null;
    }

    if (!currentProcess) {
      if (readyQueue.length > 0) {
        const nextProc = readyQueue.shift();
        if (cs > 0 && lastPid !== null && lastPid !== nextProc.id) {
          timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
          logs.push({ time: currentTime, text: `Context switch to ${nextProc.name} (${cs} units).` });
          for (let t = currentTime; t < currentTime + cs; t++) {
            snapshots.push({
              time: t,
              currentProcess: null,
              readyQueue: [nextProc, ...readyQueue].map(p => ({ ...p })),
              isIdle: false,
              isContextSwitch: true,
              completedCount: completed.length
            });
          }
          currentTime += cs;
          for (let i = unarrived.length - 1; i >= 0; i--) {
            if (unarrived[i].arrivalTime <= currentTime) {
              readyQueue.push(unarrived[i]);
              logs.push({ time: currentTime, text: `${unarrived[i].name} arrived during CS.` });
              unarrived.splice(i, 1);
            }
          }
          readyQueue.sort(comparePriority);
        }
        currentProcess = nextProc;
        lastPid = currentProcess.id;
      } else if (unarrived.length > 0) {
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    const tickStart = currentTime;
    const tickEnd = currentTime + 1;

    const lastBlock = timeline[timeline.length - 1];
    if (lastBlock && !lastBlock.isIdle && !lastBlock.isContextSwitch && lastBlock.processId === currentProcess.id && lastBlock.end === tickStart) {
      lastBlock.end = tickEnd;
    } else {
      timeline.push({
        processId: currentProcess.id,
        name: currentProcess.name,
        color: currentProcess.color,
        start: tickStart,
        end: tickEnd,
        isIdle: false,
        isContextSwitch: false
      });
    }

    snapshots.push({
      time: tickStart,
      currentProcess: { ...currentProcess },
      readyQueue: readyQueue.map(p => ({ ...p })),
      isIdle: false,
      isContextSwitch: false,
      completedCount: completed.length
    });

    currentProcess.remainingTime -= 1;
    currentTime = tickEnd;

    if (currentProcess.remainingTime === 0) {
      logs.push({ time: currentTime, text: `${currentProcess.name} completed execution at t=${currentTime}.` });
      completed.push(currentProcess);
      currentProcess = null;
    }
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('Priority (P)', processes, timeline, snapshots, logs);
}

/**
 * Longest Job First (LJF) - Non-Preemptive
 */
function scheduleLJF(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];

  logs.push({ time: 0, text: 'Simulation started with Longest Job First (LJF).' });

  while (completed.length < processes.length) {
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} (Burst: ${unarrived[i].burstTime}) arrived.` });
        unarrived.splice(i, 1);
      }
    }

    if (readyQueue.length === 0) {
      if (unarrived.length > 0) {
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    // Select Longest Burst First
    readyQueue.sort((a, b) => b.burstTime - a.burstTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
    const proc = readyQueue.shift();

    if (cs > 0 && lastPid !== null && lastPid !== proc.id) {
      timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
      logs.push({ time: currentTime, text: `Context switch to ${proc.name} (${cs} units).` });
      for (let t = currentTime; t < currentTime + cs; t++) {
        snapshots.push({
          time: t,
          currentProcess: null,
          readyQueue: [proc, ...readyQueue].map(p => ({ ...p })),
          isIdle: false,
          isContextSwitch: true,
          completedCount: completed.length
        });
      }
      currentTime += cs;
    }

    lastPid = proc.id;
    const startTime = currentTime;
    const burst = proc.burstTime;
    const endTime = startTime + burst;

    timeline.push({
      processId: proc.id,
      name: proc.name,
      color: proc.color,
      start: startTime,
      end: endTime,
      isIdle: false,
      isContextSwitch: false
    });

    logs.push({ time: startTime, text: `${proc.name} (Longest Burst = ${burst}) dispatched to CPU.` });

    for (let t = startTime; t < endTime; t++) {
      for (let i = unarrived.length - 1; i >= 0; i--) {
        if (unarrived[i].arrivalTime === t && t > startTime) {
          readyQueue.push(unarrived[i]);
          readyQueue.sort((a, b) => b.burstTime - a.burstTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
          logs.push({ time: t, text: `${unarrived[i].name} entered Ready Queue.` });
          unarrived.splice(i, 1);
        }
      }
      snapshots.push({
        time: t,
        currentProcess: { ...proc, remainingTime: endTime - t },
        readyQueue: readyQueue.map(p => ({ ...p })),
        isIdle: false,
        isContextSwitch: false,
        completedCount: completed.length
      });
    }

    currentTime = endTime;
    completed.push(proc);
    logs.push({ time: currentTime, text: `${proc.name} finished at t=${currentTime}.` });
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('LJF', processes, timeline, snapshots, logs);
}

/**
 * Longest Remaining Time First (LRTF) - Preemptive LJF
 */
function scheduleLRTF(inputProcesses, options = {}) {
  const cs = Number(options.contextSwitch || 0);
  const processes = cloneProcesses(inputProcesses);

  const timeline = [];
  const snapshots = [];
  const logs = [];
  let currentTime = 0;
  let lastPid = null;

  const readyQueue = [];
  const completed = [];
  const unarrived = [...processes];
  let currentProcess = null;

  logs.push({ time: 0, text: 'Simulation started with Longest Remaining Time First (LRTF Preemptive).' });

  while (completed.length < processes.length) {
    for (let i = unarrived.length - 1; i >= 0; i--) {
      if (unarrived[i].arrivalTime <= currentTime) {
        readyQueue.push(unarrived[i]);
        logs.push({ time: currentTime, text: `${unarrived[i].name} arrived.` });
        unarrived.splice(i, 1);
      }
    }

    readyQueue.sort((a, b) => b.remainingTime - a.remainingTime || a.arrivalTime - b.arrivalTime || a.id - b.id);

    if (currentProcess && readyQueue.length > 0 && readyQueue[0].remainingTime > currentProcess.remainingTime) {
      logs.push({
        time: currentTime,
        text: `Preemption! ${readyQueue[0].name} (Remaining: ${readyQueue[0].remainingTime}) preempts ${currentProcess.name} (Remaining: ${currentProcess.remainingTime}).`
      });
      readyQueue.push(currentProcess);
      readyQueue.sort((a, b) => b.remainingTime - a.remainingTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
      currentProcess = null;
    }

    if (!currentProcess) {
      if (readyQueue.length > 0) {
        const nextProc = readyQueue.shift();
        if (cs > 0 && lastPid !== null && lastPid !== nextProc.id) {
          timeline.push({ isContextSwitch: true, start: currentTime, end: currentTime + cs, label: 'CS' });
          logs.push({ time: currentTime, text: `Context switch to ${nextProc.name} (${cs} units).` });
          for (let t = currentTime; t < currentTime + cs; t++) {
            snapshots.push({
              time: t,
              currentProcess: null,
              readyQueue: [nextProc, ...readyQueue].map(p => ({ ...p })),
              isIdle: false,
              isContextSwitch: true,
              completedCount: completed.length
            });
          }
          currentTime += cs;
          for (let i = unarrived.length - 1; i >= 0; i--) {
            if (unarrived[i].arrivalTime <= currentTime) {
              readyQueue.push(unarrived[i]);
              logs.push({ time: currentTime, text: `${unarrived[i].name} arrived during CS.` });
              unarrived.splice(i, 1);
            }
          }
          readyQueue.sort((a, b) => b.remainingTime - a.remainingTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
        }
        currentProcess = nextProc;
        lastPid = currentProcess.id;
      } else if (unarrived.length > 0) {
        const nextArrival = Math.min(...unarrived.map(p => p.arrivalTime));
        timeline.push({ isIdle: true, start: currentTime, end: nextArrival, label: 'Idle' });
        logs.push({ time: currentTime, text: `CPU idle until t=${nextArrival}.` });
        for (let t = currentTime; t < nextArrival; t++) {
          snapshots.push({
            time: t,
            currentProcess: null,
            readyQueue: [],
            isIdle: true,
            isContextSwitch: false,
            completedCount: completed.length
          });
        }
        currentTime = nextArrival;
        continue;
      } else {
        break;
      }
    }

    const tickStart = currentTime;
    const tickEnd = currentTime + 1;

    const lastBlock = timeline[timeline.length - 1];
    if (lastBlock && !lastBlock.isIdle && !lastBlock.isContextSwitch && lastBlock.processId === currentProcess.id && lastBlock.end === tickStart) {
      lastBlock.end = tickEnd;
    } else {
      timeline.push({
        processId: currentProcess.id,
        name: currentProcess.name,
        color: currentProcess.color,
        start: tickStart,
        end: tickEnd,
        isIdle: false,
        isContextSwitch: false
      });
    }

    snapshots.push({
      time: tickStart,
      currentProcess: { ...currentProcess },
      readyQueue: readyQueue.map(p => ({ ...p })),
      isIdle: false,
      isContextSwitch: false,
      completedCount: completed.length
    });

    currentProcess.remainingTime -= 1;
    currentTime = tickEnd;

    if (currentProcess.remainingTime === 0) {
      logs.push({ time: currentTime, text: `${currentProcess.name} completed execution at t=${currentTime}.` });
      completed.push(currentProcess);
      currentProcess = null;
    }
  }

  snapshots.push({
    time: currentTime,
    currentProcess: null,
    readyQueue: [],
    isIdle: true,
    isContextSwitch: false,
    completedCount: completed.length
  });

  return createScheduleResult('LRTF', processes, timeline, snapshots, logs);
}

// Master execution dispatcher
function runAlgorithm(algorithmKey, processes, options = {}) {
  switch (algorithmKey) {
    case 'fcfs':
      return scheduleFCFS(processes, options);
    case 'sjf':
      return scheduleSJF(processes, options);
    case 'srtf':
      return scheduleSRTF(processes, options);
    case 'rr':
      return scheduleRoundRobin(processes, options);
    case 'priority_np':
      return schedulePriorityNonPreemptive(processes, options);
    case 'priority_p':
      return schedulePriorityPreemptive(processes, options);
    case 'ljf':
      return scheduleLJF(processes, options);
    case 'lrtf':
      return scheduleLRTF(processes, options);
    default:
      return scheduleFCFS(processes, options);
  }
}

// Export for module or global use
if (typeof window !== 'undefined') {
  window.CPUScheduler = {
    scheduleFCFS,
    scheduleSJF,
    scheduleSRTF,
    scheduleRoundRobin,
    schedulePriorityNonPreemptive,
    schedulePriorityPreemptive,
    scheduleLJF,
    scheduleLRTF,
    runAlgorithm
  };
}
