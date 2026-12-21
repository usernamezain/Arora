// GSAP entrance & tab-transition animations for the Arora Home window.
(() => {
  if (typeof gsap === "undefined") return;

  gsap.from("aside", {
    y: -18,
    opacity: 0,
    duration: 0.55,
    ease: "power3.out",
  });

  gsap.from([".left-dock", ".quick-dock"], {
    y: 18,
    opacity: 0,
    duration: 0.5,
    delay: 0.08,
    ease: "power3.out",
  });

  gsap.from([".hero-logo", "#wave", "#state", "#hint", "#home form", ".examples button"], {
    y: 14,
    opacity: 0,
    duration: 0.45,
    stagger: 0.055,
    delay: 0.06,
    ease: "power2.out",
    clearProps: "transform",
  });

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.tab);
      if (!target) return;
      requestAnimationFrame(() => {
        gsap.fromTo(
          target,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.3, ease: "power2.out", clearProps: "transform" },
        );
      });
    });
  });
})();
