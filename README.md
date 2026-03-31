# FocusFlow

<p align="center">
	<strong>A clean Chrome todo extension with built-in focus timing and distraction tracking.</strong>
</p>

<p align="center">
	<img alt="Chrome Extension" src="https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white">
	<img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-34A853?style=for-the-badge">
	<img alt="Version" src="https://img.shields.io/badge/Version-1.0.0-1f1f1f?style=for-the-badge">
	<img alt="Storage" src="https://img.shields.io/badge/Persistence-chrome.storage.local-0A66C2?style=for-the-badge">
</p>

## Why FocusFlow?

Most todo tools stop at checkboxes. FocusFlow helps you finish work, not just list it.

- Keep tasks lightweight and visible in a popup.
- Track focused time per task with start/pause controls.
- Log distractions to understand interruptions.
- Stay in flow with a fast light/dark theme toggle.

## Features

| Feature | What It Does |
| --- | --- |
| Add / Complete / Delete tasks | Manage daily work directly from the extension popup |
| Per-task focus timer | Start and pause time tracking for each task |
| Distraction counter | Record interruptions with one click |
| Live summary | Shows total and completed tasks in real time |
| Theme toggle | Switch between light and dark UI themes |
| Persistent state | Saves tasks and theme in `chrome.storage.local` |

## Preview

```text
Today
Plan and track your focused work.

[ Add a task                         ] [Add]
Total: 3                      Completed: 1

[ ] Write release notes
		12:40   Distractions: 2
		[Start] [Pause] [+Distraction] [Delete]
```

## Installation (Local)

1. Download or clone this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked**.
5. Select this project folder.
6. Pin **FocusFlow** from the extensions menu.

## Usage

1. Add a task in the input field.
2. Click **Start** on a task to begin focus tracking.
3. Click **Pause** to stop and save elapsed time.
4. Use **+Distraction** whenever you get interrupted.
5. Check tasks when done, then click **Clear Completed** to clean up.
6. Use the top-right theme button to switch light/dark mode.

## Project Structure

```text
.
|- manifest.json   # Extension metadata and permissions
|- popup.html      # Popup UI structure
|- popup.css       # Styling and theme variables
|- popup.js        # Task logic, timers, storage, events
```

## Tech Notes

- Uses **Manifest V3**.
- Requires only one permission: `storage`.
- Timer and task state are synchronized via `chrome.storage.onChanged`.

## Roadmap Ideas

- Task edit/rename support
- Optional due dates and priorities
- Weekly focus analytics
- Export/import task history

## License

This project is currently unlicensed. Add a `LICENSE` file if you plan to share or publish it.
