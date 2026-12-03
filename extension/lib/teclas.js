const TECLAS = {
  f: { key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70, text: 'f' },
  m: { key: 'm', code: 'KeyM', windowsVirtualKeyCode: 77, text: 'm' },
  k: { key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, text: 'k' },
  ' ': { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
};

/** Envia teclas confiáveis (isTrusted) via chrome.debugger: necessário para tela cheia e para players que ignoram eventos sintéticos. */
export async function pressionarTeclas(tabId, tecla, repeticoes = 1) {
  const def = TECLAS[tecla];
  if (!def) throw new Error(`Tecla não suportada: ${tecla}`);
  const alvo = { tabId };
  let anexado = false;
  try {
    await chrome.debugger.attach(alvo, '1.3');
    anexado = true;
    for (let i = 0; i < Math.max(1, Math.min(repeticoes, 60)); i++) {
      await chrome.debugger.sendCommand(alvo, 'Input.dispatchKeyEvent', { type: def.text ? 'keyDown' : 'rawKeyDown', ...def });
      await chrome.debugger.sendCommand(alvo, 'Input.dispatchKeyEvent', { type: 'keyUp', ...def, text: undefined });
    }
  } finally {
    if (anexado) await chrome.debugger.detach(alvo).catch(() => {});
  }
}
