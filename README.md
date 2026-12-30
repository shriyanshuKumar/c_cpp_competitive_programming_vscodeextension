# CP Runner — Live Split Layout & Auto-Run for VS Code

A lightweight, production-ready Visual Studio Code extension designed for **Competitive Programming** and rapid algorithmic testing in **C, C++, Python, and JavaScript**.

## Features

- **One-Click 3-Pane Split Layout:** Automatically creates `input.txt` and `output.txt` and arranges your editor into a 60/40 split (Code on the left, `input.txt` top-right, `output.txt` bottom-right).
- **Auto-Save & Instant Run:** Saves all open files, compiles/runs your code, pipes `input.txt` into `stdin`, and streams the result directly into `output.txt`.
- **TLE / Infinite Loop Protection:** Automatically terminates runaway processes after a configurable timeout (default `5000ms`).
- **Execution Timer:** Displays runtime in milliseconds directly in the VS Code status bar.
- **Built-in Snippets & Variable Suggestions:** Type `cptemplate`, `cpfor`, or `cptest` for instant C++ boilerplate, plus automatic local variable suggestions while typing.

## Keyboard Shortcuts

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| **Run Code (Input → Output)** | `Ctrl + Alt + N` | `Cmd + Alt + N` |
| **Setup Split Layout** | `Ctrl + Alt + L` | `Cmd + Alt + L` |

## Requirements

Make sure the compiler/runtime for your language is installed and available in your system `PATH`:
- **C++:** `g++` (MinGW on Windows, GCC/Clang on Linux/macOS)
- **C:** `gcc`
- **Python:** `python` / `python3`
- **JavaScript:** `node`

## Extension Settings

This extension contributes the following settings:

- `cp-runner.timeoutMs`: Maximum execution time in milliseconds (default: `5000`).
- `cp-runner.cppFlags`: Compiler flags passed to `g++` (default: `"-std=c++17 -O2"`).
- `cp-runner.cFlags`: Compiler flags passed to `gcc` (default: `"-O2"`).

## Building from Source (.VSIX)

```bash
git clone https://github.com/shriyanshuKumar/cp-runner.git
cd cp-runner
npm install
npm run compile
npx @vscode/vsce package
```

Install the generated `cp-runner-1.0.0.vsix` file in VS Code via **Extensions → `...` → Install from VSIX...**

## License

MIT © 2026 Shriyanshu Kumar Chaudhary
