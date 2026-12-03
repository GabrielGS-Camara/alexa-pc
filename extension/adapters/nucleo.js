(() => {
  globalThis.__alexaPc?.desligar?.();

  const ns = { adaptadores: {}, seletores: {}, util: {}, desligar: null };
  Object.defineProperty(globalThis, '__alexaPc', { value: ns, configurable: true, writable: true, enumerable: false });

  const u = ns.util;

  u.limitar = (valor, min, max) => Math.min(max, Math.max(min, valor));

  u.formatarTempo = (segundos) => {
    if (!Number.isFinite(segundos)) return '?';
    const total = Math.max(0, Math.round(segundos));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  };

  u.descreverDuracao = (segundos) => {
    const abs = Math.round(Math.abs(segundos));
    if (abs < 60) return `${abs} s`;
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    return s ? `${m} min ${s} s` : `${m} min`;
  };

  u.consultarProfundo = (seletor, raiz = document) => {
    const encontrados = [...raiz.querySelectorAll(seletor)];
    for (const el of raiz.querySelectorAll('*')) {
      if (el.shadowRoot) encontrados.push(...u.consultarProfundo(seletor, el.shadowRoot));
    }
    return encontrados;
  };

  u.area = (el) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, r.width) * Math.max(0, r.height);
  };

  u.visivel = (el) => {
    if (!el?.isConnected) return false;
    const estilo = getComputedStyle(el);
    if (estilo.visibility === 'hidden' || estilo.display === 'none' || Number(estilo.opacity) === 0) return false;
    return u.area(el) > 0;
  };

  u.videos = () => {
    const simples = [...document.querySelectorAll('video')];
    return simples.length ? simples : u.consultarProfundo('video');
  };

  u.videoPrincipal = () => {
    const visiveis = u.videos().filter((v) => u.area(v) > 0);
    const carregados = visiveis.filter((v) => v.readyState > 0 || v.duration > 0);
    const candidatos = carregados.length ? carregados : visiveis;
    candidatos.sort((a, b) => Number(!b.paused) - Number(!a.paused) || u.area(b) - u.area(a));
    return candidatos[0] || null;
  };

  u.clicar = (el) => {
    const r = el.getBoundingClientRect();
    const opcoes = { bubbles: true, cancelable: true, composed: true, view: window, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
    el.dispatchEvent(new PointerEvent('pointerdown', opcoes));
    el.dispatchEvent(new MouseEvent('mousedown', opcoes));
    el.dispatchEvent(new PointerEvent('pointerup', opcoes));
    el.dispatchEvent(new MouseEvent('mouseup', opcoes));
    el.click();
  };

  u.clicarPorSeletores = (seletores = []) => {
    for (const seletor of seletores) {
      const el = u.consultarProfundo(seletor).find(u.visivel);
      if (el) {
        u.clicar(el);
        return el;
      }
    }
    return null;
  };

  const sobrepoe = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  u.clicarPorTexto = (regex, { excluir = null, video = null } = {}) => {
    const areaVideo = video?.getBoundingClientRect();
    const botoes = u.consultarProfundo('button, [role="button"], a');
    const el = botoes.find((b) => {
      const texto = `${b.textContent || ''} ${b.getAttribute('aria-label') || ''}`.replace(/\s+/g, ' ').trim();
      if (!texto || !regex.test(texto) || (excluir && excluir.test(texto)) || !u.visivel(b)) return false;
      return !areaVideo || sobrepoe(b.getBoundingClientRect(), areaVideo);
    });
    if (el) u.clicar(el);
    return el || null;
  };

  u.ok = (mensagem, dados) => ({ ok: true, mensagem, dados });
  u.falha = (mensagem, dados) => ({ ok: false, mensagem, dados });
})();
