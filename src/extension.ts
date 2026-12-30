import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

let statusBarItem: vscode.StatusBarItem;

/**
 * Called when the extension is activated.
 * Registers the IntelliSense provider, split-layout command, and auto-save runner.
 */
export function activate(context: vscode.ExtensionContext) {
    // Status bar item to display execution timing & status
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'cp-runner.runCode';
    statusBarItem.text = '$(play) CP Runner';
    statusBarItem.tooltip = 'Run active file with input.txt -> output.txt (Ctrl+Alt+N)';
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);

    // 1. Lightweight IntelliSense: Snippets + Auto-detected Variable Suggestions
    const cpCompletionProvider = vscode.languages.registerCompletionItemProvider(
        ['cpp', 'c', 'python', 'javascript'],
        {
            provideCompletionItems(document: vscode.TextDocument) {
                const items: vscode.CompletionItem[] = [];

                // Competitive Programming Snippets for C/C++
                if (document.languageId === 'cpp' || document.languageId === 'c') {
                    const templateSnippet = new vscode.CompletionItem('cptemplate', vscode.CompletionItemKind.Snippet);
                    templateSnippet.detail = 'C++ Competitive Programming Boilerplate';
                    templateSnippet.insertText = new vscode.SnippetString(
                        '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n\tios_base::sync_with_stdio(false);\n\tcin.tie(NULL);\n\t$1\n\treturn 0;\n}'
                    );
                    items.push(templateSnippet);

                    const forLoop = new vscode.CompletionItem('cpfor', vscode.CompletionItemKind.Snippet);
                    forLoop.detail = 'Fast For Loop (0 to n)';
                    forLoop.insertText = new vscode.SnippetString(
                        'for (int ${1:i} = 0; ${1:i} < ${2:n}; ++${1:i}) {\n\t$3\n}'
                    );
                    items.push(forLoop);

                    const testCases = new vscode.CompletionItem('cptest', vscode.CompletionItemKind.Snippet);
                    testCases.detail = 'Multiple Test Cases Loop';
                    testCases.insertText = new vscode.SnippetString(
                        'int t;\ncin >> t;\nwhile (t--) {\n\t$1\n}'
                    );
                    items.push(testCases);
                }

                // Scan active file for declared variables to suggest while typing
                const text = document.getText();
                const varRegex = /\b(?:int|long|double|float|char|string|bool|auto|let|var|const|vector<[^>]+>)\s+(?:[*&]*)\s*([a-zA-Z_][a-zA-Z0-9_]*)\b/g;
                const foundVars = new Set<string>();
                let match: RegExpExecArray | null;

                while ((match = varRegex.exec(text)) !== null) {
                    const varName = match[1];
                    if (!foundVars.has(varName)) {
                        foundVars.add(varName);
                        const varItem = new vscode.CompletionItem(varName, vscode.CompletionItemKind.Variable);
                        varItem.detail = 'CP Runner: Local variable';
                        items.push(varItem);
                    }
                }

                return items;
            }
        }
    );
    context.subscriptions.push(cpCompletionProvider);

    // 2. Command: Setup 3-Pane Split Layout (Code Left | Input Top-Right | Output Bottom-Right)
    const setupDisposable = vscode.commands.registerCommand('cp-runner.setupLayout', async () => {
        try {
            const activeEditor = vscode.window.activeTextEditor;
            if (!activeEditor) {
                vscode.window.showErrorMessage('Please open your main code file first.');
                return;
            }

            const dir = path.dirname(activeEditor.document.fileName);
            const inputPath = path.join(dir, 'input.txt');
            const outputPath = path.join(dir, 'output.txt');

            if (!fs.existsSync(inputPath)) {
                fs.writeFileSync(inputPath, '', 'utf8');
            }
            if (!fs.existsSync(outputPath)) {
                fs.writeFileSync(outputPath, '', 'utf8');
            }

            // Apply 60/40 horizontal split, with the right 40% split 50/50 vertically
            await vscode.commands.executeCommand('vscode.setEditorLayout', {
                orientation: 0,
                groups: [
                    { size: 0.6 },
                    {
                        orientation: 1,
                        size: 0.4,
                        groups: [{ size: 0.5 }, { size: 0.5 }]
                    }
                ]
            });

            const inputDoc = await vscode.workspace.openTextDocument(inputPath);
            await vscode.window.showTextDocument(inputDoc, {
                viewColumn: vscode.ViewColumn.Two,
                preserveFocus: true
            });

            const outputDoc = await vscode.workspace.openTextDocument(outputPath);
            await vscode.window.showTextDocument(outputDoc, {
                viewColumn: vscode.ViewColumn.Three,
                preserveFocus: true
            });

            // Keep cursor focus on the main code file
            await vscode.window.showTextDocument(activeEditor.document, {
                viewColumn: vscode.ViewColumn.One
            });
        } catch (err: any) {
            vscode.window.showErrorMessage(`CP Runner Layout Error: ${err?.message || err}`);
        }
    });

    // 3. Command: Auto-Save, Compile & Run Code
    const runDisposable = vscode.commands.registerCommand('cp-runner.runCode', async () => {
        const activeEditor = vscode.window.activeTextEditor;
        if (!activeEditor) {
            vscode.window.showErrorMessage('No active file to run.');
            return;
        }

        // Auto-save all open files (including code and input.txt)
        await vscode.workspace.saveAll();

        const document = activeEditor.document;
        const filePath = document.fileName;
        const dir = path.dirname(filePath);
        const fileName = path.basename(filePath);
        const fileNameWithoutExt = path.parse(fileName).name;

        const inputTxtPath = path.join(dir, 'input.txt');
        const outputTxtPath = path.join(dir, 'output.txt');

        if (!fs.existsSync(inputTxtPath)) {
            fs.writeFileSync(inputTxtPath, '', 'utf8');
        }
        if (!fs.existsSync(outputTxtPath)) {
            fs.writeFileSync(outputTxtPath, '', 'utf8');
        }

        const config = vscode.workspace.getConfiguration('cp-runner');
        const timeoutMs = config.get<number>('timeoutMs', 5000);
        const cppFlags = config.get<string>('cppFlags', '-std=c++17 -O2');
        const cFlags = config.get<string>('cFlags', '-O2');

        const isWindows = process.platform === 'win32';
        const outExecutable = isWindows
            ? path.join(dir, `${fileNameWithoutExt}.exe`)
            : path.join(dir, fileNameWithoutExt);
        const runExe = isWindows ? `"${outExecutable}"` : `"./${fileNameWithoutExt}"`;

        let command = '';
        if (document.languageId === 'cpp') {
            command = `g++ ${cppFlags} "${filePath}" -o "${outExecutable}" && ${runExe} < "${inputTxtPath}" > "${outputTxtPath}"`;
        } else if (document.languageId === 'c') {
            command = `gcc ${cFlags} "${filePath}" -o "${outExecutable}" && ${runExe} < "${inputTxtPath}" > "${outputTxtPath}"`;
        } else if (document.languageId === 'python') {
            const pyCmd = isWindows ? 'python' : 'python3';
            command = `${pyCmd} "${filePath}" < "${inputTxtPath}" > "${outputTxtPath}"`;
        } else if (document.languageId === 'javascript') {
            command = `node "${filePath}" < "${inputTxtPath}" > "${outputTxtPath}"`;
        } else {
            vscode.window.showErrorMessage(`Unsupported language: ${document.languageId}`);
            return;
        }

        fs.writeFileSync(outputTxtPath, 'Running...\n', 'utf8');
        statusBarItem.text = '$(sync~spin) Running...';
        const startTime = Date.now();

        await vscode.window.withProgress(
            {
                location: vscode.ProgressLocation.Window,
                cancellable: false,
                title: 'CP Runner: Executing code...'
            },
            async () => {
                return new Promise<void>((resolve) => {
                    cp.exec(command, { cwd: dir, timeout: timeoutMs }, (error, _stdout, stderr) => {
                        const elapsed = Date.now() - startTime;

                        if (error) {
                            if (error.killed) {
                                fs.writeFileSync(
                                    outputTxtPath,
                                    `[TIME LIMIT EXCEEDED]\nExecution timed out after ${timeoutMs}ms. Check for infinite loops.`,
                                    'utf8'
                                );
                                statusBarItem.text = `$(clock) TLE (${timeoutMs}ms)`;
                            } else {
                                fs.writeFileSync(
                                    outputTxtPath,
                                    `[ERROR]\n${stderr || error.message}`,
                                    'utf8'
                                );
                                statusBarItem.text = '$(error) CP Error';
                            }
                        } else {
                            statusBarItem.text = `$(check) Done (${elapsed}ms)`;
                        }
                        resolve();
                    });
                });
            }
        );
    });

    context.subscriptions.push(setupDisposable, runDisposable);
}

export function deactivate() {
    if (statusBarItem) {
        statusBarItem.dispose();
    }
}
