// Barra de rolagem discreta: marca com `data-rolando` a área que está rolando (ou cuja barra está sob o mouse)
// e tira a marca depois de um segundo parada. O desenho da barra fica em index.css.
export const ESPERA_ROLAGEM = 1000;
const FAIXA = 14; // largura, em px, da faixa da barra à direita e embaixo

export function esconderBarrasParadas(doc = document) {
  const relogios = new WeakMap();
  const mostrar = (el) => {
    el.setAttribute("data-rolando", "");
    clearTimeout(relogios.get(el));
    relogios.set(el, setTimeout(() => el.removeAttribute("data-rolando"), ESPERA_ROLAGEM));
  };
  const aoRolar = (e) => mostrar(e.target === doc ? doc.documentElement : e.target);
  const aoMover = (e) => {
    for (let el = e.target; el && el.nodeType === 1; el = el.parentElement) {
      const vertical = el.scrollHeight > el.clientHeight, horizontal = el.scrollWidth > el.clientWidth;
      if (!vertical && !horizontal) continue;
      const r = el.getBoundingClientRect();
      if ((vertical && r.right - e.clientX >= 0 && r.right - e.clientX <= FAIXA) || (horizontal && r.bottom - e.clientY >= 0 && r.bottom - e.clientY <= FAIXA)) return mostrar(el);
    }
  };
  doc.addEventListener("scroll", aoRolar, { capture: true, passive: true });
  doc.addEventListener("pointermove", aoMover, { passive: true });
  return () => { doc.removeEventListener("scroll", aoRolar, { capture: true }); doc.removeEventListener("pointermove", aoMover); };
}
