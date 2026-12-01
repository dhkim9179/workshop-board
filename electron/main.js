/**
 * Windows 데스크톱 앱(Electron) 진입점.
 * dist/index.html을 창에 띄우고, 데이터는 앱 전용 저장소(localStorage)에 남아요.
 */
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

const isWeb = (url) => /^https?:\/\//i.test(url);

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: '워크샵 현황판',
    backgroundColor: '#F2F4F6',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  // 상품 링크 같은 외부 주소는 기본 브라우저로 열어요.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isWeb(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) {
      e.preventDefault();
      if (isWeb(url)) shell.openExternal(url);
    }
  });

  // F11: 전체 화면 전환 (빔프로젝터 발표용)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });
}

Menu.setApplicationMenu(null);
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
