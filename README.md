# Jump to Frame for IINA

<img src="assets/sidebar.png" align="right" width="36%"/>

Frame-accurate seeking plugin for [IINA media player](https://iina.io/).

## Features

- **Frame Status**: FPS, current frame number and timecode
- **Smart Input**: Jump via frame number or flexible timecode formats
- **Quick Access**: Preset positions, recent jumps and imported lists

## Usage

Access the **Jump to Frame** sidebar in two ways:

- **Menu**: `Plugin` → `Jump...`
- **Keybind**: <kbd>⌘</kbd> + <kbd>G</kbd>

> [!TIP]
> Keybind can be modified or disabled via the plugin's **Preferences**

### Quick Access

To import a list of jump points, copy the text and click the clipboard icon or press <kbd>⌘</kbd> + <kbd>V</kbd> in the sidebar.

- **Frames**: One frame number per line. Click the die to jump to a random unvisited frame.
- **Dynamic L5 (DV RPU)**: Paste the JSON, select a preset and jump to the start or end of each matching range.
- **SRT**: Jump to the start of subtitles marked with `{\an8}`. Hover over a row to read the text.

Visited points dim. Use **•••** to toggle **Move to Top**, reset the list or return to your history. Loading a new file resets Quick Access.

## Installation

**Requirement**: IINA 1.4.0 or later.

Install the plugin using one of these methods:

- **GitHub**: In **IINA Settings** → **Plugins**, click **Install from GitHub...** and enter `bbeny123/iina-jump-to-frame`
- **Manual**: Download the `.iinaplgz` file from the [latest release](../../releases)

## Alternative: Userscript

This plugin is an extended version of the original single-file userscript (see [userscript/README.md](userscript/README.md) for details).
