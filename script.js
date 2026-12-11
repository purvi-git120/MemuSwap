// ============================================
// INTERACTIVE MEMORY SWAPPING SIMULATOR
// ============================================

const DEFAULT_RAM = 500;
const MIN_RAM = 100;
let totalRAM = DEFAULT_RAM;
let processes = [];
let nextColor = 0;

const colorClasses = [
    "process-pink", "process-blue", "process-green",
    "process-orange", "process-purple", "process-cyan"
];

const $ = (id) => document.getElementById(id);

function usedRAM() {
    return processes.filter(p => p.status === "ram")
        .reduce((sum, p) => sum + p.size, 0);
}

function availableRAM() {
    return totalRAM - usedRAM();
}

function colorClass(process) {
    return colorClasses[process.color % colorClasses.length];
}

function initializeSimulation() {
    totalRAM = DEFAULT_RAM;
    nextColor = 3;
    processes = [
        { id: "P1", size: 100, status: "ram", color: 0 },
        { id: "P2", size: 200, status: "ram", color: 1 },
        { id: "P3", size: 150, status: "disk", color: 2 }
    ];
    $("ramCapacity").value = DEFAULT_RAM;
    $("processForm").reset();
    $("historyContainer").innerHTML = "";
    addHistory("Simulation Initialized",
        "P1 and P2 are loaded in RAM. P3 is in secondary storage.", "●");
    renderAll();
    showMessage("Welcome! The memory swapping simulation is ready.");
}

function renderAll() {
    renderStats();
    renderRAM();
    renderDisk();
    renderProcessTable();
    renderProcessSelect();
    renderSwapPreview();
}

function renderStats() {
    const used = usedRAM();
    const free = availableRAM();
    const swapped = processes.filter(p => p.status === "disk").length;
    const percent = totalRAM ? used / totalRAM * 100 : 0;

    $("totalRAM").textContent = `${totalRAM} MB`;
    $("usedRAM").textContent = `${used} MB`;
    $("availableRAM").textContent = `${free} MB`;
    $("swappedCount").textContent = swapped;
    $("usageText").textContent = `${percent.toFixed(1)}%`;
    $("memoryProgress").style.width = `${percent}%`;
    $("ramUsedFooter").textContent = `${used} MB`;
    $("ramFreeFooter").textContent = `${free} MB`;
}

function renderRAM() {
    const container = $("ramContainer");
    container.replaceChildren();

    const inRAM = processes.filter(p => p.status === "ram");
    inRAM.forEach(process => {
        const block = document.createElement("div");
        block.className = `memory-block ${colorClass(process)}`;
        block.style.flexGrow = process.size;
        block.style.flexShrink = "1";
        block.style.flexBasis = "0";

        const details = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = process.id;
        const label = document.createElement("small");
        label.textContent = "Allocated memory";
        details.append(name, document.createElement("br"), label);

        const size = document.createElement("span");
        size.textContent = `${process.size} MB`;
        block.append(details, size);
        container.appendChild(block);
    });

    const free = availableRAM();
    if (free > 0) {
        const freeBlock = document.createElement("div");
        freeBlock.className = "free-block";
        freeBlock.style.flexGrow = free;
        freeBlock.style.flexShrink = "1";
        freeBlock.style.flexBasis = "0";
        freeBlock.textContent = `FREE MEMORY — ${free} MB`;
        container.appendChild(freeBlock);
    }

    if (inRAM.length === 0 && free === totalRAM) {
        const empty = document.createElement("div");
        empty.className = "empty-message";
        empty.textContent = "RAM is completely empty.";
        container.appendChild(empty);
    }
}

function renderDisk() {
    const container = $("diskContainer");
    container.replaceChildren();

    const stored = processes.filter(p => p.status === "disk" || p.status === "waiting");
    stored.forEach(process => {
        const block = document.createElement("div");
        block.className = `disk-process ${colorClass(process)}${process.status === "waiting" ? " waiting" : ""}`;

        const name = document.createElement("strong");
        name.textContent = process.id;
        const size = document.createElement("span");
        size.textContent = `${process.size} MB`;
        const state = document.createElement("span");
        state.textContent = process.status === "disk" ? "SWAPPED OUT" : "WAITING";
        block.append(name, size, state);
        container.appendChild(block);
    });

    if (stored.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-message";
        empty.textContent = "No processes in secondary storage.";
        container.appendChild(empty);
    }
}

function renderProcessTable() {
    const body = $("processTableBody");
    body.replaceChildren();

    const labels = {
        ram: ["Main Memory (RAM)", "In RAM", "status-ram"],
        disk: ["Secondary Storage", "Swapped Out", "status-disk"],
        waiting: ["Waiting Area", "Waiting to Load", "status-waiting"]
    };

    processes.forEach(process => {
        const row = document.createElement("tr");
        const [location, status, badgeClass] = labels[process.status];
        [process.id, `${process.size} MB`, location].forEach((value, index) => {
            const cell = document.createElement("td");
            cell.textContent = value;
            if (index === 0) cell.className = "process-id";
            row.appendChild(cell);
        });
        const statusCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = `status-badge ${badgeClass}`;
        badge.textContent = status;
        statusCell.appendChild(badge);
        row.appendChild(statusCell);
        body.appendChild(row);
    });

    if (processes.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 4;
        cell.textContent = "No processes have been added.";
        cell.style.textAlign = "center";
        row.appendChild(cell);
        body.appendChild(row);
    }
}

