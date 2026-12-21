"use client";

import { useEffect } from "react";

/** One compact client bundle for specular, mobile sweep, reveals, sticky buy, and the zoom dialog. */
export function AisleLive() {
  useEffect(() => {
    document.documentElement.classList.add("aisle-js");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cards = () => document.querySelectorAll<HTMLElement>(".aisle-card, .sku-card, .partner-card");

    let raf = 0;
    let px = 0;
    let py = 0;
    let hit: EventTarget | null = null;
    const onMove = (event: PointerEvent) => {
      px = event.clientX;
      py = event.clientY;
      hit = event.target;
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const node = hit instanceof Element ? hit.closest(".aisle-card, .sku-card, .partner-card") : null;
        if (!(node instanceof HTMLElement)) return;
        const box = node.getBoundingClientRect();
        node.style.setProperty("--mx", `${px - box.left}px`);
        node.style.setProperty("--my", `${py - box.top}px`);
      });
    };
    if (fine && !reduce) document.addEventListener("pointermove", onMove, { passive: true });

    const sweep = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) entry.target.classList.toggle("is-centered", entry.isIntersecting);
      },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    if (window.matchMedia("(hover: none)").matches) cards().forEach((card) => sweep.observe(card));

    const reveals = document.querySelectorAll<HTMLElement>("[data-aisle-reveal]");
    const revealIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          revealIo.unobserve(entry.target);
        }
      },
      { threshold: 0.12 },
    );
    reveals.forEach((node, index) => {
      node.style.setProperty("--stagger", `${Math.min(index % 4, 4) * 40}ms`);
      if (reduce) node.classList.add("is-in");
      else revealIo.observe(node);
    });

    const buy = document.querySelector("[data-buy-cta]");
    const bar = document.querySelector<HTMLElement>("[data-sticky-buy]");
    const ends = document.querySelectorAll("[data-buy-end]");
    let stickyIo: IntersectionObserver | null = null;
    if (buy && bar) {
      let buyOff = false;
      const visibleEnds = new Set<Element>();
      const sync = () => bar.classList.toggle("is-on", buyOff && visibleEnds.size === 0);
      stickyIo = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.target === buy) buyOff = !entry.isIntersecting;
          else if (entry.isIntersecting) visibleEnds.add(entry.target);
          else visibleEnds.delete(entry.target);
        }
        sync();
      });
      stickyIo.observe(buy);
      ends.forEach((end) => stickyIo?.observe(end));
    }

    const dialog = document.querySelector<HTMLDialogElement>("dialog.sku-zoom");
    const opener = document.querySelector<HTMLElement>("[data-zoom-open]");
    const closer = dialog?.querySelector<HTMLElement>("[data-zoom-close]");
    const openZoom = () => {
      dialog?.showModal();
      closer?.focus();
    };
    const closeZoom = () => {
      dialog?.close();
      opener?.focus();
    };
    opener?.addEventListener("click", openZoom);
    closer?.addEventListener("click", closeZoom);
    const onDialogClick = (event: MouseEvent) => {
      if (event.target === dialog) closeZoom();
    };
    const onDialogClose = () => opener?.focus();
    dialog?.addEventListener("click", onDialogClick);
    dialog?.addEventListener("close", onDialogClose);

    return () => {
      document.removeEventListener("pointermove", onMove);
      sweep.disconnect();
      revealIo.disconnect();
      stickyIo?.disconnect();
      opener?.removeEventListener("click", openZoom);
      closer?.removeEventListener("click", closeZoom);
      dialog?.removeEventListener("click", onDialogClick);
      dialog?.removeEventListener("close", onDialogClose);
    };
  }, []);
  return null;
}
