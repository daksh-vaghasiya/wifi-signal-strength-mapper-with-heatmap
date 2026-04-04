# Wi-Fi Signal Strength Mapper with Heatmap

A powerful, cross-platform desktop application that enables users to visually map and analyze Wi-Fi signal coverage across physical floorplans. By mapping measurement points manually as you walk around, the application harnesses mathematical Inverse Distance Weighting (IDW) interpolation to generate dynamic, color-coded heatmaps representing absolute network reach and degradation.

## 📸 Examples & Visualizations

![Wall Degradation Analytics](docs/medium_signal.png)
*Visualizing physical barriers: Notice how signals (Yellow/Green) organically scatter and decay immediately behind complex architectural structures and walls.*

![External Access Point Penetration](docs/access_point_outside.png)
*Tracking external origin vectors: In this example, the Access Point is entirely outside the floorplan bounds, cleanly mapping exactly how much external connectivity penetrates the interior (Red zones).*


## 🚀 Features

- **Project & Floorplan Management:** Organize mapping workflows into distinct projects, and upload custom architectural floorplans for context.
- **Dynamic Heatmap Generation:** Features an internal geometry engine that calculates complex spatial Inverse Distance Weighting to extrapolate accurate spatial signal bleed.
- **Persistent Data Storage:** Uses local headless SQLite to permanently back up your access point measurements locally. 
- **Multi-Network Breakdown:** Easily isolate and visualize the physical propagation boundaries of multiple individual BSSID/SSID access points within a single layout.
- **Modern UI Suite:** Built on top of React, Vite, Konva.js, and Tailwind CSS v4 to provide a premium, dynamic, desktop GUI.

## 💻 Tech Stack

- **Frontend Core:** React 18, Vite
- **Styling:** Tailwind CSS v4
- **Canvas Rendering:** React-Konva
- **Desktop Container:** Electron
- **Database:** Local SQLite3
- **Hardware Interfacing:** Python 3 + native OS scanner APIs (`nmcli`)

## 🛠️ Prerequisites

This application currently relies heavily on NetworkManager components natively found within Linux architectures for high-fidelity scanning sweeps.
- **Operating System:** Linux
- **Node.js:** v18+ recommended
- **Python:** 3.x
- **CLI Tools:** Requires `nmcli` availability. 

## 📦 Installation & Setup

1. **Clone the repository** (or download the source directory).
```bash
git clone https://github.com/daksh-vaghasiya/wifi-signal-strength-mapper-with-heatmap.git
cd wifi-signal-strength-mapper-with-heatmap
```

2. **Install Node modules**
```bash
npm install
```

3. **Start the Desktop Application**
```bash
npm run electron:dev
```
*Note: This command uses `concurrently` to boot the Vite HMR renderer alongside the native Electron backend. Allow a few seconds for the database binding to complete on first load.*

## 📋 Usage Instructions

1. **Dashboard:** On load, start by clicking `+` next to Projects in the left sidebar.
2. **Add Floorplan:** Within your new project, click `+` next to Floorplans. When prompted, provide the absolute file path to a local image (e.g., `/home/user/Pictures/layout.png`).
3. **Map Signal:** Select your floorplan, and your map will appear on the canvas. Physically walk to a specific location represented on the map, and left-click the canvas. 
    * *The application will automatically interface with your Wi-Fi card, sweep the airwaves, aggregate readings, and bind them to your anchor point.*
4. **Visualize:** Select a scanned Access Point from the "Network Heatmaps" menu below to instantly render the IDW color sweep over your architecture!
5. **Corrections:** Right-click any green dot to safely delete accidental measurements.

## 🤝 Roadmap / Contributing

- Architecture in `scanner.py` is modularly structured; integrations for macOS (`airport -s`) and Windows (`netsh wlan show networks`) can natively be bolted into the pipeline for strict true cross-platform viability.
