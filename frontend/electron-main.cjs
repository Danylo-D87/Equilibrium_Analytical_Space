const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let backendProcess;

const BACKEND_PORT = 8000;
const FRONTEND_PORT = 5173;

function startBackend() {
    const rootPath = path.join(__dirname, '..');
    const isDev = !app.isPackaged;

    if (isDev) {
        // В режимі розробки запускаємо uvicorn з кореневої директорії
        backendProcess = spawn('uvicorn', ['backend.main:app', '--reload', '--port', BACKEND_PORT.toString()], {
            cwd: rootPath,
            shell: true
        });

        backendProcess.stdout.on('data', (data) => {
            console.log(`Backend: ${data}`);
        });

        backendProcess.stderr.on('data', (data) => {
            console.error(`Backend Error: ${data}`);
        });

        backendProcess.on('close', (code) => {
            console.log(`Backend process exited with code ${code}`);
        });
    }
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
        backgroundColor: '#0f172a',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.cjs')
        },
        icon: path.join(__dirname, 'public', 'rook.ico'),
        title: 'Equilibrium - Analytical Space',
        autoHideMenuBar: true,
        show: false // Не показувати поки не завантажиться
    });

    // Показати вікно коли все готово
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Логування помилок завантаження
    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
        console.error('Failed to load:', errorCode, errorDescription);
    });

    // Логування помилок JavaScript
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
        console.log(`Console [${level}]:`, message, `(${sourceId}:${line})`);
    });

    mainWindow.webContents.on('did-finish-load', () => {
        console.log('Page loaded successfully!');
    });

    const isDev = !app.isPackaged;

    if (isDev) {
        // Спробуємо підключитися до Vite dev server, якщо недоступний - завантажимо dist
        const http = require('http');

        http.get(`http://localhost:${FRONTEND_PORT}`, (res) => {
            // Vite dev server запущений
            mainWindow.loadURL(`http://localhost:${FRONTEND_PORT}`);
            mainWindow.webContents.openDevTools();
        }).on('error', (err) => {
            // Vite dev server не запущений, завантажуємо dist
            console.log('Vite dev server не знайдено, завантажую зібраний варіант...');
            const distPath = path.join(__dirname, 'dist', 'index.html');
            console.log('Loading from:', distPath);
            mainWindow.loadFile(distPath).catch(err => {
                console.error('Error loading file:', err);
            });
            mainWindow.webContents.openDevTools();
        });
    } else {
        // В production завантажуємо зібраний HTML
        mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

app.whenReady().then(() => {
    startBackend();

    // Чекаємо трохи щоб backend встиг запуститися
    setTimeout(createWindow, 2000);

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (backendProcess) {
        backendProcess.kill();
    }
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('will-quit', () => {
    if (backendProcess) {
        backendProcess.kill();
    }
});