function renderProcessSelect() {
    const select = $("processSelect");
    const previous = select.value;
    select.replaceChildren(new Option("Select a process", ""));
    processes.forEach(process => {
        const location = {
            ram: "In RAM",
            disk: "On Disk",
            waiting: "Waiting"
        }[process.status];
        select.add(new Option(`${process.id} (${process.size} MB) · ${location}`, process.id));
    });
    if (processes.some(p => p.id === previous)) select.value = previous;
}

function renderSwapPreview() {
    const selected = $("processSelect").value;
    const process = processes.find(p => p.id === selected);
    const preview = $("swapPreview");

    if (!process) {
        preview.classList.remove("animating");
        $("swapActivityMessage").textContent =
            "Select a process in Swapping Controls to preview its movement.";
        $("swapOutBtn").disabled = true;
        $("swapInBtn").disabled = true;
        return;
    }

    let from, to, message;
    if (process.status === "ram") {
        from = "MAIN MEMORY (RAM)";
        to = "SECONDARY STORAGE";
        message = `${process.id} is currently in RAM. Swap Out will release ${process.size} MB.`;
    } else if (process.status === "disk") {
        from = "SECONDARY STORAGE";
        to = "MAIN MEMORY (RAM)";
        message = `${process.id} is on disk. ${process.size} MB of free RAM is required to swap it in.`;
    } else {
        from = "WAITING AREA";
        to = "MAIN MEMORY (RAM)";
        message = `${process.id} is waiting to be loaded. ${process.size} MB of free RAM is required.`;
    }

    preview.innerHTML = `
        <div class="swap-endpoint"><span class="endpoint-icon">▤</span><div><small>${from}</small><strong>${process.id} · ${process.size} MB</strong></div></div>
        <div class="swap-motion"><span class="motion-line"></span><span class="motion-arrow">➜</span><small>PROCESS TRANSFER</small></div>
        <div class="swap-endpoint"><span class="endpoint-icon disk-endpoint">▣</span><div><small>${to}</small><strong>${process.id}</strong></div></div>`;

    $("swapActivityMessage").textContent = message;
    $("swapOutBtn").disabled = process.status !== "ram";
    $("swapInBtn").disabled = process.status === "ram" || process.size > availableRAM();
    $("swapInBtn").textContent = process.status === "waiting" ? "↑ Load into RAM" : "↑ Swap In";
}
function showMessage(message) {
    $("statusMessage").querySelector("p").textContent = message;
}

function addHistory(title, description, icon) {
    const item = document.createElement("div");
    item.className = "history-item";

    const iconBox = document.createElement("div");
    iconBox.className = "history-icon";
    iconBox.textContent = icon;

    const content = document.createElement("div");
    const heading = document.createElement("h4");
    heading.textContent = title;
    const detail = document.createElement("p");
    detail.textContent = description;
    content.append(heading, detail);

    const time = document.createElement("span");
    time.className = "history-time";
    time.textContent = new Date().toLocaleTimeString([], {
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });

    item.append(iconBox, content, time);
    $("historyContainer").prepend(item);
}

function focusMemoryVisualization() { $("memory").scrollIntoView({ behavior: "smooth", block: "start" }); }

function animateSwap() {
    const preview = $("swapPreview");
    preview.classList.remove("animating");
    void preview.offsetWidth;
    preview.classList.add("animating");
    window.setTimeout(() => preview.classList.remove("animating"), 1600);
}

// Add process: new process enters the waiting area, not RAM automatically.
$("processForm").addEventListener("submit", event => {
    event.preventDefault();

    const id = $("processName").value.trim().toUpperCase();
    const size = Number($("processSize").value);

    if (!id) return showMessage("Enter a process ID.");
    if (processes.some(p => p.id.toUpperCase() === id)) {
        return showMessage("That process ID already exists. Choose a unique ID.");
    }
    if (!Number.isInteger(size) || size < 10 || size % 10 !== 0) {
        return showMessage("Process memory must be at least 10 MB and in multiples of 10 MB.");
    }
    if (size > totalRAM) {
        return showMessage(`A process cannot be larger than the total RAM (${totalRAM} MB).`);
    }

    processes.push({ id, size, status: "waiting", color: nextColor++ });
    addHistory("New Process Created", `${id} (${size} MB) added to the waiting area.`, "+");
    $("processForm").reset();
    renderAll();
    $("processSelect").value = id;
    renderSwapPreview();
    showMessage(`${id} added to the waiting area. Select it and click Load into RAM when enough memory is available.`);
});

