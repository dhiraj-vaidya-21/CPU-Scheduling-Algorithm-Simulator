CPU Scheduling Algorithm Simulator & Benchmark Suite

An interactive, modern, and comprehensive web application for simulating, visualizing, and comparing Operating System CPU scheduling algorithms in real-time.
Built with Vanilla JavaScript, HTML5, and CSS3 featuring an obsidian dark-mode interface, glassmorphism aesthetics, live Gantt chart execution scrubbing, and step-by-step OS kernel narration.

Quick Start

Option 1: Direct Browser Launch
Simply double-click or open [index.html](file:///d:/CPU%20Scheduling%20Algorithm%20Simulator/index.html) in any modern browser (Google Chrome, Microsoft Edge, Firefox, Brave, Safari). No installation or build steps required.

Option 2: Local HTTP Server
Run a local static server using Python or Node:

```bash
# Using Python
python -m http.server 8080

# Or using npx serve
npx -y serve .
```

Then visit: [http://localhost:8080](http://localhost:8080)

Features & Capabilities
1. Supported Scheduling Algorithms
FCFS (First-Come, First-Served)
SJF (Shortest Job First - Non-Preemptive)
SRTF (Shortest Remaining Time First - Preemptive SJF)
Round Robin (RR) (Configurable Time Quantum $q$)
Priority Scheduling (Non-Preemptive)** (Configurable priority order convention)
Priority Scheduling (Preemptive)**
LJF (Longest Job First)
LRTF (Longest Remaining Time First)

2. Interactive Simulator & Execution Deck
Play, Pause, Step Forward (+1 tick), Step Backward (-1 tick), and Reset controls.
Speed Slider** (0.25x up to 3x real-time speed).
Interactive Gantt Timeline Scrubber: scrub through time or click on any execution block to jump to that moment.
Live CPU Core Visualizer: displays the currently executing process, remaining burst, progress bar, idle states, or context switches.
Live Ready Queue (RAM) Chips: shows processes waiting in queue, ordered according to the selected scheduling policy.
Kernel Decision & Narration Log: real-time step-by-step explanation explaining *why* the OS dispatcher scheduled or preempted each process.

3. Algorithm Comparison Suite (Side-by-Side)
Full Benchmark Matrix: compares all algorithms on the identical process queue.
Winner Badges: automatically identifies algorithms with lowest Average Waiting Time and Turnaround Time.
Comparative Bar Graphs: visualizes comparative metrics (Avg WT, Avg TAT, Avg RT, CPU Utilization, Throughput).
Stacked Comparative Gantt Timelines: all 8 algorithm timelines aligned on the exact same time axis.
Automated Kernel Insights: dynamic text analysis explaining convoy effect mitigation, response time advantages, and starvation risks.

4. Textbook Presets & Custom Workloads
Silberschatz / Galvin Standard: classic 4-process textbook problem.
Convoy Effect Demonstration: illustrates how a long process degrades FCFS waiting times compared to SJF.
Priority & Preemption Starvation: demonstrates process starvation and the necessity of aging mechanisms.
Round Robin Quantum Comparison: trade-offs between responsiveness and context-switch overhead.
Staggered Arrival with CPU Idle Gaps: demonstrates CPU idling between non-contiguous arrivals.
Random Workload Generator: generates randomized processes with customized burst and arrival parameters.
Import / Export: save and load workloads via JSON or export to CSV.

5. Configurable Real-World OS Parameters
Context Switch Overhead (Dispatch Latency): models kernel register-save and PCB reload latency between process switches.
Priority Inversion Toggle: supports both "Lower number = Higher priority" (standard UNIX/Linux convention) and "Higher number = Higher priority".
Time Quantum ($q$): adjustable time slice for Round Robin.

Formulas & Performance Metrics

| Metric | Formula | Description |
| :--- | :--- | :--- |
| **Completion Time (CT)** | Instant when process finishes | Measured at process termination |
| **Turnaround Time (TAT)** | $TAT = CT - AT$ | Total lifespan in the system |
| **Waiting Time (WT)** | $WT = TAT - BT$ | Total time spent idling in Ready Queue |
| **Response Time (RT)** | $RT = T_{\text{first CPU}} - AT$ | Delay before first CPU dispatch |
| **CPU Utilization** | $\frac{\text{Total Busy Time}}{\text{Total Time}} \times 100\%$ | Core efficiency percentage |
| **Throughput** | $\frac{\text{Completed Processes}}{\text{Total Time}}$ | Processes completed per unit time |

Screenshot
<img width="1917" height="950" alt="Screenshot 2026-12-05 211523" src="https://github.com/user-attachments/assets/bf185940-e5d5-467d-bebe-1b8796572186" />
<img width="1919" height="951" alt="Screenshot 2026-12-05 211543" src="https://github.com/user-attachments/assets/199b64af-9c7c-4fb7-a605-15c3fcdae171" />
<img width="1919" height="951" alt="Screenshot 2026-12-05 211616" src="https://github.com/user-attachments/assets/77b7a898-98f3-469f-9339-aef090fb7e4d" />

Project Architecture

```
CPU Scheduling Algorithm Simulator/
├── index.html            # Main semantic HTML structure & UI tabs
├── README.md             # Documentation & guide
├── css/
│   └── style.css         # Modern obsidian design system, glassmorphism & responsive layout
└── js/
    ├── algorithms.js     # Pure scheduling algorithm engines (FCFS, SJF, SRTF, RR, Priority, LJF/LRTF)
    ├── presets.js        # Standard OS textbook scenarios and random process generator
    ├── simulator.js      # Playback engine, Gantt chart renderer & CPU/queue visualizer
    ├── comparison.js     # Comparative matrix, stacked timelines & automated insights
    └── app.js            # Main application event controller & storage handlers
```
