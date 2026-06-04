(function () {
  const COLORS = [
    "#c45c26",
    "#2f6b3a",
    "#e8b923",
    "#ff6b35",
    "#5a9e42",
    "#ffdd57",
    "#9a4520",
  ];

  function createStaticPiece(i) {
    const el = document.createElement("span");
    el.style.setProperty("--left", `${Math.random() * 100}%`);
    el.style.setProperty("--top", `${Math.random() * 100}%`);
    el.style.setProperty("--color", COLORS[i % COLORS.length]);
    el.style.setProperty("--w", `${5 + Math.random() * 10}px`);
    el.style.setProperty("--h", `${6 + Math.random() * 14}px`);
    el.style.setProperty("--rotate", `${Math.random() * 360}deg`);
    return el;
  }

  function createAnimatedPiece(i, fallDistance) {
    const el = document.createElement("span");
    el.style.setProperty("--left", `${Math.random() * 100}%`);
    el.style.setProperty("--delay", `${Math.random() * 3}s`);
    el.style.setProperty("--duration", `${2 + Math.random() * 2.5}s`);
    el.style.setProperty("--color", COLORS[i % COLORS.length]);
    el.style.setProperty("--w", `${5 + Math.random() * 10}px`);
    el.style.setProperty("--h", `${6 + Math.random() * 14}px`);
    el.style.setProperty("--drift", `${-50 + Math.random() * 100}px`);
    el.style.setProperty("--spin", `${360 + Math.random() * 720}deg`);
    el.style.setProperty("--fall", fallDistance);
    return el;
  }

  function fillStatic(container, count) {
    for (let i = 0; i < count; i++) {
      container.appendChild(createStaticPiece(i));
    }
  }

  function fillAnimated(container, count, fallDistance) {
    for (let i = 0; i < count; i++) {
      container.appendChild(createAnimatedPiece(i, fallDistance));
    }
  }

  function addPageLayers() {
    for (let layer = 0; layer < 2; layer++) {
      const pageLayer = document.createElement("div");
      pageLayer.className = layer === 0 ? "page-confetti" : "page-confetti page-confetti--alt";
      pageLayer.setAttribute("aria-hidden", "true");
      fillStatic(pageLayer, layer === 0 ? 100 : 70);
      document.body.prepend(pageLayer);
    }
  }

  addPageLayers();

  document.querySelectorAll(".festive-confetti").forEach((el) => {
    fillAnimated(el, 55, "220px");
  });

  function confettiShot(x, y) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const burst = document.createElement("div");
    burst.className = "confetti-burst";
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    burst.setAttribute("aria-hidden", "true");

    const count = 14;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const dist = 36 + Math.random() * 44;
      p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      p.style.setProperty("--dy", `${Math.sin(angle) * dist - 28}px`);
      p.style.setProperty("--color", COLORS[i % COLORS.length]);
      p.style.setProperty("--w", `${4 + Math.random() * 5}px`);
      p.style.setProperty("--h", `${5 + Math.random() * 7}px`);
      p.style.setProperty("--rot", `${Math.random() * 540}deg`);
      burst.appendChild(p);
    }

    document.body.appendChild(burst);
    setTimeout(() => burst.remove(), 800);
  }

  window.confettiShot = confettiShot;
  window.confettiShotFromElement = function (el) {
    if (!el || !window.confettiShot) return;
    const rect = el.getBoundingClientRect();
    window.confettiShot(rect.left + rect.width / 2, rect.top + rect.height / 2);
  };
})();