// Swap Out
$("swapOutBtn").addEventListener("click", () => {
    const process = processes.find(p => p.id === $("processSelect").value);
    if (!process) return showMessage("Select a process first.");
    if (process.status !== "ram") return showMessage("Only a process currently in RAM can be swapped out.");

    const processId = process.id;
    const sourcePanel = document.querySelector("#memory .memory-panel:first-child");
    sourcePanel.classList.add("source-highlight");
    const sourceBlock = [...$("ramContainer").children].find(el => el.textContent.includes(processId));
    if (sourceBlock) sourceBlock.classList.add("moving-out");
    showMessage(`Swapping ${processId} out of RAM... watch the memory visualization.`);
    animateSwap();

    window.setTimeout(() => {
        process.status = "disk";
        addHistory("Process Swapped Out", `${process.id} moved from RAM to secondary storage. ${process.size} MB released.`, "↓");
        renderAll();
        $("processSelect").value = processId;
        renderSwapPreview();
        const destinationPanel = document.querySelector("#memory .memory-panel:nth-child(2)");
        destinationPanel.classList.add("destination-highlight");
        const destinationBlock = [...$("diskContainer").children].find(el => el.textContent.includes(processId));
        if (destinationBlock) destinationBlock.classList.add("arrived");
        showMessage(`${processId} successfully moved to secondary storage. ${process.size} MB of RAM released.`);
        focusMemoryVisualization();
        window.setTimeout(() => destinationPanel.classList.remove("destination-highlight"), 1300);
    }, 650);
});

// Swap In or load a waiting process
$("swapInBtn").addEventListener("click", () => {
    const process = processes.find(p => p.id === $("processSelect").value);
    if (!process) return showMessage("Select a process first.");
    if (process.status === "ram") return showMessage("This process is already in RAM.");
    if (process.size > availableRAM()) {
        return showMessage(`Insufficient RAM. ${process.id} needs ${process.size} MB, but only ${availableRAM()} MB is available. Swap out another process first.`);
    }

    const processId = process.id;
    const wasWaiting = process.status === "waiting";
    const sourcePanel = document.querySelector("#memory .memory-panel:nth-child(2)");
    sourcePanel.classList.add("source-highlight");
    const sourceBlock = [...$("diskContainer").children].find(el => el.textContent.includes(processId));
    if (sourceBlock) sourceBlock.classList.add("moving-in");
    showMessage(`Moving ${processId} into RAM... watch the memory visualization.`);
    animateSwap();

    window.setTimeout(() => {
        process.status = "ram";
        addHistory(wasWaiting ? "Process Loaded into RAM" : "Process Swapped In",
            `${process.id} moved into RAM. ${process.size} MB allocated.`, "↑");
        renderAll();
        $("processSelect").value = processId;
        renderSwapPreview();
        const destinationPanel = document.querySelector("#memory .memory-panel:first-child");
        destinationPanel.classList.add("destination-highlight");
        const destinationBlock = [...$("ramContainer").children].find(el => el.textContent.includes(processId));
        if (destinationBlock) destinationBlock.classList.add("arrived");
        showMessage(`${processId} successfully moved into RAM. ${process.size} MB allocated.`);
        focusMemoryVisualization();
        window.setTimeout(() => destinationPanel.classList.remove("destination-highlight"), 1300);
    }, 650);
});

// Capacity change
function applyRAMCapacity() {
    const requested = Number($("ramCapacity").value);
    if (!Number.isInteger(requested) || requested < MIN_RAM || requested % 10 !== 0) {
        $("ramCapacity").value = totalRAM;
        return showMessage("RAM capacity must be at least 100 MB and in multiples of 10 MB.");
    }
    if (requested < usedRAM()) {
        $("ramCapacity").value = totalRAM;
        return showMessage(`Cannot set RAM to ${requested} MB because ${usedRAM()} MB is currently occupied. Swap out processes first.`);
    }
    const old = totalRAM;
    totalRAM = requested;
    addHistory("RAM Capacity Changed", `Total RAM changed from ${old} MB to ${totalRAM} MB.`, "▤");
    renderAll();
    showMessage(`Total RAM capacity updated to ${totalRAM} MB.`);
}
$("applyCapacityBtn").addEventListener("click", applyRAMCapacity);
$("ramCapacity").addEventListener("keydown", event => {
    if (event.key === "Enter") applyRAMCapacity();
});

// Selection preview
$("processSelect").addEventListener("change", renderSwapPreview);

// Reset
$("resetBtn").addEventListener("click", () => {
    if (!confirm("Reset the simulator to its original example?")) return;
    initializeSimulation();
});

// Sidebar active state
document.querySelectorAll(".menu-item").forEach(link => {
    link.addEventListener("click", () => {
        document.querySelectorAll(".menu-item").forEach(item => item.classList.remove("active"));
        link.classList.add("active");
    });
});

initializeSimulation();
